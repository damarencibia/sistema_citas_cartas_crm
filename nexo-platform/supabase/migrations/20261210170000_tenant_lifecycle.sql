-- =============================================================
-- Migration: Tenant lifecycle (trial configurable + expiry)
-- -------------------------------------------------------------
-- 1. Adds the `expired` status to tenants.
-- 2. `tenant_has_access()` helper for future RLS hardening.
-- 3. `expire_tenants()` + daily pg_cron: flips trial/active
--    tenants to `expired` once their access window ends.
-- 4. Re-creates handle_new_user() so the trial length comes from
--    platform_settings.default_trial_days (15 by default).
-- =============================================================

-- -------------------------------------------------------------
-- 1. Status check: add `expired`
-- -------------------------------------------------------------
ALTER TABLE public.tenants DROP CONSTRAINT IF EXISTS tenants_status_check;
ALTER TABLE public.tenants
  ADD CONSTRAINT tenants_status_check
  CHECK (status IN ('trial', 'active', 'expired', 'suspended', 'cancelled'));

-- -------------------------------------------------------------
-- 2. Access helper (super_admin always; tenants only if trial/active)
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tenant_has_access()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tenants t
      WHERE t.id = NULLIF(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::uuid
        AND t.deleted_at IS NULL
        AND t.status IN ('trial', 'active')
    );
$$;

-- -------------------------------------------------------------
-- 2b. Protect billing/access columns from tenant self-service.
-- Tenant members may update their profile/config/modules, but only
-- the platform (super_admin) or a SECURITY DEFINER job may change
-- status, plan or access windows.
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_tenant_billing_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  -- Direct PostgREST requests run as `authenticated` (or `anon`).
  -- SECURITY DEFINER functions (cron, platform RPCs) and migrations
  -- run as the database owner and are allowed through.
  IF current_user::text NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  NEW.status := OLD.status;
  NEW.plan_id := OLD.plan_id;
  NEW.trial_ends_at := OLD.trial_ends_at;
  NEW.subscription_ends_at := OLD.subscription_ends_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenants_guard_billing ON public.tenants;
CREATE TRIGGER trg_tenants_guard_billing
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.guard_tenant_billing_fields();

-- -------------------------------------------------------------
-- 2c. Public booking portal: no new bookings for tenants without
-- access, even if the page was already open when access ended.
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_booking_tenant_access()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.tenants t
    WHERE t.id = NEW.tenant_id
      AND t.deleted_at IS NULL
      AND t.status IN ('trial', 'active')
  ) THEN
    RAISE EXCEPTION 'El negocio no está disponible';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bookings_tenant_access ON public.bookings;
CREATE TRIGGER trg_bookings_tenant_access
  BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_booking_tenant_access();

-- -------------------------------------------------------------
-- 3. Expire tenants past their window (respecting grace_days)
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.expire_tenants()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_grace INTEGER;
BEGIN
  SELECT COALESCE(grace_days, 0)
  INTO v_grace
  FROM public.platform_settings
  WHERE id = 1;

  v_grace := COALESCE(v_grace, 0);

  UPDATE public.tenants
  SET status = 'expired',
      updated_at = now()
  WHERE deleted_at IS NULL
    AND status IN ('trial', 'active')
    AND (
      (status = 'trial'
        AND trial_ends_at IS NOT NULL
        AND trial_ends_at < now() - (v_grace || ' days')::interval)
      OR
      (status = 'active'
        AND subscription_ends_at IS NOT NULL
        AND subscription_ends_at < now() - (v_grace || ' days')::interval)
    );
END;
$$;

SELECT cron.schedule('expire-tenants', '15 * * * *', $$SELECT public.expire_tenants()$$);

-- Only the cron job / database owner should be able to run this.
REVOKE ALL ON FUNCTION public.expire_tenants() FROM PUBLIC;

-- -------------------------------------------------------------
-- 4. Registration trigger: trial length from platform_settings
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id UUID;
  v_business_name TEXT;
  v_first_name TEXT;
  v_last_name TEXT;
  v_phone TEXT;
  v_role TEXT;
  v_slug TEXT;
  v_suffix INT;
  v_user_id UUID;
  v_trial_days INT;
BEGIN
  v_business_name := NEW.raw_user_meta_data ->> 'business_name';
  v_first_name := NEW.raw_user_meta_data ->> 'first_name';
  v_last_name := NEW.raw_user_meta_data ->> 'last_name';
  v_phone := NEW.raw_user_meta_data ->> 'phone';

  -- Branch 1: Owner self-registration (business_name provided)
  IF v_business_name IS NOT NULL AND v_business_name != '' THEN
    v_slug := lower(regexp_replace(v_business_name, '[^a-zA-Z0-9]+', '-', 'g'));
    v_slug := regexp_replace(v_slug, '^-|-$', '', 'g');
    v_suffix := 0;

    WHILE EXISTS (SELECT 1 FROM tenants WHERE slug = v_slug) LOOP
      v_suffix := v_suffix + 1;
      v_slug := lower(regexp_replace(v_business_name, '[^a-zA-Z0-9]+', '-', 'g'))
                || '-' || v_suffix::TEXT;
      v_slug := regexp_replace(v_slug, '^-|-$', '', 'g');
    END LOOP;

    SELECT COALESCE(default_trial_days, 15)
    INTO v_trial_days
    FROM public.platform_settings
    WHERE id = 1;

    v_trial_days := COALESCE(v_trial_days, 15);

    INSERT INTO tenants (name, slug, email, phone, plan_id, status, trial_ends_at)
    VALUES (
      v_business_name,
      v_slug,
      NEW.email,
      v_phone,
      'trial',
      'trial',
      now() + (v_trial_days || ' days')::interval
    )
    RETURNING id INTO v_tenant_id;

    INSERT INTO users (tenant_id, supabase_user_id, email, phone, first_name, last_name, role)
    VALUES (v_tenant_id, NEW.id, NEW.email, v_phone, v_first_name, v_last_name, 'owner')
    RETURNING id INTO v_user_id;

    -- The owner is staff from minute zero: agenda and public portal work.
    INSERT INTO employees (tenant_id, user_id, first_name, last_name, email, phone)
    VALUES (
      v_tenant_id,
      v_user_id,
      COALESCE(v_first_name, 'Propietario'),
      COALESCE(v_last_name, ''),
      NEW.email,
      v_phone
    );

    UPDATE auth.users
    SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
      'tenant_id', v_tenant_id,
      'role', 'owner'
    )
    WHERE id = NEW.id;

  -- Branch 2: Admin/owner creates a team member (tenant_id in metadata)
  ELSIF (NEW.raw_user_meta_data ->> 'tenant_id') IS NOT NULL THEN
    v_tenant_id := (NEW.raw_user_meta_data ->> 'tenant_id')::uuid;
    v_role := COALESCE(NEW.raw_user_meta_data ->> 'role', 'employee');

    INSERT INTO users (tenant_id, supabase_user_id, email, phone, first_name, last_name, role, initial_password_pending)
    VALUES (v_tenant_id, NEW.id, NEW.email, v_phone, v_first_name, v_last_name, v_role, true);

    UPDATE auth.users
    SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
      'tenant_id', v_tenant_id,
      'role', v_role
    )
    WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
