-- =============================================================
-- Ofrecer el turno cancelado a una persona concreta de la cola
-- =============================================================
-- `offer_waitlist_slot` acepta opcionalmente `p_waitlist_id`.
--   * Sin ID: mantiene el comportamiento actual (primero en cola).
--   * Con ID: valida que la persona siga esperando y que su
--     preferencia corresponda al turno real (servicio, fecha,
--     hora y empleado) antes de generar el link.
--
-- Si había una oferta activa para otra persona, se cancela primero
-- para no dejar dos holds sobre el mismo turno.
-- =============================================================

DROP FUNCTION IF EXISTS public.offer_waitlist_slot(UUID);

CREATE OR REPLACE FUNCTION public.offer_waitlist_slot(
  p_booking_id UUID,
  p_waitlist_id UUID DEFAULT NULL
)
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
      NULLIF(v_booking.custom_duration_minutes, 0),
      NULLIF(ROUND(EXTRACT(EPOCH FROM (v_booking.end_time - v_booking.start_time)) / 60)::INT, 0),
      v_service.duration_minutes
    )
  );

  IF NOT COALESCE(v_window.can_offer, false) THEN
    action := 'available';
    message := 'El turno quedó disponible, pero ya no queda tiempo para ofrecerlo.';
    RETURN NEXT;
    RETURN;
  END IF;

  -- Oferta activa para este turno.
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
    -- Sin candidato explícito, o si la oferta activa ya es para esa
    -- persona, devolvemos la oferta existente sin rotar.
    IF p_waitlist_id IS NULL OR v_existing.id = p_waitlist_id THEN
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

    -- Se pidió otra persona: liberamos la oferta anterior antes de
    -- crear el nuevo hold.
    PERFORM public.cancel_waitlist_offer(v_existing.id);
  END IF;

  IF p_waitlist_id IS NOT NULL THEN
    SELECT w.*
      INTO v_candidate
    FROM waitlist w
    WHERE w.id = p_waitlist_id
      AND w.tenant_id = v_booking.tenant_id
      AND w.service_id = v_booking.service_id
      AND (w.employee_id IS NULL OR w.employee_id = v_booking.employee_id)
      AND w.preferred_date = v_booking.date
      AND w.status = 'waiting'
      AND w.entry_expires_at > now()
      AND (
        w.preference = 'flexible'
        OR w.preferred_times ? v_booking.start_time::text
        OR w.preferred_time_start = v_booking.start_time
      );

    IF NOT FOUND THEN
      RAISE EXCEPTION 'La persona seleccionada ya no está disponible para este turno';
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
      action := 'available';
      message := 'No hay nadie en la cola; el turno quedó disponible.';
      RETURN NEXT;
      RETURN;
    END IF;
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

REVOKE ALL ON FUNCTION public.offer_waitlist_slot(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.offer_waitlist_slot(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.offer_waitlist_slot(UUID, UUID) TO service_role;

NOTIFY pgrst, 'reload schema';
