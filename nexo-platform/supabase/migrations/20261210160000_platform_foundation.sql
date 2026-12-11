-- =============================================================
-- Migration: Platform console foundation
-- -------------------------------------------------------------
-- Adds the data model for the "Modo Dios" (platform console):
--   * platform_settings  -> global knobs (trial days, currency, grace)
--   * plans              -> duration plans (1/3/6/12 months) in USD
--   * subscription_payments -> manual payment history
--   * is_super_admin()   -> reusable RLS/RPC guard
--   * audit_logs read policy for the super_admin
-- Manual billing only: no gateway, no invoices, no webhooks.
-- =============================================================

-- -------------------------------------------------------------
-- Reusable guard: true when the JWT belongs to a super_admin
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin'), false);
$$;

-- -------------------------------------------------------------
-- Global platform settings (single row, id = 1)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  app_name TEXT NOT NULL DEFAULT 'Nexo',
  default_trial_days INTEGER NOT NULL DEFAULT 15 CHECK (default_trial_days >= 0),
  grace_days INTEGER NOT NULL DEFAULT 0 CHECK (grace_days >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  expired_mode VARCHAR(20) NOT NULL DEFAULT 'block'
    CHECK (expired_mode IN ('block', 'read_only')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_platform_settings_updated_at ON public.platform_settings;
CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -------------------------------------------------------------
-- Plans are durations, not feature tiers. All modules stay
-- available; the plan only defines how long access was paid.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(20) NOT NULL UNIQUE,
  name TEXT NOT NULL,
  duration_months INTEGER NOT NULL CHECK (duration_months > 0),
  price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_plans_updated_at ON public.plans;
CREATE TRIGGER trg_plans_updated_at
  BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Placeholder prices (USD). Adjust via SQL until a plan editor ships.
INSERT INTO public.plans (code, name, duration_months, price, currency, sort_order)
VALUES
  ('1m',  '1 mes',   1,  10.00, 'USD', 1),
  ('3m',  '3 meses', 3,  25.00, 'USD', 2),
  ('6m',  '6 meses', 6,  45.00, 'USD', 3),
  ('12m', '1 año',  12,  80.00, 'USD', 4)
ON CONFLICT (code) DO NOTHING;

-- -------------------------------------------------------------
-- Manual payment history. A payment extends the tenant's
-- subscription_ends_at and flips the tenant to active.
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES public.plans(id) ON DELETE SET NULL,
  amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  method VARCHAR(20) NOT NULL DEFAULT 'efectivo'
    CHECK (method IN ('efectivo', 'transferencia', 'otro')),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  period_start DATE,
  period_end DATE,
  recorded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sub_payments_tenant
  ON public.subscription_payments(tenant_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_sub_payments_paid_at
  ON public.subscription_payments(paid_at DESC);

-- -------------------------------------------------------------
-- RLS: the platform tables are exclusive to the super_admin
-- -------------------------------------------------------------
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS platform_settings_superadmin ON public.platform_settings;
CREATE POLICY platform_settings_superadmin ON public.platform_settings
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS plans_superadmin ON public.plans;
CREATE POLICY plans_superadmin ON public.plans
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS subscription_payments_superadmin ON public.subscription_payments;
CREATE POLICY subscription_payments_superadmin ON public.subscription_payments
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Audit logs had RLS enabled but no read policy: nobody could read them.
DROP POLICY IF EXISTS audit_logs_superadmin_select ON public.audit_logs;
CREATE POLICY audit_logs_superadmin_select ON public.audit_logs
  FOR SELECT
  USING (public.is_super_admin());
