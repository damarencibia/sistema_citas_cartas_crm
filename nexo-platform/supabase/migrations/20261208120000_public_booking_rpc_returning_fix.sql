-- =============================================================
-- Migration 20261208120000: public booking creation via RPC
-- =============================================================
-- Root cause of the production failure (PostgREST 401 / 42501
-- "new row violates row-level security policy for table bookings"):
--
-- The public wizard creates the booking with
--   supabase.from('bookings').insert(payload).select().single()
-- The .select() adds RETURNING, and RETURNING rows must pass the
-- SELECT policies. `anon` has none on bookings (by design: customer
-- PII must not be publicly readable), so even though the INSERT
-- itself is allowed by bookings_public_insert, the RETURNING
-- visibility check fails with 42501. The same applies when the
-- visitor happens to be logged in: supabase-js sends the staff JWT
-- and bookings_public_insert (TO anon) no longer applies, so a
-- user of tenant A booking on tenant B also fails.
--
-- Fix: SECURITY DEFINER RPCs that perform the insert and return
-- the created row. As table owner they bypass RLS for the insert
-- (bookings/waitlist do not FORCE RLS), and we validate tenant /
-- service / employee / customer coherence inside the function,
-- which is stricter than the previous WITH CHECK (true) policy.
-- No public SELECT policy is added.
-- =============================================================

-- -------------------------------------------------------------
-- create_public_booking: insert a booking and return its row
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_public_booking(
  p_tenant_id UUID,
  p_service_id UUID,
  p_employee_id UUID,
  p_date DATE,
  p_start_time TIME,
  p_customer_id UUID DEFAULT NULL,
  p_customer_name TEXT DEFAULT NULL,
  p_customer_email TEXT DEFAULT NULL,
  p_customer_phone TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_source TEXT DEFAULT 'online',
  p_participant_count INT DEFAULT 1,
  p_resource_id UUID DEFAULT NULL,
  p_custom_duration_minutes INT DEFAULT NULL,
  p_whatsapp_consent BOOLEAN DEFAULT false
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_service public.services%ROWTYPE;
  v_duration INT;
  v_end TIME;
  v_status TEXT;
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF p_source IS NULL OR p_source NOT IN ('online', 'manual', 'phone', 'walk_in') THEN
    RAISE EXCEPTION 'Origen de reserva inválido';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenants
    WHERE id = p_tenant_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Negocio no encontrado';
  END IF;

  SELECT * INTO v_service
  FROM public.services
  WHERE id = p_service_id
    AND tenant_id = p_tenant_id
    AND is_active
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Servicio no disponible en este negocio';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.employees
    WHERE id = p_employee_id
      AND tenant_id = p_tenant_id
      AND is_active
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Empleado no disponible en este negocio';
  END IF;

  IF p_customer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.customers
    WHERE id = p_customer_id
      AND tenant_id = p_tenant_id
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Cliente no válido para este negocio';
  END IF;

  v_duration := COALESCE(p_custom_duration_minutes, v_service.duration_minutes);
  IF v_duration IS NULL OR v_duration <= 0 THEN
    RAISE EXCEPTION 'Duración de servicio inválida';
  END IF;

  v_end := p_start_time + make_interval(mins => v_duration);
  IF v_end <= p_start_time THEN
    RAISE EXCEPTION 'El servicio excede el horario laboral (cruza medianoche).';
  END IF;

  v_status := CASE
    WHEN COALESCE(v_service.requires_approval, false) THEN 'pending_approval'
    ELSE 'confirmed'
  END;

  INSERT INTO public.bookings (
    tenant_id, service_id, employee_id, date, start_time, end_time,
    customer_id, customer_name, customer_email, customer_phone,
    notes, source, status, participant_count, resource_id,
    custom_duration_minutes, whatsapp_consent
  )
  VALUES (
    p_tenant_id, p_service_id, p_employee_id, p_date, p_start_time, v_end,
    p_customer_id, p_customer_name, p_customer_email, p_customer_phone,
    p_notes, p_source, v_status, COALESCE(p_participant_count, 1),
    p_resource_id, p_custom_duration_minutes, COALESCE(p_whatsapp_consent, false)
  )
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.create_public_booking(
  UUID, UUID, UUID, DATE, TIME, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INT, UUID, INT, BOOLEAN
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_public_booking(
  UUID, UUID, UUID, DATE, TIME, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INT, UUID, INT, BOOLEAN
) TO anon, authenticated;

COMMENT ON FUNCTION public.create_public_booking(
  UUID, UUID, UUID, DATE, TIME, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, INT, UUID, INT, BOOLEAN
) IS 'Inserta una reserva (flujo público) y devuelve la fila creada. SECURITY DEFINER: evita el fallo 42501 del INSERT...RETURNING bajo RLS sin abrir SELECT público sobre bookings.';

-- -------------------------------------------------------------
-- join_public_waitlist: insert a waitlist entry and return it
-- -------------------------------------------------------------
-- Same RETURNING-under-RLS failure existed for the waitlist
-- (waitlist_public_insert has no matching anon SELECT policy).
-- The position is computed here under a per-tenant row lock,
-- which also removes the client-side count-then-insert race.
CREATE OR REPLACE FUNCTION public.join_public_waitlist(
  p_tenant_id UUID,
  p_service_id UUID,
  p_employee_id UUID DEFAULT NULL,
  p_preferred_date DATE DEFAULT NULL,
  p_preferred_times JSONB DEFAULT '[]'::jsonb,
  p_preferred_time_start TIME DEFAULT NULL,
  p_preferred_time_end TIME DEFAULT NULL,
  p_customer_name TEXT DEFAULT '',
  p_customer_email TEXT DEFAULT '',
  p_customer_phone TEXT DEFAULT NULL,
  p_preference TEXT DEFAULT 'exact'
)
RETURNS public.waitlist
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_position INT;
  v_start TIME;
  v_entry public.waitlist%ROWTYPE;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.tenants
    WHERE id = p_tenant_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Negocio no encontrado';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.services
    WHERE id = p_service_id
      AND tenant_id = p_tenant_id
      AND is_active
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Servicio no disponible en este negocio';
  END IF;

  IF p_employee_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.employees
    WHERE id = p_employee_id
      AND tenant_id = p_tenant_id
      AND is_active
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Empleado no disponible en este negocio';
  END IF;

  -- Serialize position calculation per tenant.
  PERFORM 1 FROM public.tenants WHERE id = p_tenant_id FOR UPDATE;

  SELECT count(*) + 1 INTO v_position
  FROM public.waitlist
  WHERE tenant_id = p_tenant_id
    AND service_id = p_service_id
    AND preferred_date = p_preferred_date
    AND status = 'waiting';

  v_start := COALESCE(
    p_preferred_time_start,
    NULLIF(p_preferred_times ->> 0, '')::TIME
  );

  INSERT INTO public.waitlist (
    tenant_id, service_id, employee_id, preferred_date,
    preferred_times, preferred_time_start, preferred_time_end,
    customer_name, customer_email, customer_phone,
    position, status, preference
  )
  VALUES (
    p_tenant_id, p_service_id, p_employee_id, p_preferred_date,
    COALESCE(p_preferred_times, '[]'::jsonb), v_start, p_preferred_time_end,
    p_customer_name, p_customer_email, p_customer_phone,
    v_position, 'waiting', COALESCE(p_preference, 'exact')
  )
  RETURNING * INTO v_entry;

  RETURN v_entry;
END;
$$;

REVOKE ALL ON FUNCTION public.join_public_waitlist(
  UUID, UUID, UUID, DATE, JSONB, TIME, TIME, TEXT, TEXT, TEXT, TEXT
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.join_public_waitlist(
  UUID, UUID, UUID, DATE, JSONB, TIME, TIME, TEXT, TEXT, TEXT, TEXT
) TO anon, authenticated;

COMMENT ON FUNCTION public.join_public_waitlist(
  UUID, UUID, UUID, DATE, JSONB, TIME, TIME, TEXT, TEXT, TEXT, TEXT
) IS 'Inserta una entrada de lista de espera (flujo público) y devuelve la fila creada. SECURITY DEFINER, igual que create_public_booking.';
