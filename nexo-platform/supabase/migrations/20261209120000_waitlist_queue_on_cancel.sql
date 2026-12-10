-- =============================================================
-- Cola de espera activada por CANCELACIÓN (no por no-show)
-- =============================================================
-- Regla de negocio:
--  * El no-show es cierre diario: el turno se consume y no se ofrece.
--  * La cancelación (cliente o empleado) libera un turno futuro y ahí
--    sí se activa la cola de espera.
--
-- Esta migración:
--  1. Crea `offer_waitlist_slot` para ofrecer un turno cancelado al
--     primero en cola (link de 30 min + hold en blocked_slots).
--  2. Permite asignar manualmente desde una cita cancelada.
--  3. Permite reabrir una cita cancelada limpiando su oferta/bloqueo.
-- =============================================================

-- 1. Ofrecer el turno de una cita cancelada ---------------------
CREATE OR REPLACE FUNCTION public.offer_waitlist_slot(p_booking_id UUID)
RETURNS TABLE (
  action TEXT,
  waitlist_id UUID,
  offer_token TEXT,
  offer_expires_at TIMESTAMPTZ,
  offer_start TIME,
  offer_end TIME,
  customer_name TEXT,
  customer_phone TEXT,
  message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user RECORD;
  v_booking RECORD;
  v_service RECORD;
  v_window RECORD;
  v_candidate RECORD;
  v_existing RECORD;
  v_token TEXT;
  v_expires TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_user FROM public.require_booking_staff(p_booking_id);

  SELECT b.*
    INTO v_booking
  FROM bookings b
  WHERE b.id = p_booking_id
    AND b.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cita no encontrada';
  END IF;

  IF v_booking.status <> 'cancelled' THEN
    RAISE EXCEPTION 'Solo se puede ofrecer el turno de una cita cancelada';
  END IF;

  SELECT s.duration_minutes
    INTO v_service
  FROM services s
  WHERE s.id = v_booking.service_id;

  SELECT * INTO v_window
  FROM waitlist_offer_window(
    v_booking.tenant_id,
    v_booking.date,
    v_booking.start_time,
    v_booking.end_time,
    COALESCE(
      v_service.duration_minutes,
      EXTRACT(EPOCH FROM (v_booking.end_time - v_booking.start_time))::INT
    )
  );

  IF NOT COALESCE(v_window.can_offer, false) THEN
    action := 'available';
    message := 'El turno quedó disponible, pero ya no queda tiempo para ofrecerlo.';
    RETURN NEXT;
    RETURN;
  END IF;

  -- Si ya hay una oferta activa para esta cita, devolverla sin rotar.
  SELECT w.*
    INTO v_existing
  FROM waitlist w
  JOIN blocked_slots bs
    ON bs.waitlist_id = w.id
   AND bs.booking_id = v_booking.id
   AND bs.source = 'waitlist_offer'
  WHERE w.status = 'notified'
    AND w.offer_token IS NOT NULL
    AND w.offer_expires_at IS NOT NULL
    AND w.offer_expires_at > now()
  ORDER BY w.offer_expires_at ASC
  LIMIT 1;

  IF FOUND THEN
    action := 'offer';
    waitlist_id := v_existing.id;
    offer_token := v_existing.offer_token;
    offer_expires_at := v_existing.offer_expires_at;
    offer_start := v_existing.offered_slot_time;
    offer_end := v_existing.offered_slot_end;
    customer_name := v_existing.customer_name;
    customer_phone := v_existing.customer_phone;
    message := 'Ya existe un link activo para este turno.';
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT * INTO v_candidate
  FROM waitlist_first_candidate(
    v_booking.tenant_id,
    v_booking.service_id,
    v_booking.employee_id,
    v_booking.date,
    v_booking.start_time
  );

  IF v_candidate.id IS NULL THEN
    action := 'available';
    message := 'No hay nadie en la cola; el turno quedó disponible.';
    RETURN NEXT;
    RETURN;
  END IF;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires := now() + INTERVAL '30 minutes';

  UPDATE waitlist
  SET status = 'notified',
      notified_at = now(),
      offered_slot_date = v_booking.date,
      offered_slot_time = v_window.offer_start,
      offered_slot_end = v_window.offer_end,
      offer_expires_at = v_expires,
      offer_token = v_token,
      offer_created_by = v_user.user_id,
      updated_at = now()
  WHERE id = v_candidate.id;

  INSERT INTO blocked_slots (
    tenant_id, employee_id, date, start_time, end_time,
    reason, created_by, source, booking_id, waitlist_id
  ) VALUES (
    v_booking.tenant_id,
    v_booking.employee_id,
    v_booking.date,
    v_window.offer_start,
    v_window.offer_end,
    format('Oferta de lista de espera a %s', v_candidate.customer_name),
    v_user.user_id,
    'waitlist_offer',
    v_booking.id,
    v_candidate.id
  );

  action := 'offer';
  waitlist_id := v_candidate.id;
  offer_token := v_token;
  offer_expires_at := v_expires;
  offer_start := v_window.offer_start;
  offer_end := v_window.offer_end;
  customer_name := v_candidate.customer_name;
  customer_phone := v_candidate.customer_phone;
  message := 'Link de confirmación generado.';
  RETURN NEXT;
END;
$function$;

-- 2. Asignación manual desde una cita cancelada -----------------
CREATE OR REPLACE FUNCTION public.assign_waitlist_to_booking(
  p_booking_id UUID,
  p_waitlist_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user RECORD;
  v_booking RECORD;
  v_candidate RECORD;
  v_new_booking_id UUID;
BEGIN
  SELECT * INTO v_user FROM public.require_booking_staff(p_booking_id);

  SELECT b.* INTO v_booking
  FROM bookings b
  WHERE b.id = p_booking_id AND b.deleted_at IS NULL;

  IF v_booking.status <> 'cancelled' THEN
    RAISE EXCEPTION 'Solo se puede asignar el turno de una cita cancelada';
  END IF;

  IF p_waitlist_id IS NOT NULL THEN
    SELECT w.* INTO v_candidate
    FROM waitlist w
    WHERE w.id = p_waitlist_id AND w.status = 'waiting';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'La persona ya no está disponible en la cola';
    END IF;
  ELSE
    SELECT * INTO v_candidate
    FROM waitlist_first_candidate(
      v_booking.tenant_id,
      v_booking.service_id,
      v_booking.employee_id,
      v_booking.date,
      v_booking.start_time
    );
    IF v_candidate.id IS NULL THEN
      RAISE EXCEPTION 'No hay nadie en la lista de espera para este turno';
    END IF;
  END IF;

  v_new_booking_id := assign_waitlist_entry(
    p_booking_id, v_candidate.id, v_user.user_id, v_user.full_name
  );

  RETURN v_new_booking_id;
END;
$function$;

-- 3. Reabrir también una cita cancelada -------------------------
CREATE OR REPLACE FUNCTION public.reopen_booking(p_booking_id UUID)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user RECORD;
  v_booking public.bookings%ROWTYPE;
  v_old_status TEXT;
BEGIN
  SELECT * INTO v_user FROM public.require_booking_staff(p_booking_id);

  SELECT * INTO v_booking
  FROM bookings
  WHERE id = p_booking_id AND deleted_at IS NULL;

  IF v_booking.status NOT IN ('no_show', 'completed', 'cancelled') THEN
    RAISE EXCEPTION 'La cita no está cancelada, descartada ni asistida';
  END IF;

  -- Si otra cita ya ocupó el hueco, no se puede reabrir.
  IF EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.tenant_id = v_booking.tenant_id
      AND b.employee_id = v_booking.employee_id
      AND b.date = v_booking.date
      AND b.id <> v_booking.id
      AND b.status NOT IN ('cancelled', 'no_show')
      AND b.deleted_at IS NULL
      AND v_booking.start_time < b.end_time
      AND v_booking.end_time > b.start_time
  ) THEN
    RAISE EXCEPTION 'El horario ya fue ocupado por otra cita';
  END IF;

  -- Devolver a la cola la oferta pendiente y retirar bloqueos automáticos.
  UPDATE waitlist w
  SET status = 'waiting',
      notified_at = NULL,
      offered_slot_date = NULL,
      offered_slot_time = NULL,
      offered_slot_end = NULL,
      offer_expires_at = NULL,
      offer_token = NULL,
      offer_created_by = NULL,
      updated_at = now()
  WHERE w.status = 'notified'
    AND w.id IN (
      SELECT bs.waitlist_id
      FROM blocked_slots bs
      WHERE bs.booking_id = v_booking.id
        AND bs.source = 'waitlist_offer'
        AND bs.waitlist_id IS NOT NULL
    );

  DELETE FROM blocked_slots
  WHERE booking_id = v_booking.id
    AND source IN ('waitlist_offer', 'no_show_closed');

  v_old_status := v_booking.status;

  UPDATE bookings
  SET status = 'confirmed',
      no_show_at = NULL,
      completed_at = NULL,
      completed_by = NULL,
      cancelled_at = NULL,
      cancelled_by = NULL,
      cancellation_reason = NULL,
      updated_at = now()
  WHERE id = v_booking.id
  RETURNING * INTO v_booking;

  INSERT INTO booking_status_log (
    tenant_id, booking_id, old_status, new_status, changed_by, changed_by_name, reason
  ) VALUES (
    v_booking.tenant_id, v_booking.id, v_old_status, 'confirmed',
    'employee', v_user.full_name, 'Cita reabierta'
  );

  RETURN v_booking;
END;
$function$;

-- 4. Permisos ---------------------------------------------------
REVOKE ALL ON FUNCTION public.offer_waitlist_slot(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.offer_waitlist_slot(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.assign_waitlist_to_booking(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_waitlist_to_booking(UUID, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.reopen_booking(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reopen_booking(UUID) TO authenticated;
