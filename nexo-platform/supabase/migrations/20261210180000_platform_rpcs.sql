-- =============================================================
-- Migration: Platform console RPCs
-- -------------------------------------------------------------
-- All functions are SECURITY DEFINER and guarded by is_super_admin().
-- They return only aggregates / the data needed by the console, so
-- the SPA never has to read raw tenant data across tenants.
-- =============================================================

-- -------------------------------------------------------------
-- Internal audit helper for platform actions
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_log(
  p_tenant_id UUID,
  p_action TEXT,
  p_details JSONB DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  INSERT INTO public.audit_logs (tenant_id, user_id, action, entity_type, entity_id, details)
  VALUES (
    p_tenant_id,
    (SELECT id FROM public.users WHERE supabase_user_id = auth.uid() AND deleted_at IS NULL LIMIT 1),
    p_action,
    'tenant',
    p_tenant_id,
    COALESCE(p_details, '{}'::jsonb)
  );
END;
$$;

-- -------------------------------------------------------------
-- Overview: global KPIs + alerts + charts
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_overview()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v JSONB;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT jsonb_build_object(
    'tenants_total', (SELECT count(*) FROM public.tenants WHERE deleted_at IS NULL),
    'tenants_active', (SELECT count(*) FROM public.tenants WHERE deleted_at IS NULL AND status = 'active'),
    'tenants_trial', (SELECT count(*) FROM public.tenants WHERE deleted_at IS NULL AND status = 'trial'),
    'tenants_expired', (SELECT count(*) FROM public.tenants WHERE deleted_at IS NULL AND status = 'expired'),
    'tenants_suspended', (SELECT count(*) FROM public.tenants WHERE deleted_at IS NULL AND status = 'suspended'),
    'tenants_cancelled', (SELECT count(*) FROM public.tenants WHERE deleted_at IS NULL AND status = 'cancelled'),
    'trials_expiring', (
      SELECT count(*) FROM public.tenants
      WHERE deleted_at IS NULL AND status = 'trial'
        AND trial_ends_at IS NOT NULL
        AND trial_ends_at BETWEEN now() AND now() + interval '7 days'
    ),
    'new_tenants_month', (
      SELECT count(*) FROM public.tenants
      WHERE deleted_at IS NULL AND created_at >= date_trunc('month', now())
    ),
    'mrr', (
      SELECT COALESCE(sum(p.price / NULLIF(p.duration_months, 0)), 0)
      FROM public.tenants t
      JOIN public.plans p ON p.code = t.plan_id
      WHERE t.deleted_at IS NULL AND t.status = 'active'
    ),
    'collected_month', (
      SELECT COALESCE(sum(sp.amount), 0)
      FROM public.subscription_payments sp
      WHERE sp.paid_at >= date_trunc('month', now())
    ),
    'collected_total', (
      SELECT COALESCE(sum(sp.amount), 0) FROM public.subscription_payments sp
    ),
    'total_users', (
      SELECT count(*) FROM public.users
      WHERE deleted_at IS NULL AND role <> 'super_admin'
    ),
    'total_customers', (
      SELECT count(*) FROM public.customers WHERE deleted_at IS NULL
    ),
    'bookings_month', (
      SELECT count(*) FROM public.bookings
      WHERE deleted_at IS NULL
        AND date >= date_trunc('month', now())::date
        AND date < (date_trunc('month', now()) + interval '1 month')::date
    ),
    'events_total', (
      SELECT count(*) FROM public.events WHERE deleted_at IS NULL
    ),
    'growth', (
      SELECT COALESCE(
        jsonb_agg(jsonb_build_object('month', g.month, 'count', g.cnt) ORDER BY g.month),
        '[]'::jsonb
      )
      FROM (
        SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
               count(*) AS cnt
        FROM public.tenants
        WHERE deleted_at IS NULL
          AND created_at >= date_trunc('month', now()) - interval '11 months'
        GROUP BY 1
      ) g
    ),
    'revenue', (
      SELECT COALESCE(
        jsonb_agg(jsonb_build_object('month', r.month, 'amount', r.amount) ORDER BY r.month),
        '[]'::jsonb
      )
      FROM (
        SELECT to_char(date_trunc('month', paid_at), 'YYYY-MM') AS month,
               sum(amount) AS amount
        FROM public.subscription_payments
        WHERE paid_at >= date_trunc('month', now()) - interval '11 months'
        GROUP BY 1
      ) r
    ),
    'expiring_trials', (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object('id', x.id, 'name', x.name, 'trial_ends_at', x.trial_ends_at)
          ORDER BY x.trial_ends_at
        ),
        '[]'::jsonb
      )
      FROM (
        SELECT id, name, trial_ends_at
        FROM public.tenants
        WHERE deleted_at IS NULL AND status = 'trial'
          AND trial_ends_at IS NOT NULL
          AND trial_ends_at BETWEEN now() AND now() + interval '7 days'
        ORDER BY trial_ends_at
        LIMIT 10
      ) x
    ),
    'expired_tenants', (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', x.id,
            'name', x.name,
            'subscription_ends_at', x.subscription_ends_at,
            'trial_ends_at', x.trial_ends_at
          )
          ORDER BY x.expired_at DESC
        ),
        '[]'::jsonb
      )
      FROM (
        SELECT id, name, subscription_ends_at, trial_ends_at,
               COALESCE(subscription_ends_at, trial_ends_at) AS expired_at
        FROM public.tenants
        WHERE deleted_at IS NULL AND status = 'expired'
        ORDER BY COALESCE(subscription_ends_at, trial_ends_at) DESC
        LIMIT 10
      ) x
    )
  ) INTO v;

  RETURN v;
END;
$$;

-- -------------------------------------------------------------
-- Tenants page (server-side pagination + filters)
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_tenants_page(
  p_search TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_plan TEXT DEFAULT NULL,
  p_limit INT DEFAULT 20,
  p_offset INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 200);
  v_offset INT := GREATEST(COALESCE(p_offset, 0), 0);
  v_search TEXT := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_status TEXT := NULLIF(btrim(COALESCE(p_status, '')), '');
  v_plan TEXT := NULLIF(btrim(COALESCE(p_plan, '')), '');
  v_total BIGINT;
  v_items JSONB;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT count(*) INTO v_total
  FROM public.tenants t
  WHERE t.deleted_at IS NULL
    AND (v_status IS NULL OR t.status = v_status)
    AND (v_plan IS NULL OR t.plan_id = v_plan)
    AND (
      v_search IS NULL
      OR t.name ILIKE '%' || v_search || '%'
      OR t.slug ILIKE '%' || v_search || '%'
      OR t.email ILIKE '%' || v_search || '%'
    );

  SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT
      t.id,
      t.name,
      t.slug,
      t.email,
      t.phone,
      t.logo_url,
      t.plan_id,
      t.status,
      t.modules,
      t.trial_ends_at,
      t.subscription_ends_at,
      t.created_at,
      COALESCE(p.price / NULLIF(p.duration_months, 0), 0)::NUMERIC AS mrr,
      (SELECT count(*) FROM public.users u
        WHERE u.tenant_id = t.id AND u.deleted_at IS NULL) AS users_count,
      (SELECT u.email FROM public.users u
        WHERE u.tenant_id = t.id AND u.deleted_at IS NULL AND u.role = 'owner'
        ORDER BY u.created_at LIMIT 1) AS owner_email,
      (SELECT u.last_login_at FROM public.users u
        WHERE u.tenant_id = t.id AND u.deleted_at IS NULL AND u.role = 'owner'
        ORDER BY u.created_at LIMIT 1) AS last_login_at,
      CASE
        WHEN t.status = 'trial' AND t.trial_ends_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (t.trial_ends_at - now())) / 86400
        WHEN t.subscription_ends_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (t.subscription_ends_at - now())) / 86400
        WHEN t.trial_ends_at IS NOT NULL
          THEN EXTRACT(EPOCH FROM (t.trial_ends_at - now())) / 86400
        ELSE NULL
      END::NUMERIC AS days_left
    FROM public.tenants t
    LEFT JOIN public.plans p ON p.code = t.plan_id
    WHERE t.deleted_at IS NULL
      AND (v_status IS NULL OR t.status = v_status)
      AND (v_plan IS NULL OR t.plan_id = v_plan)
      AND (
        v_search IS NULL
        OR t.name ILIKE '%' || v_search || '%'
        OR t.slug ILIKE '%' || v_search || '%'
        OR t.email ILIKE '%' || v_search || '%'
      )
    ORDER BY t.created_at DESC
    LIMIT v_limit OFFSET v_offset
  ) x;

  RETURN jsonb_build_object('total', v_total, 'items', v_items);
END;
$$;

-- -------------------------------------------------------------
-- Tenant detail: business data + plan + metrics + users + payments
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_tenant_detail(p_tenant_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant JSONB;
  v_metrics JSONB;
  v_users JSONB;
  v_payments JSONB;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT to_jsonb(t) || jsonb_build_object(
    'mrr', COALESCE(p.price / NULLIF(p.duration_months, 0), 0),
    'plan_name', p.name,
    'plan_duration_months', p.duration_months,
    'days_left', CASE
      WHEN t.status = 'trial' AND t.trial_ends_at IS NOT NULL
        THEN EXTRACT(EPOCH FROM (t.trial_ends_at - now())) / 86400
      WHEN t.subscription_ends_at IS NOT NULL
        THEN EXTRACT(EPOCH FROM (t.subscription_ends_at - now())) / 86400
      WHEN t.trial_ends_at IS NOT NULL
        THEN EXTRACT(EPOCH FROM (t.trial_ends_at - now())) / 86400
      ELSE NULL
    END
  )
  INTO v_tenant
  FROM public.tenants t
  LEFT JOIN public.plans p ON p.code = t.plan_id
  WHERE t.id = p_tenant_id AND t.deleted_at IS NULL;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Tenant no encontrado';
  END IF;

  SELECT jsonb_build_object(
    'users_count', (SELECT count(*) FROM public.users WHERE tenant_id = p_tenant_id AND deleted_at IS NULL),
    'customers_count', (SELECT count(*) FROM public.customers WHERE tenant_id = p_tenant_id AND deleted_at IS NULL),
    'employees_count', (SELECT count(*) FROM public.employees WHERE tenant_id = p_tenant_id AND deleted_at IS NULL),
    'services_count', (SELECT count(*) FROM public.services WHERE tenant_id = p_tenant_id AND deleted_at IS NULL),
    'bookings_total', (SELECT count(*) FROM public.bookings WHERE tenant_id = p_tenant_id AND deleted_at IS NULL),
    'bookings_month', (
      SELECT count(*) FROM public.bookings
      WHERE tenant_id = p_tenant_id AND deleted_at IS NULL
        AND date >= date_trunc('month', now())::date
        AND date < (date_trunc('month', now()) + interval '1 month')::date
    ),
    'events_total', (SELECT count(*) FROM public.events WHERE tenant_id = p_tenant_id AND deleted_at IS NULL)
  ) INTO v_metrics;

  SELECT COALESCE(jsonb_agg(to_jsonb(u) ORDER BY u.role_order, u.created_at), '[]'::jsonb)
  INTO v_users
  FROM (
    SELECT id, email, first_name, last_name, phone, role, last_login_at, created_at,
           CASE WHEN role = 'owner' THEN 0 ELSE 1 END AS role_order
    FROM public.users
    WHERE tenant_id = p_tenant_id AND deleted_at IS NULL
    ORDER BY (role = 'owner') DESC, created_at
  ) u;

  SELECT COALESCE(jsonb_agg(to_jsonb(sp) ORDER BY sp.paid_at DESC), '[]'::jsonb)
  INTO v_payments
  FROM (
    SELECT sp.id, sp.amount, sp.currency, sp.method, sp.paid_at,
           sp.period_start, sp.period_end, sp.notes, sp.created_at,
           p.code AS plan_code, p.name AS plan_name
    FROM public.subscription_payments sp
    LEFT JOIN public.plans p ON p.id = sp.plan_id
    WHERE sp.tenant_id = p_tenant_id
    ORDER BY sp.paid_at DESC
  ) sp;

  RETURN jsonb_build_object(
    'tenant', v_tenant,
    'metrics', v_metrics,
    'users', v_users,
    'payments', v_payments
  );
END;
$$;

-- -------------------------------------------------------------
-- Record a manual payment and extend access
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_record_payment(
  p_tenant_id UUID,
  p_plan_code TEXT,
  p_amount NUMERIC DEFAULT NULL,
  p_currency TEXT DEFAULT NULL,
  p_method TEXT DEFAULT 'efectivo',
  p_paid_at TIMESTAMPTZ DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan public.plans%ROWTYPE;
  v_base TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
  v_payment_id UUID;
  v_method TEXT := COALESCE(NULLIF(btrim(p_method), ''), 'efectivo');
  v_amount NUMERIC;
  v_currency TEXT;
  v_status TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  IF v_method NOT IN ('efectivo', 'transferencia', 'otro') THEN
    RAISE EXCEPTION 'Método de pago inválido';
  END IF;

  SELECT * INTO v_plan FROM public.plans WHERE code = p_plan_code AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plan inválido';
  END IF;

  SELECT GREATEST(now(), COALESCE(t.subscription_ends_at, t.trial_ends_at, now()))
  INTO v_base
  FROM public.tenants t
  WHERE t.id = p_tenant_id AND t.deleted_at IS NULL;

  IF v_base IS NULL THEN
    RAISE EXCEPTION 'Tenant no encontrado';
  END IF;

  v_end := v_base + (v_plan.duration_months || ' months')::interval;
  v_amount := COALESCE(p_amount, v_plan.price);
  v_currency := COALESCE(NULLIF(btrim(p_currency), ''), v_plan.currency);

  INSERT INTO public.subscription_payments (
    tenant_id, plan_id, amount, currency, method, paid_at,
    period_start, period_end, recorded_by, notes
  )
  VALUES (
    p_tenant_id, v_plan.id, v_amount, v_currency, v_method,
    COALESCE(p_paid_at, now()), v_base::date, v_end::date,
    (SELECT id FROM public.users WHERE supabase_user_id = auth.uid() AND deleted_at IS NULL LIMIT 1),
    p_notes
  )
  RETURNING id INTO v_payment_id;

  UPDATE public.tenants
  SET status = 'active',
      plan_id = v_plan.code,
      subscription_ends_at = v_end,
      updated_at = now()
  WHERE id = p_tenant_id;

  SELECT status INTO v_status FROM public.tenants WHERE id = p_tenant_id;

  PERFORM public.platform_log(
    p_tenant_id,
    'platform.record_payment',
    jsonb_build_object(
      'payment_id', v_payment_id,
      'plan', v_plan.code,
      'amount', v_amount,
      'currency', v_currency,
      'method', v_method,
      'subscription_ends_at', v_end
    )
  );

  RETURN jsonb_build_object(
    'payment_id', v_payment_id,
    'status', v_status,
    'subscription_ends_at', v_end,
    'amount', v_amount,
    'currency', v_currency
  );
END;
$$;

-- -------------------------------------------------------------
-- Extend a trial by N days (individual override)
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_extend_trial(
  p_tenant_id UUID,
  p_days INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days INT := COALESCE(p_days, 0);
  v_end TIMESTAMPTZ;
  v_status TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  IF v_days <= 0 THEN
    RAISE EXCEPTION 'Los días deben ser mayores a 0';
  END IF;

  UPDATE public.tenants
  SET trial_ends_at = GREATEST(now(), COALESCE(trial_ends_at, now())) + (v_days || ' days')::interval,
      status = CASE WHEN status = 'active' THEN status ELSE 'trial' END,
      updated_at = now()
  WHERE id = p_tenant_id AND deleted_at IS NULL
  RETURNING trial_ends_at, status INTO v_end, v_status;

  IF v_end IS NULL THEN
    RAISE EXCEPTION 'Tenant no encontrado';
  END IF;

  PERFORM public.platform_log(
    p_tenant_id,
    'platform.extend_trial',
    jsonb_build_object('days', v_days, 'trial_ends_at', v_end)
  );

  RETURN jsonb_build_object('trial_ends_at', v_end, 'status', v_status);
END;
$$;

-- -------------------------------------------------------------
-- Change tenant status (suspend / reactivate / cancel)
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_set_tenant_status(
  p_tenant_id UUID,
  p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  IF p_status NOT IN ('trial', 'active', 'expired', 'suspended', 'cancelled') THEN
    RAISE EXCEPTION 'Estado inválido';
  END IF;

  UPDATE public.tenants
  SET status = p_status, updated_at = now()
  WHERE id = p_tenant_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tenant no encontrado';
  END IF;

  PERFORM public.platform_log(
    p_tenant_id,
    'platform.set_status',
    jsonb_build_object('status', p_status)
  );

  RETURN jsonb_build_object('status', p_status);
END;
$$;

-- -------------------------------------------------------------
-- Toggle tenant modules
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_set_tenant_modules(
  p_tenant_id UUID,
  p_modules JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  IF p_modules IS NULL OR jsonb_typeof(p_modules) <> 'object' THEN
    RAISE EXCEPTION 'Módulos inválidos';
  END IF;

  UPDATE public.tenants
  SET modules = p_modules, updated_at = now()
  WHERE id = p_tenant_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tenant no encontrado';
  END IF;

  PERFORM public.platform_log(
    p_tenant_id,
    'platform.set_modules',
    jsonb_build_object('modules', p_modules)
  );

  RETURN jsonb_build_object('modules', p_modules);
END;
$$;

-- -------------------------------------------------------------
-- Update basic business data of a tenant
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.platform_update_tenant(
  p_tenant_id UUID,
  p_name TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL,
  p_address TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant JSONB;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  UPDATE public.tenants AS t
  SET name = COALESCE(NULLIF(btrim(p_name), ''), t.name),
      email = COALESCE(NULLIF(btrim(p_email), ''), t.email),
      phone = p_phone,
      address = p_address,
      description = p_description,
      updated_at = now()
  WHERE t.id = p_tenant_id AND t.deleted_at IS NULL
  RETURNING to_jsonb(t) INTO v_tenant;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Tenant no encontrado';
  END IF;

  PERFORM public.platform_log(
    p_tenant_id,
    'platform.update_tenant',
    jsonb_build_object('name', p_name, 'email', p_email, 'phone', p_phone)
  );

  RETURN v_tenant;
END;
$$;
