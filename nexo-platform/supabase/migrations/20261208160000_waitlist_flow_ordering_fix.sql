-- ============================================================
-- 20261208160000_waitlist_flow_ordering_fix.sql
-- 1) resolve_no_show limpia ofertas previas ANTES de elegir al
--    siguiente candidato, para no saltarse a la persona cuya
--    oferta acaba de vencer.
-- 2) assign_waitlist_entry devuelve a la cola cualquier otra
--    oferta pendiente de la misma cita antes de asignar.
-- ============================================================

CREATE OR REPLACE FUNCTION public.resolve_no_show(p_booking_id uuid, p_action text)
RETURNS TABLE (
  action text,
  waitlist_id uuid,
  offer_token text,
  offer_expires_at timestamptz,
  offer_start time,
  offer_end time,
  customer_name text,
  customer_phone text,
  message text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_user RECORD;
  v_booking RECORD;
  v_service RECORD;
  v_candidate RECORD;
  v_window RECORD;
  v_old_status TEXT;
  v_token TEXT;
  v_expires TIMESTAMPTZ;
  v_new_booking_id UUID;
BEGIN
  IF p_action NOT IN ('offer', 'assign', 'available', 'closed') THEN
    RAISE EXCEPTION 'Acción no válida';
  END IF;

  SELECT * INTO v_user FROM public.require_booking_staff(p_booking_id);

  SELECT b.* INTO v_booking
  FROM bookings b
  WHERE b.id = p_booking_id AND b.deleted_at IS NULL;

  SELECT s.duration_minutes, s.requires_approval
    INTO v_service
  FROM services s
  WHERE s.id = v_booking.service_id;

  -- Limpiar ofertas/bloqueos automáticos previos de esta cita.
  -- La persona que tenía la oferta vuelve a la cola (no pierde su lugar).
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

  IF p_action IN ('offer', 'assign') THEN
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
      RAISE EXCEPTION 'Ya no queda tiempo suficiente para ofrecer este turno';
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
      RAISE EXCEPTION 'No hay nadie en la lista de espera para este turno';
    END IF;
  END IF;

  -- Marcar no-show (si aún no lo está).
  IF v_booking.status <> 'no_show' THEN
    v_old_status := v_booking.status;
    UPDATE bookings
    SET status = 'no_show',
        no_show_at = now(),
        completed_at = NULL,
        completed_by = NULL,
        updated_at = now()
    WHERE id = v_booking.id;

    INSERT INTO booking_status_log (
      tenant_id, booking_id, old_status, new_status, changed_by, changed_by_name, reason
    ) VALUES (
      v_booking.tenant_id, v_booking.id, v_old_status, 'no_show',
      'employee', v_user.full_name, 'Turno descartado'
    );
  END IF;

  IF p_action = 'assign' THEN
    v_new_booking_id := assign_waitlist_entry(
      v_booking.id, v_candidate.id, v_user.user_id, v_user.full_name
    );
    action := 'assign';
    waitlist_id := v_candidate.id;
    customer_name := v_candidate.customer_name;
    customer_phone := v_candidate.customer_phone;
    message := format(
      'Turno asignado a %s. Se creó la cita de las %s.',
      v_candidate.customer_name,
      to_char(v_window.offer_start, 'HH24:MI')
    );
    RETURN NEXT;
    RETURN;
  END IF;

  IF p_action = 'offer' THEN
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
    RETURN;
  END IF;

  IF p_action = 'available' THEN
    action := 'available';
    message := 'El turno quedó disponible para nuevas reservas.';
    RETURN NEXT;
    RETURN;
  END IF;

  -- p_action = 'closed'
  INSERT INTO blocked_slots (
    tenant_id, employee_id, date, start_time, end_time,
    reason, created_by, source, booking_id
  ) VALUES (
    v_booking.tenant_id,
    v_booking.employee_id,
    v_booking.date,
    v_booking.start_time,
    v_booking.end_time,
    'Turno cerrado tras no-show',
    v_user.user_id,
    'no_show_closed',
    v_booking.id
  );

  action := 'closed';
  message := 'El turno quedó cerrado.';
  RETURN NEXT;
END;
$function$;

CREATE OR REPLACE FUNCTION public.assign_waitlist_entry(
  p_booking_id uuid,
  p_waitlist_id uuid,
  p_user_id uuid,
  p_user_name text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_booking RECORD;
  v_entry RECORD;
  v_service RECORD;
  v_window RECORD;
  v_new_booking_id UUID;
  v_status TEXT;
BEGIN
  SELECT b.* INTO v_booking
  FROM bookings b
  WHERE b.id = p_booking_id AND b.deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cita no encontrada';
  END IF;

  SELECT s.duration_minutes, s.requires_approval
    INTO v_service
  FROM services s
  WHERE s.id = v_booking.service_id;

  SELECT w.* INTO v_entry
  FROM waitlist w
  WHERE w.id = p_waitlist_id
    AND w.status = 'waiting';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La persona ya no está disponible en la cola';
  END IF;

  IF v_entry.tenant_id IS DISTINCT FROM v_booking.tenant_id
     OR v_entry.service_id IS DISTINCT FROM v_booking.service_id
     OR v_entry.preferred_date IS DISTINCT FROM v_booking.date
     OR (v_entry.employee_id IS NOT NULL AND v_entry.employee_id IS DISTINCT FROM v_booking.employee_id)
     OR NOT (
       v_entry.preference = 'flexible'
       OR v_entry.preferred_times ? v_booking.start_time::text
       OR v_entry.preferred_time_start = v_booking.start_time
     ) THEN
    RAISE EXCEPTION 'Esa persona no solicitó este turno';
  END IF;

  IF v_entry.entry_expires_at <= now() THEN
    RAISE EXCEPTION 'La solicitud de esa persona ya venció';
  END IF;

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
    RAISE EXCEPTION 'Ya no queda tiempo suficiente para asignar este turno';
  END IF;

  -- Cualquier otra oferta pendiente de esta cita vuelve a la cola.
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
    AND w.id <> p_waitlist_id
    AND w.id IN (
      SELECT bs.waitlist_id
      FROM blocked_slots bs
      WHERE bs.booking_id = p_booking_id
        AND bs.source = 'waitlist_offer'
        AND bs.waitlist_id IS NOT NULL
    );

  DELETE FROM blocked_slots
  WHERE booking_id = p_booking_id
    AND source IN ('waitlist_offer', 'no_show_closed');

  UPDATE waitlist
  SET status = 'converted',
      notified_at = now(),
      offered_slot_date = v_booking.date,
      offered_slot_time = v_window.offer_start,
      offered_slot_end = v_window.offer_end,
      updated_at = now()
  WHERE id = p_waitlist_id;

  v_status := CASE
    WHEN COALESCE(v_service.requires_approval, false) THEN 'pending_approval'
    ELSE 'confirmed'
  END;

  INSERT INTO bookings (
    tenant_id, service_id, employee_id, date, start_time, end_time,
    customer_name, customer_email, customer_phone, source, status, participant_count
  ) VALUES (
    v_booking.tenant_id,
    v_booking.service_id,
    COALESCE(v_entry.employee_id, v_booking.employee_id),
    v_booking.date,
    v_window.offer_start,
    v_window.offer_end,
    v_entry.customer_name,
    v_entry.customer_email,
    v_entry.customer_phone,
    'manual',
    v_status,
    1
  )
  RETURNING id INTO v_new_booking_id;

  PERFORM notify_waitlist_staff(
    v_booking.tenant_id,
    v_booking.employee_id,
    'waitlist_assigned',
    'Turno asignado a la lista de espera',
    format(
      '%s tomó el turno del %s a las %s',
      v_entry.customer_name,
      to_char(v_booking.date, 'DD/MM/YYYY'),
      to_char(v_window.offer_start, 'HH24:MI')
    ),
    jsonb_build_object(
      'booking_id', v_new_booking_id,
      'waitlist_id', p_waitlist_id,
      'customer_name', v_entry.customer_name,
      'date', v_booking.date,
      'start_time', v_window.offer_start
    )
  );

  RETURN v_new_booking_id;
END;
$function$;
