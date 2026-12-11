-- =============================================================
-- 20261210150000_waitlist_margin_stats.sql
-- =============================================================
-- Regla de negocio:
--  * La cola de espera solo se puede activar si falta al menos
--    `min_lead_minutes` para el INICIO de la cita (configurable por
--    negocio en tenants.config.appointments.waitlist_policy).
--  * Si ya no hay margen (cita inminente o pasada), no se ofrece el
--    turno a la cola: solo se registra asistencia / no asistencia.
--  * Queda constancia estadística de la demanda del turno aunque no
--    se haya podido ofrecer, y las solicitudes no se borran.
-- =============================================================

-- 1. Margen configurable ---------------------------------------
CREATE OR REPLACE FUNCTION public.waitlist_min_lead_minutes(p_tenant_id UUID)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT GREATEST(
    COALESCE(
      NULLIF(
        (
          SELECT t.config -> 'appointments' -> 'waitlist_policy' ->> 'min_lead_minutes'
          FROM tenants t
          WHERE t.id = p_tenant_id
        ),
        ''
      )::INT,
      60
    ),
    15
  );
$function$;

-- 2. Ventana de la oferta (margen antes del inicio) ------------
-- Ya no se desplaza el turno a un bloque posterior: si no hay
-- margen suficiente, la cola no se activa.
CREATE OR REPLACE FUNCTION public.waitlist_offer_window(
  p_tenant_id UUID,
  p_date DATE,
  p_start_time TIME,
  p_end_time TIME,
  p_duration_minutes INT
)
RETURNS TABLE (offer_start TIME, offer_end TIME, can_offer BOOLEAN)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_tz TEXT;
  v_now_local TIMESTAMP;
  v_today DATE;
  v_start_ts TIMESTAMPTZ;
  v_cutoff_ts TIMESTAMPTZ;
  v_margin INT;
  v_start TIME;
  v_end TIME;
BEGIN
  SELECT COALESCE(NULLIF(t.timezone, ''), 'UTC') INTO v_tz
  FROM tenants t
  WHERE t.id = p_tenant_id;

  v_now_local := now() AT TIME ZONE COALESCE(v_tz, 'UTC');
  v_today := v_now_local::date;
  v_margin := public.waitlist_min_lead_minutes(p_tenant_id);

  v_start_ts := (p_date + p_start_time) AT TIME ZONE COALESCE(v_tz, 'UTC');
  v_cutoff_ts := v_start_ts - make_interval(mins => v_margin);

  -- Sin margen suficiente (o ya pasó el inicio): no se ofrece.
  IF p_date < v_today OR now() >= v_cutoff_ts THEN
    offer_start := NULL;
    offer_end := NULL;
    can_offer := false;
    RETURN NEXT;
    RETURN;
  END IF;

  v_start := p_start_time;
  v_end := (v_start + (GREATEST(COALESCE(p_duration_minutes, 0), 5) || ' minutes')::INTERVAL)::time;

  -- Cruza medianoche o ya no queda nada del turno original.
  IF v_end <= v_start THEN
    offer_start := NULL;
    offer_end := NULL;
    can_offer := false;
    RETURN NEXT;
    RETURN;
  END IF;

  IF p_date = v_today AND v_start >= p_end_time THEN
    offer_start := NULL;
    offer_end := NULL;
    can_offer := false;
    RETURN NEXT;
    RETURN;
  END IF;

  offer_start := v_start;
  offer_end := v_end;
  can_offer := true;
  RETURN NEXT;
END;
$function$;

-- 3. Mantener disponible usa el mismo margen --------------------
CREATE OR REPLACE FUNCTION public.waitlist_can_keep_available(
  p_tenant_id UUID,
  p_date DATE,
  p_start_time TIME
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_tz TEXT;
  v_margin INT;
  v_start_ts TIMESTAMPTZ;
BEGIN
  SELECT COALESCE(NULLIF(t.timezone, ''), 'UTC') INTO v_tz
  FROM tenants t
  WHERE t.id = p_tenant_id;

  v_margin := public.waitlist_min_lead_minutes(p_tenant_id);
  v_start_ts := (p_date + p_start_time) AT TIME ZONE COALESCE(v_tz, 'UTC');

  RETURN now() < v_start_ts - make_interval(mins => v_margin);
END;
$function$;

-- 4. Opciones de cierre / cola para la ficha --------------------
DROP FUNCTION IF EXISTS public.get_no_show_options(UUID);

CREATE OR REPLACE FUNCTION public.get_no_show_options(p_booking_id UUID)
RETURNS TABLE (
  can_offer BOOLEAN,
  can_keep_available BOOLEAN,
  candidates_count INT,
  has_candidates BOOLEAN,
  first_waitlist_id UUID,
  first_customer_name TEXT,
  first_customer_phone TEXT,
  offer_start TIME,
  offer_end TIME,
  min_lead_minutes INT,
  cutoff_at TIMESTAMPTZ,
  reason TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user RECORD;
  v_booking RECORD;
  v_service RECORD;
  v_window RECORD;
  v_candidate RECORD;
  v_duration INT;
  v_tz TEXT;
  v_margin INT;
  v_start_ts TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_user FROM public.require_booking_staff(p_booking_id);

  SELECT b.*
    INTO v_booking
  FROM bookings b
  WHERE b.id = p_booking_id
    AND b.deleted_at IS NULL;

  SELECT s.duration_minutes, s.requires_approval
    INTO v_service
  FROM services s
  WHERE s.id = v_booking.service_id;

  v_duration := COALESCE(
    NULLIF(v_booking.custom_duration_minutes, 0),
    NULLIF(ROUND(EXTRACT(EPOCH FROM (v_booking.end_time - v_booking.start_time)) / 60)::INT, 0),
    v_service.duration_minutes
  );

  SELECT * INTO v_window
  FROM waitlist_offer_window(
    v_booking.tenant_id,
    v_booking.date,
    v_booking.start_time,
    v_booking.end_time,
    v_duration
  );

  SELECT * INTO v_candidate
  FROM waitlist_first_candidate(
    v_booking.tenant_id,
    v_booking.service_id,
    v_booking.employee_id,
    v_booking.date,
    v_booking.start_time
  );

  candidates_count := waitlist_candidates_count(
    v_booking.tenant_id,
    v_booking.service_id,
    v_booking.employee_id,
    v_booking.date,
    v_booking.start_time
  );

  can_offer := COALESCE(v_window.can_offer, false);
  has_candidates := candidates_count > 0;
  can_keep_available := waitlist_can_keep_available(
    v_booking.tenant_id,
    v_booking.date,
    v_booking.start_time
  );
  first_waitlist_id := v_candidate.id;
  first_customer_name := v_candidate.customer_name;
  first_customer_phone := v_candidate.customer_phone;
  offer_start := v_window.offer_start;
  offer_end := v_window.offer_end;

  SELECT COALESCE(NULLIF(t.timezone, ''), 'UTC') INTO v_tz
  FROM tenants t
  WHERE t.id = v_booking.tenant_id;

  v_margin := public.waitlist_min_lead_minutes(v_booking.tenant_id);
  v_start_ts := (v_booking.date + v_booking.start_time) AT TIME ZONE COALESCE(v_tz, 'UTC');
  min_lead_minutes := v_margin;
  cutoff_at := v_start_ts - make_interval(mins => v_margin);

  IF v_booking.date < (now() AT TIME ZONE COALESCE(v_tz, 'UTC'))::date
     OR now() >= v_start_ts THEN
    reason := 'past';
  ELSIF NOT COALESCE(v_window.can_offer, false) THEN
    reason := 'too_late';
  ELSE
    reason := 'ok';
  END IF;

  RETURN NEXT;
END;
$function$;

-- 5. Eventos estadísticos de demanda del turno ------------------
CREATE TABLE IF NOT EXISTS public.waitlist_slot_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  waitlist_id UUID REFERENCES waitlist(id) ON DELETE SET NULL,
  slot_date DATE NOT NULL,
  slot_start TIME NOT NULL,
  slot_end TIME NOT NULL,
  candidates_count INT NOT NULL DEFAULT 0,
  action TEXT NOT NULL CHECK (action IN (
    'offer', 'assign', 'release', 'blocked', 'not_offerable', 'no_show_closed'
  )),
  reason TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_waitlist_slot_events_tenant
  ON public.waitlist_slot_events (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_waitlist_slot_events_booking
  ON public.waitlist_slot_events (booking_id);

ALTER TABLE public.waitlist_slot_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS waitlist_slot_events_select_staff ON public.waitlist_slot_events;
CREATE POLICY waitlist_slot_events_select_staff ON public.waitlist_slot_events
FOR SELECT TO authenticated
USING (
  tenant_id = NULLIF(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::uuid
  OR EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.supabase_user_id = auth.uid()
      AND u.role = 'super_admin'
  )
);

GRANT SELECT ON public.waitlist_slot_events TO authenticated;
REVOKE ALL ON public.waitlist_slot_events FROM anon;

CREATE OR REPLACE FUNCTION public.record_waitlist_slot_event(
  p_booking_id UUID,
  p_action TEXT,
  p_waitlist_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user RECORD;
  v_booking RECORD;
  v_count INT;
  v_id UUID;
BEGIN
  IF p_action NOT IN ('offer', 'assign', 'release', 'blocked', 'not_offerable', 'no_show_closed') THEN
    RAISE EXCEPTION 'Acción de evento no válida';
  END IF;

  SELECT * INTO v_user FROM public.require_booking_staff(p_booking_id);

  SELECT b.* INTO v_booking
  FROM bookings b
  WHERE b.id = p_booking_id
    AND b.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cita no encontrada';
  END IF;

  SELECT COUNT(*)::INT INTO v_count
  FROM public.waitlist w
  WHERE w.tenant_id = v_booking.tenant_id
    AND w.service_id = v_booking.service_id
    AND (w.employee_id IS NULL OR w.employee_id = v_booking.employee_id)
    AND w.preferred_date = v_booking.date
    AND w.status IN ('waiting', 'notified')
    AND w.entry_expires_at > now()
    AND (
      w.preference = 'flexible'
      OR w.preferred_times ? v_booking.start_time::text
      OR w.preferred_time_start = v_booking.start_time
    );

  INSERT INTO public.waitlist_slot_events (
    tenant_id, booking_id, waitlist_id, slot_date, slot_start, slot_end,
    candidates_count, action, reason, created_by
  ) VALUES (
    v_booking.tenant_id, v_booking.id, p_waitlist_id, v_booking.date,
    v_booking.start_time, v_booking.end_time, COALESCE(v_count, 0),
    p_action, p_reason, v_user.user_id
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;

-- 6. Conservar solicitudes al rechazar/expirar una oferta -------
-- `rotate_waitlist_offer` ya no elimina la fila: la marca como
-- expirada para conservar la constancia estadística.
CREATE OR REPLACE FUNCTION public.rotate_waitlist_offer(p_waitlist_id UUID)
RETURNS TABLE (
  rotated BOOLEAN,
  next_waitlist_id UUID,
  next_customer_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_entry RECORD;
  v_block RECORD;
  v_candidate RECORD;
  v_service RECORD;
  v_window RECORD;
  v_original RECORD;
  v_orig_start TIME;
  v_orig_end TIME;
  v_token TEXT;
  v_expires TIMESTAMPTZ;
BEGIN
  SELECT w.* INTO v_entry
  FROM waitlist w
  WHERE w.id = p_waitlist_id AND w.status = 'notified';

  IF NOT FOUND THEN
    rotated := false;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT bs.* INTO v_block
  FROM blocked_slots bs
  WHERE bs.waitlist_id = p_waitlist_id
    AND bs.source = 'waitlist_offer'
  ORDER BY bs.created_at DESC
  LIMIT 1;

  -- Antes se hacía DELETE: ahora se conserva la solicitud.
  UPDATE waitlist
  SET status = 'expired',
      notified_at = NULL,
      offered_slot_date = NULL,
      offered_slot_time = NULL,
      offered_slot_end = NULL,
      offer_expires_at = NULL,
      offer_token = NULL,
      offer_created_by = NULL,
      updated_at = now()
  WHERE id = p_waitlist_id;

  IF v_block.id IS NULL THEN
    rotated := false;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT s.duration_minutes, s.requires_approval
    INTO v_service
  FROM services s
  WHERE s.id = v_entry.service_id;

  SELECT b.* INTO v_original
  FROM bookings b
  WHERE b.id = v_block.booking_id;

  v_orig_start := COALESCE(v_original.start_time, v_block.start_time);
  v_orig_end := COALESCE(v_original.end_time, v_block.end_time);

  SELECT * INTO v_window
  FROM waitlist_offer_window(
    v_block.tenant_id,
    v_block.date,
    v_orig_start,
    v_orig_end,
    COALESCE(
      v_service.duration_minutes,
      EXTRACT(EPOCH FROM (v_orig_end - v_orig_start))::INT
    )
  );

  SELECT * INTO v_candidate
  FROM waitlist_first_candidate(
    v_block.tenant_id,
    v_entry.service_id,
    v_block.employee_id,
    v_block.date,
    v_orig_start
  );

  IF v_candidate.id IS NOT NULL AND COALESCE(v_window.can_offer, false) THEN
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_expires := now() + INTERVAL '30 minutes';

    UPDATE waitlist
    SET status = 'notified',
        notified_at = now(),
        offered_slot_date = v_block.date,
        offered_slot_time = v_window.offer_start,
        offered_slot_end = v_window.offer_end,
        offer_expires_at = v_expires,
        offer_token = v_token,
        offer_created_by = v_block.created_by,
        updated_at = now()
    WHERE id = v_candidate.id;

    UPDATE blocked_slots
    SET waitlist_id = v_candidate.id,
        start_time = v_window.offer_start,
        end_time = v_window.offer_end,
        reason = format('Oferta de lista de espera a %s', v_candidate.customer_name),
        updated_at = now()
    WHERE id = v_block.id;

    PERFORM notify_waitlist_staff(
      v_block.tenant_id,
      v_block.employee_id,
      'waitlist_rotated',
      'Oferta rotada al siguiente en cola',
      format(
        'El turno del %s a las %s pasó a %s',
        to_char(v_block.date, 'DD/MM/YYYY'),
        to_char(v_window.offer_start, 'HH24:MI'),
        v_candidate.customer_name
      ),
      jsonb_build_object(
        'waitlist_id', v_candidate.id,
        'offer_token', v_token,
        'customer_name', v_candidate.customer_name,
        'date', v_block.date,
        'start_time', v_window.offer_start
      )
    );

    rotated := true;
    next_waitlist_id := v_candidate.id;
    next_customer_name := v_candidate.customer_name;
    RETURN NEXT;
    RETURN;
  END IF;

  DELETE FROM blocked_slots WHERE id = v_block.id;

  PERFORM notify_waitlist_staff(
    v_block.tenant_id,
    v_block.employee_id,
    'waitlist_no_more',
    'Sin más personas en la lista de espera',
    format(
      'El turno del %s a las %s quedó disponible',
      to_char(v_block.date, 'DD/MM/YYYY'),
      to_char(COALESCE(v_window.offer_start, v_block.start_time), 'HH24:MI')
    ),
    jsonb_build_object('date', v_block.date, 'start_time', COALESCE(v_window.offer_start, v_block.start_time))
  );

  rotated := false;
  RETURN NEXT;
END;
$function$;

-- 7. Cancelar una solicitud sin borrarla ------------------------
CREATE OR REPLACE FUNCTION public.cancel_waitlist_entry(p_waitlist_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_entry RECORD;
  v_user RECORD;
BEGIN
  SELECT w.* INTO v_entry
  FROM waitlist w
  WHERE w.id = p_waitlist_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT u.id AS user_id, u.tenant_id, u.role
    INTO v_user
  FROM users u
  WHERE u.supabase_user_id = auth.uid()
    AND u.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Debes iniciar sesión';
  END IF;

  IF v_user.role <> 'super_admin' AND v_user.tenant_id IS DISTINCT FROM v_entry.tenant_id THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  UPDATE waitlist
  SET status = 'cancelled',
      notified_at = NULL,
      offered_slot_date = NULL,
      offered_slot_time = NULL,
      offered_slot_end = NULL,
      offer_expires_at = NULL,
      offer_token = NULL,
      offer_created_by = NULL,
      updated_at = now()
  WHERE id = p_waitlist_id;

  DELETE FROM blocked_slots
  WHERE waitlist_id = p_waitlist_id
    AND source = 'waitlist_offer';
END;
$function$;

-- 8. Permisos ---------------------------------------------------
REVOKE ALL ON FUNCTION public.waitlist_min_lead_minutes(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.waitlist_min_lead_minutes(UUID) TO service_role;

REVOKE EXECUTE ON FUNCTION public.get_no_show_options(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_no_show_options(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.record_waitlist_slot_event(UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_waitlist_slot_event(UUID, TEXT, UUID, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.cancel_waitlist_entry(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_waitlist_entry(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
