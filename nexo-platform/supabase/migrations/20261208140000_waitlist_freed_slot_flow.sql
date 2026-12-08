-- ============================================================
-- 20261208140000_waitlist_freed_slot_flow.sql
-- ============================================================

-- ============================================================
-- Flujo: turno liberado por no-show + lista de espera
-- ============================================================
-- Objetivo:
--  * Al descartar una cita (no-show), decidir qué hacer con el hueco:
--    ofrecerlo a la lista de espera, mantenerlo disponible o cerrarlo.
--  * Generar un link de confirmación de un solo uso para el cliente.
--  * Si el cliente rechaza o el link vence, rotar al siguiente en cola.
--  * Asignación manual directa (sin link) desde la ficha.
--  * Indicador de "esperando confirmación" en agenda y ficha.
-- ============================================================

-- 1. Esquema ---------------------------------------------------
ALTER TABLE public.waitlist
  ADD COLUMN IF NOT EXISTS offered_slot_end TIME,
  ADD COLUMN IF NOT EXISTS offer_created_by UUID;

ALTER TABLE public.blocked_slots
  ADD COLUMN IF NOT EXISTS source VARCHAR(32) NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS booking_id UUID,
  ADD COLUMN IF NOT EXISTS waitlist_id UUID;

CREATE INDEX IF NOT EXISTS idx_blocked_slots_booking
  ON public.blocked_slots (booking_id);
CREATE INDEX IF NOT EXISTS idx_blocked_slots_waitlist
  ON public.blocked_slots (waitlist_id);
CREATE INDEX IF NOT EXISTS idx_waitlist_offer_token
  ON public.waitlist (offer_token);

-- 2. Disponibilidad: una cita no_show ya no ocupa el horario ----
-- (los bloques de oferta/cierre se siguen respetando vía blocked_slots)
-- Las definiciones completas se insertan más abajo desde la base actual.

-- 3. Doble reserva: no_show no bloquea --------------------------
CREATE OR REPLACE FUNCTION public.prevent_double_booking()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  IF EXISTS (
    SELECT 1 FROM bookings b
    JOIN services s ON s.id = b.service_id
    WHERE b.employee_id = NEW.employee_id
      AND b.date = NEW.date
      AND b.status NOT IN ('cancelled', 'no_show')
      AND b.deleted_at IS NULL
      AND b.id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND NEW.start_time < b.end_time
      AND NEW.end_time > b.start_time
  ) THEN
    RAISE EXCEPTION 'El empleado ya tiene una cita en ese horario.';
  END IF;
  RETURN NEW;
END;
$function$;

-- 4. Helpers de autorización y notificación --------------------
CREATE OR REPLACE FUNCTION public.require_booking_staff(p_booking_id UUID)
RETURNS TABLE (
  user_id UUID,
  tenant_id UUID,
  role VARCHAR,
  full_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user RECORD;
  v_booking RECORD;
BEGIN
  SELECT u.id, u.tenant_id, u.role, u.first_name, u.last_name
    INTO v_user
  FROM users u
  WHERE u.supabase_user_id = auth.uid()
    AND u.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Debes iniciar sesión';
  END IF;

  SELECT b.tenant_id, b.employee_id
    INTO v_booking
  FROM bookings b
  WHERE b.id = p_booking_id
    AND b.deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cita no encontrada';
  END IF;

  IF v_user.role <> 'super_admin' AND v_user.tenant_id IS DISTINCT FROM v_booking.tenant_id THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  IF v_user.role NOT IN ('owner', 'admin', 'super_admin')
     AND NOT EXISTS (
       SELECT 1 FROM employees e
       WHERE e.id = v_booking.employee_id
         AND e.user_id = v_user.id
         AND e.deleted_at IS NULL
     ) THEN
    RAISE EXCEPTION 'Solo el especialista asignado puede gestionar esta cita';
  END IF;

  user_id := v_user.id;
  tenant_id := v_user.tenant_id;
  role := v_user.role;
  full_name := NULLIF(
    TRIM(COALESCE(v_user.first_name, '') || ' ' || COALESCE(v_user.last_name, '')),
    ''
  );
  RETURN NEXT;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_waitlist_staff(
  p_tenant_id UUID,
  p_employee_id UUID,
  p_type VARCHAR,
  p_title TEXT,
  p_body TEXT,
  p_data JSONB DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid UUID;
  v_employee_user UUID;
BEGIN
  SELECT e.user_id INTO v_employee_user
  FROM employees e
  WHERE e.id = p_employee_id;

  FOR v_uid IN
    SELECT DISTINCT u.id
    FROM users u
    WHERE u.tenant_id = p_tenant_id
      AND u.deleted_at IS NULL
      AND (u.role IN ('owner', 'admin') OR u.id = v_employee_user)
  LOOP
    PERFORM create_notification(
      p_tenant_id,
      v_uid,
      COALESCE(NULLIF(p_type, ''), 'waitlist_update'),
      p_title,
      p_body,
      COALESCE(p_data, '{}'::jsonb)
    );
  END LOOP;
END;
$function$;

-- 5. Ventana de la oferta --------------------------------------
-- Calcula la hora de inicio/Fin que se ofrecerá al cliente.
-- Si el turno ya comenzó, se mueve al siguiente bloque de 5 minutos
-- (con 10 minutos de margen) y se conserva la duración del servicio.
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
  v_base TIMESTAMP;
  v_start TIME;
  v_end TIME;
BEGIN
  SELECT COALESCE(NULLIF(t.timezone, ''), 'UTC') INTO v_tz
  FROM tenants t
  WHERE t.id = p_tenant_id;

  v_now_local := now() AT TIME ZONE COALESCE(v_tz, 'UTC');
  v_today := v_now_local::date;

  IF p_date < v_today THEN
    offer_start := NULL;
    offer_end := NULL;
    can_offer := false;
    RETURN NEXT;
    RETURN;
  END IF;

  IF p_date > v_today THEN
    v_start := p_start_time;
  ELSIF p_start_time > (v_now_local::time + INTERVAL '10 minutes') THEN
    v_start := p_start_time;
  ELSE
    v_base := date_trunc('minute', v_now_local + INTERVAL '10 minutes');
    v_base := date_trunc('hour', v_base)
      + make_interval(mins => (CEIL(EXTRACT(MINUTE FROM v_base) / 5.0) * 5)::int);
    v_start := GREATEST(p_start_time, v_base::time);
  END IF;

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
  v_now_local TIMESTAMP;
BEGIN
  SELECT COALESCE(NULLIF(t.timezone, ''), 'UTC') INTO v_tz
  FROM tenants t
  WHERE t.id = p_tenant_id;

  v_now_local := now() AT TIME ZONE COALESCE(v_tz, 'UTC');

  IF p_date > v_now_local::date THEN
    RETURN true;
  END IF;
  IF p_date < v_now_local::date THEN
    RETURN false;
  END IF;
  RETURN p_start_time > (v_now_local + INTERVAL '15 minutes')::time;
END;
$function$;

-- 6. Candidato de la cola para un hueco ------------------------
-- Mismo negocio/servicio, mismo día, empleado exacto o "cualquiera",
-- y que haya pedido esa hora (o sea flexible). Orden: posición/creación.
CREATE OR REPLACE FUNCTION public.waitlist_first_candidate(
  p_tenant_id UUID,
  p_service_id UUID,
  p_employee_id UUID,
  p_date DATE,
  p_start_time TIME
)
RETURNS SETOF public.waitlist
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT w.*
  FROM public.waitlist w
  WHERE w.tenant_id = p_tenant_id
    AND w.service_id = p_service_id
    AND (w.employee_id IS NULL OR w.employee_id = p_employee_id)
    AND w.preferred_date = p_date
    AND w.status = 'waiting'
    AND w.entry_expires_at > now()
    AND (
      w.preference = 'flexible'
      OR w.preferred_times ? p_start_time::text
      OR w.preferred_time_start = p_start_time
    )
  ORDER BY w.position ASC, w.created_at ASC
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.waitlist_candidates_count(
  p_tenant_id UUID,
  p_service_id UUID,
  p_employee_id UUID,
  p_date DATE,
  p_start_time TIME
)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT COUNT(*)::INT
  FROM public.waitlist w
  WHERE w.tenant_id = p_tenant_id
    AND w.service_id = p_service_id
    AND (w.employee_id IS NULL OR w.employee_id = p_employee_id)
    AND w.preferred_date = p_date
    AND w.status = 'waiting'
    AND w.entry_expires_at > now()
    AND (
      w.preference = 'flexible'
      OR w.preferred_times ? p_start_time::text
      OR w.preferred_time_start = p_start_time
    );
$function$;


-- 2b. Funciones de disponibilidad (no_show ya no ocupa) ------
CREATE OR REPLACE FUNCTION public.get_available_slots(p_tenant_id uuid, p_employee_id uuid, p_date date, p_service_duration integer, p_service_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(start_time time without time zone, end_time time without time zone, slot_type character varying, capacity_remaining integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_dow INT;
  v_tenant_tz TEXT;
  v_local_now TIMESTAMP;
  v_min_ts TIMESTAMPTZ;
  v_max_date DATE;
  v_advance_days INT;
  v_min_advance INT;
  v_has_employee_shift BOOLEAN;
  v_shift RECORD;
  v_shift_start TIME;
  v_shift_end TIME;
  v_slot_start TIMESTAMPTZ;
  v_slot_end_time TIMESTAMPTZ;
  v_slot_end TIMESTAMPTZ;
  v_booked_start TIME;
  v_booked_end TIME;
  v_last_end TIME;
  v_source_found BOOLEAN := FALSE;
  v_mode VARCHAR(10);
  v_interval INT;
  v_max_participants INT;
  v_existing_count INT;
  v_resource_id UUID;
  v_fsd RECORD;
BEGIN
  v_dow := EXTRACT(DOW FROM p_date)::INT;

  SELECT t.timezone INTO v_tenant_tz
  FROM tenants t WHERE t.id = p_tenant_id;
  v_local_now := now() AT TIME ZONE COALESCE(v_tenant_tz, 'UTC');

  -- Advance policy: per employee (self-managed). Fallback 7 days / 15 min.
  v_advance_days := 7;
  v_min_advance := 15;
  SELECT e.advance_booking_days, e.min_advance_minutes
    INTO v_advance_days, v_min_advance
  FROM employees e
  WHERE e.tenant_id = p_tenant_id
    AND e.id = p_employee_id;
  v_advance_days := COALESCE(v_advance_days, 7);
  v_min_advance := COALESCE(v_min_advance, 15);

  v_max_date := CURRENT_DATE + (v_advance_days || ' days')::INTERVAL;
  IF p_date > v_max_date THEN
    RETURN;
  END IF;

  v_min_ts := v_local_now + (v_min_advance || ' minutes')::INTERVAL;

  IF p_service_id IS NOT NULL THEN
    SELECT COALESCE(s.max_participants, 1) INTO v_max_participants
    FROM services s WHERE s.id = p_service_id;

    SELECT sr.resource_id INTO v_resource_id
    FROM service_resources sr
    WHERE sr.tenant_id = p_tenant_id
      AND sr.service_id = p_service_id
    LIMIT 1;
  END IF;
  IF v_max_participants IS NULL THEN v_max_participants := 1; END IF;

  -- 0. Holiday check (global or per-employee)
  IF EXISTS (
    SELECT 1 FROM holiday_exceptions he
    WHERE he.tenant_id = p_tenant_id
      AND he.date = p_date
      AND he.is_closed = true
      AND (he.employee_id IS NULL OR he.employee_id = p_employee_id)
  ) THEN
    RETURN;
  END IF;

  -- PRIORITY 1: booking_windows (date-specific availability).
  -- Keeps its own slot config; slots use raw window boundaries.
  IF p_service_id IS NOT NULL THEN
    SELECT bw.slot_mode, bw.slot_interval_minutes, bw.start_time, bw.end_time
    INTO v_mode, v_interval, v_shift_start, v_shift_end
    FROM booking_windows bw
    WHERE bw.tenant_id = p_tenant_id
      AND bw.employee_id = p_employee_id
      AND bw.service_id = p_service_id
      AND p_date BETWEEN bw.start_date AND bw.end_date
      AND bw.is_active = true
    LIMIT 1;

    IF FOUND THEN
      v_source_found := TRUE;
    END IF;
  END IF;

  -- PRIORITY 2: fixed_slot_definitions (subdivided by service duration)
  IF NOT v_source_found AND EXISTS (
    SELECT 1 FROM fixed_slot_definitions fsd
    WHERE fsd.tenant_id = p_tenant_id
      AND fsd.employee_id = p_employee_id
      AND fsd.day_of_week = v_dow
      AND fsd.is_active = true
  ) THEN
    FOR v_fsd IN
      SELECT fsd.start_time, fsd.end_time
      FROM fixed_slot_definitions fsd
      WHERE fsd.tenant_id = p_tenant_id
        AND fsd.employee_id = p_employee_id
        AND fsd.day_of_week = v_dow
        AND fsd.is_active = true
    LOOP
      FOR v_slot_start IN
        SELECT gs FROM generate_series(
          (p_date || ' ' || v_fsd.start_time::TEXT)::TIMESTAMP,
          (p_date || ' ' || v_fsd.end_time::TEXT)::TIMESTAMP
            - (p_service_duration || ' minutes')::INTERVAL,
          (p_service_duration || ' minutes')::INTERVAL
        ) gs
      LOOP
        IF v_slot_start >= v_min_ts THEN
          v_slot_end_time := v_slot_start + (p_service_duration || ' minutes')::INTERVAL;

          -- Slot bloqueado manualmente → no bookable
          IF EXISTS (
            SELECT 1 FROM blocked_slots bs
            WHERE bs.tenant_id = p_tenant_id
              AND bs.employee_id = p_employee_id
              AND bs.date = p_date
              AND v_slot_start::TIME < bs.end_time
              AND v_slot_end_time::TIME > bs.start_time
          ) THEN
            CONTINUE;
          END IF;

          -- Count existing participants in this sub-slot
          SELECT COALESCE(SUM(eb.participant_count), 0) INTO v_existing_count
          FROM bookings eb
          WHERE eb.tenant_id = p_tenant_id
            AND eb.employee_id = p_employee_id
            AND eb.date = p_date
            AND eb.status NOT IN ('cancelled', 'no_show')
            AND eb.deleted_at IS NULL
            AND v_slot_start::TIME < eb.end_time
            AND v_slot_end_time::TIME > eb.start_time;

          -- Resource availability check
          IF v_resource_id IS NOT NULL THEN
            IF EXISTS (
              SELECT 1 FROM bookings rb
              WHERE rb.tenant_id = p_tenant_id
                AND rb.resource_id = v_resource_id
                AND rb.date = p_date
                AND rb.status NOT IN ('cancelled', 'no_show')
                AND rb.deleted_at IS NULL
                AND v_slot_start::TIME < rb.end_time
                AND v_slot_end_time::TIME > rb.start_time
            ) THEN
              CONTINUE;
            END IF;
          END IF;

          IF v_existing_count < v_max_participants THEN
            start_time := v_slot_start::TIME;
            end_time := v_slot_end_time::TIME;
            slot_type := 'predefined';
            capacity_remaining := GREATEST(0, v_max_participants - v_existing_count);
            RETURN NEXT;
          END IF;
        END IF;
      END LOOP;
    END LOOP;
    RETURN;
  END IF;

  -- PRIORITY 3: schedules (recurring day-of-week).
  -- Every active shift of the day is offered; NO source-specific
  -- slot config: the grid is anchored to each shift start with a
  -- step equal to the service duration.
  IF NOT v_source_found THEN
    SELECT EXISTS (
      SELECT 1 FROM schedules s
      WHERE s.tenant_id = p_tenant_id
        AND s.employee_id = p_employee_id
        AND s.day_of_week = v_dow
        AND s.is_active = true
    ) INTO v_has_employee_shift;

    -- Fallback: business frame (employee_id NULL) when the worker
    -- has no own shifts for that day.
    IF NOT v_has_employee_shift AND NOT EXISTS (
      SELECT 1 FROM schedules s
      WHERE s.tenant_id = p_tenant_id
        AND s.employee_id IS NULL
        AND s.day_of_week = v_dow
        AND s.is_active = true
    ) THEN
      RETURN;
    END IF;

    FOR v_shift IN
      SELECT s.start_time, s.end_time
      FROM schedules s
      WHERE s.tenant_id = p_tenant_id
        AND s.day_of_week = v_dow
        AND s.is_active = true
        AND (
          CASE WHEN v_has_employee_shift
            THEN s.employee_id = p_employee_id
            ELSE s.employee_id IS NULL
          END
        )
      ORDER BY s.start_time
    LOOP
      v_shift_start := v_shift.start_time;
      v_shift_end := v_shift.end_time;

      IF v_shift_end <= v_shift_start THEN
        CONTINUE;
      END IF;

      FOR v_slot_start IN
        SELECT gs FROM generate_series(
          (p_date || ' ' || v_shift_start::TEXT)::TIMESTAMP,
          (p_date || ' ' || v_shift_end::TEXT)::TIMESTAMP
            - (p_service_duration || ' minutes')::INTERVAL,
          (p_service_duration || ' minutes')::INTERVAL
        ) gs
      LOOP
        IF v_slot_start >= v_min_ts THEN
          v_slot_end_time := v_slot_start + (p_service_duration || ' minutes')::INTERVAL;

          -- Slot bloqueado manualmente → no bookable
          IF EXISTS (
            SELECT 1 FROM blocked_slots bs
            WHERE bs.tenant_id = p_tenant_id
              AND bs.employee_id = p_employee_id
              AND bs.date = p_date
              AND v_slot_start::TIME < bs.end_time
              AND v_slot_end_time::TIME > bs.start_time
          ) THEN
            CONTINUE;
          END IF;

          -- Count existing participants in this time range
          SELECT COALESCE(SUM(eb.participant_count), 0) INTO v_existing_count
          FROM bookings eb
          WHERE eb.tenant_id = p_tenant_id
            AND eb.employee_id = p_employee_id
            AND eb.date = p_date
            AND eb.status NOT IN ('cancelled', 'no_show')
            AND eb.deleted_at IS NULL
            AND v_slot_start::TIME < eb.end_time
            AND v_slot_end_time::TIME > eb.start_time;

          -- Resource availability check
          IF v_resource_id IS NOT NULL THEN
            IF EXISTS (
              SELECT 1 FROM bookings rb
              WHERE rb.tenant_id = p_tenant_id
                AND rb.resource_id = v_resource_id
                AND rb.date = p_date
                AND rb.status NOT IN ('cancelled', 'no_show')
                AND rb.deleted_at IS NULL
                AND v_slot_start::TIME < rb.end_time
                AND v_slot_end_time::TIME > rb.start_time
            ) THEN
              CONTINUE;
            END IF;
          END IF;

          IF v_existing_count < v_max_participants THEN
            start_time := v_slot_start::TIME;
            end_time := v_slot_end_time::TIME;
            slot_type := 'auto';
            capacity_remaining := GREATEST(0, v_max_participants - v_existing_count);
            RETURN NEXT;
          END IF;
        END IF;
      END LOOP;
    END LOOP;
    RETURN;
  END IF;

  -- booking_windows source: keep its fixed/flexible semantics
  -- (windows of free time, or duration grid inside the window).
  IF v_shift_end <= v_shift_start THEN
    RETURN;
  END IF;

  IF v_mode = 'flexible' THEN
    -- FLEXIBLE MODE: return continuous windows between bookings/blocks
    v_last_end := v_shift_start;

    FOR v_booked_start, v_booked_end IN
      SELECT eb.start_time, eb.end_time
      FROM bookings eb
      WHERE eb.tenant_id = p_tenant_id
        AND eb.employee_id = p_employee_id
        AND eb.date = p_date
        AND eb.status NOT IN ('cancelled', 'no_show')
        AND eb.deleted_at IS NULL
      UNION ALL
      SELECT bs.start_time, bs.end_time
      FROM blocked_slots bs
      WHERE bs.tenant_id = p_tenant_id
        AND bs.employee_id = p_employee_id
        AND bs.date = p_date
      ORDER BY 1
    LOOP
      IF v_last_end < v_booked_start THEN
        v_slot_start := (p_date || ' ' || v_last_end::TEXT)::TIMESTAMP;
        v_slot_end := (p_date || ' ' || v_booked_start::TEXT)::TIMESTAMP;
        IF (v_slot_end - v_slot_start) >= (p_service_duration || ' minutes')::INTERVAL THEN
          IF v_slot_start >= v_min_ts THEN
            IF v_resource_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM bookings rb
              WHERE rb.tenant_id = p_tenant_id
                AND rb.resource_id = v_resource_id
                AND rb.date = p_date
                AND rb.status NOT IN ('cancelled', 'no_show')
                AND rb.deleted_at IS NULL
                AND v_last_end < rb.end_time
                AND v_booked_start > rb.start_time
            ) THEN
              start_time := v_last_end;
              end_time := v_booked_start;
              slot_type := 'window';
              capacity_remaining := v_max_participants;
              RETURN NEXT;
            END IF;
          END IF;
        END IF;
      END IF;
      v_last_end := GREATEST(v_last_end, v_booked_end);
    END LOOP;

    -- Final window after last booking/block
    IF v_last_end < v_shift_end THEN
      v_slot_start := (p_date || ' ' || v_last_end::TEXT)::TIMESTAMP;
      v_slot_end := (p_date || ' ' || v_shift_end::TEXT)::TIMESTAMP;
      IF (v_slot_end - v_slot_start) >= (p_service_duration || ' minutes')::INTERVAL THEN
        IF v_slot_start >= v_min_ts THEN
          IF v_resource_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM bookings rb
            WHERE rb.tenant_id = p_tenant_id
              AND rb.resource_id = v_resource_id
              AND rb.date = p_date
              AND rb.status NOT IN ('cancelled', 'no_show')
              AND rb.deleted_at IS NULL
              AND v_last_end < rb.end_time
              AND v_shift_end > rb.start_time
          ) THEN
            start_time := v_last_end;
            end_time := v_shift_end;
            slot_type := 'window';
            capacity_remaining := v_max_participants;
            RETURN NEXT;
          END IF;
        END IF;
      END IF;
    END IF;

  ELSE
    -- FIXED MODE: auto-generate slots based on service duration
    FOR v_slot_start IN
      SELECT gs FROM generate_series(
        (p_date || ' ' || v_shift_start::TEXT)::TIMESTAMP,
        (p_date || ' ' || v_shift_end::TEXT)::TIMESTAMP
          - (p_service_duration || ' minutes')::INTERVAL,
        (p_service_duration || ' minutes')::INTERVAL
      ) gs
    LOOP
      IF v_slot_start >= v_min_ts THEN
        v_slot_end_time := v_slot_start + (p_service_duration || ' minutes')::INTERVAL;

        -- Slot bloqueado manualmente → no bookable
        IF EXISTS (
          SELECT 1 FROM blocked_slots bs
          WHERE bs.tenant_id = p_tenant_id
            AND bs.employee_id = p_employee_id
            AND bs.date = p_date
            AND v_slot_start::TIME < bs.end_time
            AND v_slot_end_time::TIME > bs.start_time
        ) THEN
          CONTINUE;
        END IF;

        -- Count existing participants in this time range
        SELECT COALESCE(SUM(eb.participant_count), 0) INTO v_existing_count
        FROM bookings eb
        WHERE eb.tenant_id = p_tenant_id
          AND eb.employee_id = p_employee_id
          AND eb.date = p_date
          AND eb.status NOT IN ('cancelled', 'no_show')
          AND eb.deleted_at IS NULL
          AND v_slot_start::TIME < eb.end_time
          AND v_slot_end_time::TIME > eb.start_time;

        -- Resource availability check
        IF v_resource_id IS NOT NULL THEN
          IF EXISTS (
            SELECT 1 FROM bookings rb
            WHERE rb.tenant_id = p_tenant_id
              AND rb.resource_id = v_resource_id
              AND rb.date = p_date
              AND rb.status NOT IN ('cancelled', 'no_show')
              AND rb.deleted_at IS NULL
              AND v_slot_start::TIME < rb.end_time
              AND v_slot_end_time::TIME > rb.start_time
          ) THEN
            CONTINUE;
          END IF;
        END IF;

        IF v_existing_count < v_max_participants THEN
          start_time := v_slot_start::TIME;
          end_time := v_slot_end_time::TIME;
          slot_type := 'auto';
          capacity_remaining := GREATEST(0, v_max_participants - v_existing_count);
          RETURN NEXT;
        END IF;
      END IF;
    END LOOP;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_full_slot_grid(p_tenant_id uuid, p_employee_id uuid, p_date date, p_service_duration integer, p_service_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(start_time time without time zone, end_time time without time zone, slot_type character varying, status character varying, capacity_remaining integer, waitlist_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_dow INT;
  v_tenant_tz TEXT;
  v_local_now TIMESTAMP;
  v_min_ts TIMESTAMPTZ;
  v_max_date DATE;
  v_advance_days INT;
  v_min_advance INT;
  v_has_employee_shift BOOLEAN;
  v_shift RECORD;
  v_shift_start TIME;
  v_shift_end TIME;
  v_slot_start TIMESTAMPTZ;
  v_slot_end_time TIMESTAMPTZ;
  v_slot_status VARCHAR(10);
  v_source_found BOOLEAN := FALSE;
  v_mode VARCHAR(10);
  v_interval INT;
  v_max_participants INT;
  v_existing_count INT;
  v_resource_id UUID;
  v_fsd RECORD;
  v_wl_count INT;
BEGIN
  v_dow := EXTRACT(DOW FROM p_date)::INT;

  SELECT t.timezone INTO v_tenant_tz
  FROM tenants t WHERE t.id = p_tenant_id;
  v_local_now := now() AT TIME ZONE COALESCE(v_tenant_tz, 'UTC');

  -- Advance policy: per employee (self-managed). Fallback 7 days / 15 min.
  v_advance_days := 7;
  v_min_advance := 15;
  SELECT e.advance_booking_days, e.min_advance_minutes
    INTO v_advance_days, v_min_advance
  FROM employees e
  WHERE e.tenant_id = p_tenant_id
    AND e.id = p_employee_id;
  v_advance_days := COALESCE(v_advance_days, 7);
  v_min_advance := COALESCE(v_min_advance, 15);

  v_max_date := CURRENT_DATE + (v_advance_days || ' days')::INTERVAL;

  v_min_ts := v_local_now + (v_min_advance || ' minutes')::INTERVAL;

  IF p_service_id IS NOT NULL THEN
    SELECT COALESCE(s.max_participants, 1) INTO v_max_participants
    FROM services s WHERE s.id = p_service_id;

    SELECT sr.resource_id INTO v_resource_id
    FROM service_resources sr
    WHERE sr.tenant_id = p_tenant_id
      AND sr.service_id = p_service_id
    LIMIT 1;
  END IF;
  IF v_max_participants IS NULL THEN v_max_participants := 1; END IF;

  IF EXISTS (
    SELECT 1 FROM holiday_exceptions he
    WHERE he.tenant_id = p_tenant_id
      AND he.date = p_date
      AND he.is_closed = true
      AND (he.employee_id IS NULL OR he.employee_id = p_employee_id)
  ) THEN
    RETURN;
  END IF;

  -- PRIORITY 1: booking_windows
  IF p_service_id IS NOT NULL THEN
    SELECT bw.slot_mode, bw.slot_interval_minutes, bw.start_time, bw.end_time
    INTO v_mode, v_interval, v_shift_start, v_shift_end
    FROM booking_windows bw
    WHERE bw.tenant_id = p_tenant_id
      AND bw.employee_id = p_employee_id
      AND bw.service_id = p_service_id
      AND p_date BETWEEN bw.start_date AND bw.end_date
      AND bw.is_active = true
    LIMIT 1;
    IF FOUND THEN v_source_found := TRUE; END IF;
  END IF;

  -- PRIORITY 2: fixed_slot_definitions
  IF NOT v_source_found AND EXISTS (
    SELECT 1 FROM fixed_slot_definitions fsd
    WHERE fsd.tenant_id = p_tenant_id
      AND fsd.employee_id = p_employee_id
      AND fsd.day_of_week = v_dow
      AND fsd.is_active = true
  ) THEN
    FOR v_fsd IN
      SELECT fsd.start_time, fsd.end_time
      FROM fixed_slot_definitions fsd
      WHERE fsd.tenant_id = p_tenant_id
        AND fsd.employee_id = p_employee_id
        AND fsd.day_of_week = v_dow
        AND fsd.is_active = true
    LOOP
      FOR v_slot_start IN
        SELECT gs FROM generate_series(
          (p_date || ' ' || v_fsd.start_time::TEXT)::TIMESTAMP,
          (p_date || ' ' || v_fsd.end_time::TEXT)::TIMESTAMP
            - (p_service_duration || ' minutes')::INTERVAL,
          (p_service_duration || ' minutes')::INTERVAL
        ) gs
      LOOP
        v_slot_end_time := v_slot_start + (p_service_duration || ' minutes')::INTERVAL;

        IF v_slot_start < v_min_ts THEN
          v_slot_status := 'past';
        ELSE
          SELECT COALESCE(SUM(eb.participant_count), 0) INTO v_existing_count
          FROM bookings eb
          WHERE eb.tenant_id = p_tenant_id
            AND eb.employee_id = p_employee_id
            AND eb.date = p_date
            AND eb.status NOT IN ('cancelled', 'no_show')
            AND eb.deleted_at IS NULL
            AND v_slot_start::TIME < eb.end_time
            AND v_slot_end_time::TIME > eb.start_time;

          IF v_resource_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM bookings rb
            WHERE rb.tenant_id = p_tenant_id
              AND rb.resource_id = v_resource_id
              AND rb.date = p_date
              AND rb.status NOT IN ('cancelled', 'no_show')
              AND rb.deleted_at IS NULL
              AND v_slot_start::TIME < rb.end_time
              AND v_slot_end_time::TIME > rb.start_time
          ) THEN
            v_slot_status := 'occupied';
          ELSIF EXISTS (
            SELECT 1 FROM blocked_slots bs
            WHERE bs.tenant_id = p_tenant_id
              AND bs.employee_id = p_employee_id
              AND bs.date = p_date
              AND v_slot_start::TIME < bs.end_time
              AND v_slot_end_time::TIME > bs.start_time
          ) THEN
            v_slot_status := 'occupied';
            capacity_remaining := 0;
          ELSIF v_existing_count < v_max_participants THEN
            v_slot_status := 'available';
            capacity_remaining := GREATEST(0, v_max_participants - v_existing_count);
          ELSE
            v_slot_status := 'occupied';
            capacity_remaining := 0;
          END IF;
        END IF;

        start_time := v_slot_start::TIME;
        end_time := v_slot_end_time::TIME;
        slot_type := 'predefined';
        status := v_slot_status;
        IF v_slot_status = 'occupied' AND NOT EXISTS (
          SELECT 1 FROM blocked_slots bs
          WHERE bs.tenant_id = p_tenant_id
            AND bs.employee_id = p_employee_id
            AND bs.date = p_date
            AND v_slot_start::TIME < bs.end_time
            AND v_slot_end_time::TIME > bs.start_time
        ) THEN
          SELECT COUNT(*)::INT INTO v_wl_count
          FROM waitlist w
          WHERE w.tenant_id = p_tenant_id
            AND w.service_id = p_service_id
            AND (w.employee_id = p_employee_id OR w.employee_id IS NULL)
            AND w.preferred_date = p_date
            AND (
              w.preferred_times ? (v_slot_start::TIME)::text
              OR w.preferred_time_start = v_slot_start::TIME
            )
            AND w.status = 'waiting';
          waitlist_count := v_wl_count;
        ELSE
          waitlist_count := 0;
        END IF;
        capacity_remaining := COALESCE(capacity_remaining, 0);
        RETURN NEXT;
        v_slot_status := NULL;
        capacity_remaining := 0;
      END LOOP;
    END LOOP;
    RETURN;
  END IF;

  -- PRIORITY 3: schedules (recurring day-of-week).
  -- Every active shift of the day is gridded; step = service duration.
  IF NOT v_source_found THEN
    SELECT EXISTS (
      SELECT 1 FROM schedules s
      WHERE s.tenant_id = p_tenant_id
        AND s.employee_id = p_employee_id
        AND s.day_of_week = v_dow
        AND s.is_active = true
    ) INTO v_has_employee_shift;

    IF NOT v_has_employee_shift AND NOT EXISTS (
      SELECT 1 FROM schedules s
      WHERE s.tenant_id = p_tenant_id
        AND s.employee_id IS NULL
        AND s.day_of_week = v_dow
        AND s.is_active = true
    ) THEN
      RETURN;
    END IF;

    FOR v_shift IN
      SELECT s.start_time, s.end_time
      FROM schedules s
      WHERE s.tenant_id = p_tenant_id
        AND s.day_of_week = v_dow
        AND s.is_active = true
        AND (
          CASE WHEN v_has_employee_shift
            THEN s.employee_id = p_employee_id
            ELSE s.employee_id IS NULL
          END
        )
      ORDER BY s.start_time
    LOOP
      v_shift_start := v_shift.start_time;
      v_shift_end := v_shift.end_time;

      IF v_shift_end <= v_shift_start THEN
        CONTINUE;
      END IF;

      FOR v_slot_start IN
        SELECT gs FROM generate_series(
          (p_date || ' ' || v_shift_start::TEXT)::TIMESTAMP,
          (p_date || ' ' || v_shift_end::TEXT)::TIMESTAMP
            - (p_service_duration || ' minutes')::INTERVAL,
          (p_service_duration || ' minutes')::INTERVAL
        ) gs
      LOOP
        v_slot_end_time := v_slot_start + (p_service_duration || ' minutes')::INTERVAL;

        IF v_slot_start < v_min_ts THEN
          v_slot_status := 'past';
        ELSE
          SELECT COALESCE(SUM(eb.participant_count), 0) INTO v_existing_count
          FROM bookings eb
          WHERE eb.tenant_id = p_tenant_id
            AND eb.employee_id = p_employee_id
            AND eb.date = p_date
            AND eb.status NOT IN ('cancelled', 'no_show')
            AND eb.deleted_at IS NULL
            AND v_slot_start::TIME < eb.end_time
            AND v_slot_end_time::TIME > eb.start_time;

          IF v_resource_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM bookings rb
            WHERE rb.tenant_id = p_tenant_id
              AND rb.resource_id = v_resource_id
              AND rb.date = p_date
              AND rb.status NOT IN ('cancelled', 'no_show')
              AND rb.deleted_at IS NULL
              AND v_slot_start::TIME < rb.end_time
              AND v_slot_end_time::TIME > rb.start_time
          ) THEN
            v_slot_status := 'occupied';
          ELSIF EXISTS (
            SELECT 1 FROM blocked_slots bs
            WHERE bs.tenant_id = p_tenant_id
              AND bs.employee_id = p_employee_id
              AND bs.date = p_date
              AND v_slot_start::TIME < bs.end_time
              AND v_slot_end_time::TIME > bs.start_time
          ) THEN
            v_slot_status := 'occupied';
            capacity_remaining := 0;
          ELSIF v_existing_count < v_max_participants THEN
            v_slot_status := 'available';
            capacity_remaining := GREATEST(0, v_max_participants - v_existing_count);
          ELSE
            v_slot_status := 'occupied';
            capacity_remaining := 0;
          END IF;
        END IF;

        start_time := v_slot_start::TIME;
        end_time := v_slot_end_time::TIME;
        slot_type := 'auto';
        status := v_slot_status;
        IF v_slot_status = 'occupied' AND NOT EXISTS (
          SELECT 1 FROM blocked_slots bs
          WHERE bs.tenant_id = p_tenant_id
            AND bs.employee_id = p_employee_id
            AND bs.date = p_date
            AND v_slot_start::TIME < bs.end_time
            AND v_slot_end_time::TIME > bs.start_time
        ) THEN
          SELECT COUNT(*)::INT INTO v_wl_count
          FROM waitlist w
          WHERE w.tenant_id = p_tenant_id
            AND w.service_id = p_service_id
            AND (w.employee_id = p_employee_id OR w.employee_id IS NULL)
            AND w.preferred_date = p_date
            AND (
              w.preferred_times ? (v_slot_start::TIME)::text
              OR w.preferred_time_start = v_slot_start::TIME
            )
            AND w.status = 'waiting';
          waitlist_count := v_wl_count;
        ELSE
          waitlist_count := 0;
        END IF;
        capacity_remaining := COALESCE(capacity_remaining, 0);
        RETURN NEXT;
        v_slot_status := NULL;
        capacity_remaining := 0;
      END LOOP;
    END LOOP;
    RETURN;
  END IF;

  -- booking_windows source: fixed/flexible semantics (unchanged)
  IF v_shift_end <= v_shift_start THEN
    RETURN;
  END IF;

  IF v_mode = 'flexible' THEN
    -- FLEXIBLE MODE: continuous windows between bookings/blocks
    DECLARE
      v_booked_start TIME;
      v_booked_end TIME;
      v_last_end TIME;
      v_slot_end TIMESTAMPTZ;
      v_local_slot_start TIMESTAMPTZ;
    BEGIN
      v_last_end := v_shift_start;

      FOR v_booked_start, v_booked_end IN
        SELECT eb.start_time, eb.end_time
        FROM bookings eb
        WHERE eb.tenant_id = p_tenant_id
          AND eb.employee_id = p_employee_id
          AND eb.date = p_date
          AND eb.status NOT IN ('cancelled', 'no_show')
          AND eb.deleted_at IS NULL
        UNION ALL
        SELECT bs.start_time, bs.end_time
        FROM blocked_slots bs
        WHERE bs.tenant_id = p_tenant_id
          AND bs.employee_id = p_employee_id
          AND bs.date = p_date
        ORDER BY 1
      LOOP
        IF v_last_end < v_booked_start THEN
          v_local_slot_start := (p_date || ' ' || v_last_end::TEXT)::TIMESTAMP;
          v_slot_end := (p_date || ' ' || v_booked_start::TEXT)::TIMESTAMP;
          IF (v_slot_end - v_local_slot_start) >= (p_service_duration || ' minutes')::INTERVAL
            AND v_local_slot_start >= v_min_ts
          THEN
            IF v_resource_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM bookings rb
              WHERE rb.tenant_id = p_tenant_id
                AND rb.resource_id = v_resource_id
                AND rb.date = p_date
                AND rb.status NOT IN ('cancelled', 'no_show')
                AND rb.deleted_at IS NULL
                AND v_last_end < rb.end_time
                AND v_booked_start > rb.start_time
            ) THEN
              start_time := v_last_end;
              end_time := v_booked_start;
              slot_type := 'window';
              status := 'available';
              capacity_remaining := v_max_participants;
              waitlist_count := 0;
              RETURN NEXT;
            END IF;
          END IF;
        END IF;
        v_last_end := GREATEST(v_last_end, v_booked_end);
      END LOOP;

      IF v_last_end < v_shift_end THEN
        v_local_slot_start := (p_date || ' ' || v_last_end::TEXT)::TIMESTAMP;
        v_slot_end := (p_date || ' ' || v_shift_end::TEXT)::TIMESTAMP;
        IF (v_slot_end - v_local_slot_start) >= (p_service_duration || ' minutes')::INTERVAL
          AND v_local_slot_start >= v_min_ts
        THEN
          IF v_resource_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM bookings rb
            WHERE rb.tenant_id = p_tenant_id
              AND rb.resource_id = v_resource_id
              AND rb.date = p_date
              AND rb.status NOT IN ('cancelled', 'no_show')
              AND rb.deleted_at IS NULL
              AND v_last_end < rb.end_time
              AND v_shift_end > rb.start_time
          ) THEN
            start_time := v_last_end;
            end_time := v_shift_end;
            slot_type := 'window';
            status := 'available';
            capacity_remaining := v_max_participants;
            waitlist_count := 0;
            RETURN NEXT;
          END IF;
        END IF;
      END IF;
    END;

  ELSE
    FOR v_slot_start IN
      SELECT gs FROM generate_series(
        (p_date || ' ' || v_shift_start::TEXT)::TIMESTAMP,
        (p_date || ' ' || v_shift_end::TEXT)::TIMESTAMP
          - (p_service_duration || ' minutes')::INTERVAL,
        (p_service_duration || ' minutes')::INTERVAL
      ) gs
    LOOP
      v_slot_end_time := v_slot_start + (p_service_duration || ' minutes')::INTERVAL;

      IF v_slot_start < v_min_ts THEN
        v_slot_status := 'past';
      ELSE
        SELECT COALESCE(SUM(eb.participant_count), 0) INTO v_existing_count
        FROM bookings eb
        WHERE eb.tenant_id = p_tenant_id
          AND eb.employee_id = p_employee_id
          AND eb.date = p_date
          AND eb.status NOT IN ('cancelled', 'no_show')
          AND eb.deleted_at IS NULL
          AND v_slot_start::TIME < eb.end_time
          AND v_slot_end_time::TIME > eb.start_time;

        IF v_resource_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM bookings rb
          WHERE rb.tenant_id = p_tenant_id
            AND rb.resource_id = v_resource_id
            AND rb.date = p_date
            AND rb.status NOT IN ('cancelled', 'no_show')
            AND rb.deleted_at IS NULL
            AND v_slot_start::TIME < rb.end_time
            AND v_slot_end_time::TIME > rb.start_time
        ) THEN
          v_slot_status := 'occupied';
        ELSIF EXISTS (
          SELECT 1 FROM blocked_slots bs
          WHERE bs.tenant_id = p_tenant_id
            AND bs.employee_id = p_employee_id
            AND bs.date = p_date
            AND v_slot_start::TIME < bs.end_time
            AND v_slot_end_time::TIME > bs.start_time
        ) THEN
          v_slot_status := 'occupied';
          capacity_remaining := 0;
        ELSIF v_existing_count < v_max_participants THEN
          v_slot_status := 'available';
          capacity_remaining := GREATEST(0, v_max_participants - v_existing_count);
        ELSE
          v_slot_status := 'occupied';
          capacity_remaining := 0;
        END IF;
      END IF;

      start_time := v_slot_start::TIME;
      end_time := v_slot_end_time::TIME;
      slot_type := 'auto';
      status := v_slot_status;
      IF v_slot_status = 'occupied' AND NOT EXISTS (
        SELECT 1 FROM blocked_slots bs
        WHERE bs.tenant_id = p_tenant_id
          AND bs.employee_id = p_employee_id
          AND bs.date = p_date
          AND v_slot_start::TIME < bs.end_time
          AND v_slot_end_time::TIME > bs.start_time
      ) THEN
        SELECT COUNT(*)::INT INTO v_wl_count
        FROM waitlist w
        WHERE w.tenant_id = p_tenant_id
          AND w.service_id = p_service_id
          AND (w.employee_id = p_employee_id OR w.employee_id IS NULL)
          AND w.preferred_date = p_date
          AND (
            w.preferred_times ? (v_slot_start::TIME)::text
            OR w.preferred_time_start = v_slot_start::TIME
          )
          AND w.status = 'waiting';
        waitlist_count := v_wl_count;
      ELSE
        waitlist_count := 0;
      END IF;
      capacity_remaining := COALESCE(capacity_remaining, 0);
      RETURN NEXT;
      v_slot_status := NULL;
      capacity_remaining := 0;
    END LOOP;
  END IF;
END;
$function$;

-- 7. Opciones al descartar una cita ----------------------------
CREATE OR REPLACE FUNCTION public.get_no_show_options(p_booking_id UUID)
RETURNS TABLE (
  can_offer BOOLEAN,
  can_keep_available BOOLEAN,
  candidates_count INT,
  first_waitlist_id UUID,
  first_customer_name TEXT,
  first_customer_phone TEXT,
  offer_start TIME,
  offer_end TIME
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
  v_duration INT;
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
    v_service.duration_minutes,
    EXTRACT(EPOCH FROM (v_booking.end_time - v_booking.start_time))::INT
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
  can_offer := COALESCE(v_window.can_offer, false) AND candidates_count > 0;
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
  RETURN NEXT;
END;
$function$;

-- 8. Asignación directa de una persona de la cola --------------
CREATE OR REPLACE FUNCTION public.assign_waitlist_entry(
  p_booking_id UUID,
  p_waitlist_id UUID,
  p_user_id UUID,
  p_user_name TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

-- 9. Resolver el no-show (ofrecer / asignar / disponible / cerrar)
CREATE OR REPLACE FUNCTION public.resolve_no_show(
  p_booking_id UUID,
  p_action TEXT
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

-- 10. Desmarcar / reabrir una cita -----------------------------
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

  IF v_booking.status NOT IN ('no_show', 'completed') THEN
    RAISE EXCEPTION 'La cita no está marcada como asistida ni descartada';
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

-- 11. Rotar una oferta al siguiente en cola --------------------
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

  DELETE FROM waitlist WHERE id = p_waitlist_id;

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

-- 12. Link público de la oferta --------------------------------
CREATE OR REPLACE FUNCTION public.get_waitlist_offer_by_token(p_token TEXT)
RETURNS TABLE (
  waitlist_id UUID,
  status VARCHAR,
  customer_name VARCHAR,
  customer_phone VARCHAR,
  customer_email VARCHAR,
  offered_slot_date DATE,
  offered_slot_time TIME,
  offered_slot_end TIME,
  offer_expires_at TIMESTAMPTZ,
  service_name VARCHAR,
  service_duration INT,
  service_price NUMERIC,
  service_currency VARCHAR,
  employee_name TEXT,
  tenant_name VARCHAR,
  tenant_slug VARCHAR,
  tenant_timezone VARCHAR
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT
    w.id,
    w.status,
    w.customer_name,
    w.customer_phone,
    w.customer_email,
    w.offered_slot_date,
    w.offered_slot_time,
    w.offered_slot_end,
    w.offer_expires_at,
    s.name,
    s.duration_minutes,
    s.price,
    s.currency,
    NULLIF(TRIM(COALESCE(e.first_name, '') || ' ' || COALESCE(e.last_name, '')), ''),
    t.name,
    t.slug,
    t.timezone
  FROM public.waitlist w
  JOIN public.services s ON s.id = w.service_id
  LEFT JOIN LATERAL (
    SELECT bs.employee_id
    FROM public.blocked_slots bs
    WHERE bs.waitlist_id = w.id
      AND bs.source = 'waitlist_offer'
    ORDER BY bs.created_at DESC
    LIMIT 1
  ) offer_block ON true
  LEFT JOIN public.employees e ON e.id = COALESCE(w.employee_id, offer_block.employee_id)
  JOIN public.tenants t ON t.id = w.tenant_id
  WHERE w.offer_token IS NOT NULL
    AND w.offer_token = NULLIF(btrim(p_token), '')
  LIMIT 1;
$function$;

-- 13. Aceptar la oferta (link del cliente) ---------------------
DROP FUNCTION IF EXISTS public.accept_waitlist_offer(CHARACTER VARYING);

CREATE OR REPLACE FUNCTION public.accept_waitlist_offer(
  p_token CHARACTER VARYING,
  p_customer_name TEXT DEFAULT NULL,
  p_customer_phone TEXT DEFAULT NULL,
  p_customer_email TEXT DEFAULT NULL
)
RETURNS TABLE (booking_id UUID, error TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_entry RECORD;
  v_service RECORD;
  v_block RECORD;
  v_booking_id UUID;
  v_start TIME;
  v_end TIME;
  v_status TEXT;
BEGIN
  SELECT w.* INTO v_entry
  FROM waitlist w
  WHERE w.offer_token = p_token
    AND w.status = 'notified'
    AND w.offer_expires_at > now();

  IF NOT FOUND THEN
    booking_id := NULL;
    error := 'Oferta no encontrada, expirada o ya canjeada';
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT s.duration_minutes, s.requires_approval
    INTO v_service
  FROM services s
  WHERE s.id = v_entry.service_id;

  SELECT bs.* INTO v_block
  FROM blocked_slots bs
  WHERE bs.waitlist_id = v_entry.id
    AND bs.source = 'waitlist_offer'
  ORDER BY bs.created_at DESC
  LIMIT 1;

  IF COALESCE(v_entry.employee_id, v_block.employee_id) IS NULL THEN
    booking_id := NULL;
    error := 'No se pudo determinar el especialista del turno';
    RETURN NEXT;
    RETURN;
  END IF;

  v_start := v_entry.offered_slot_time;
  v_end := COALESCE(
    v_entry.offered_slot_end,
    (v_start + (COALESCE(v_service.duration_minutes, 30) || ' minutes')::INTERVAL)::time
  );

  BEGIN
    DELETE FROM blocked_slots WHERE id = v_block.id;

    UPDATE waitlist
    SET customer_name = COALESCE(NULLIF(btrim(p_customer_name), ''), customer_name),
        customer_phone = COALESCE(NULLIF(btrim(p_customer_phone), ''), customer_phone),
        customer_email = COALESCE(NULLIF(btrim(p_customer_email), ''), customer_email),
        status = 'converted',
        updated_at = now()
    WHERE id = v_entry.id;

    v_status := CASE
      WHEN COALESCE(v_service.requires_approval, false) THEN 'pending_approval'
      ELSE 'confirmed'
    END;

    INSERT INTO bookings (
      tenant_id, service_id, employee_id, date, start_time, end_time,
      customer_name, customer_email, customer_phone, source, status, participant_count
    ) VALUES (
      v_entry.tenant_id,
      v_entry.service_id,
      COALESCE(v_entry.employee_id, v_block.employee_id),
      v_entry.offered_slot_date,
      v_start,
      v_end,
      COALESCE(NULLIF(btrim(p_customer_name), ''), v_entry.customer_name),
      COALESCE(NULLIF(btrim(p_customer_email), ''), v_entry.customer_email),
      COALESCE(NULLIF(btrim(p_customer_phone), ''), v_entry.customer_phone),
      'online',
      v_status,
      1
    )
    RETURNING id INTO v_booking_id;
  EXCEPTION WHEN OTHERS THEN
    booking_id := NULL;
    error := SQLERRM;
    RETURN NEXT;
    RETURN;
  END;

  booking_id := v_booking_id;
  error := NULL;
  RETURN NEXT;
END;
$function$;

-- 14. Rechazar la oferta y rotar -------------------------------
DROP FUNCTION IF EXISTS public.decline_waitlist_offer(CHARACTER VARYING);

CREATE OR REPLACE FUNCTION public.decline_waitlist_offer(p_token CHARACTER VARYING)
RETURNS TABLE (
  success BOOLEAN,
  error TEXT,
  rotated BOOLEAN,
  next_customer_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_entry_id UUID;
  v_rotation RECORD;
BEGIN
  SELECT w.id INTO v_entry_id
  FROM waitlist w
  WHERE w.offer_token = p_token
    AND w.status = 'notified'
    AND w.offer_expires_at > now();

  IF NOT FOUND THEN
    success := false;
    error := 'Oferta no encontrada o ya procesada';
    rotated := false;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT * INTO v_rotation FROM rotate_waitlist_offer(v_entry_id);

  success := true;
  error := NULL;
  rotated := COALESCE(v_rotation.rotated, false);
  next_customer_name := v_rotation.next_customer_name;
  RETURN NEXT;
END;
$function$;

-- 15. Cancelar una oferta desde la ficha -----------------------
CREATE OR REPLACE FUNCTION public.cancel_waitlist_offer(p_waitlist_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_entry RECORD;
  v_block RECORD;
  v_user RECORD;
BEGIN
  SELECT w.* INTO v_entry
  FROM waitlist w
  WHERE w.id = p_waitlist_id AND w.status = 'notified';
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT bs.* INTO v_block
  FROM blocked_slots bs
  WHERE bs.waitlist_id = p_waitlist_id
    AND bs.source = 'waitlist_offer'
  ORDER BY bs.created_at DESC
  LIMIT 1;

  IF v_block.booking_id IS NOT NULL THEN
    PERFORM 1 FROM public.require_booking_staff(v_block.booking_id);
  ELSE
    SELECT u.id, u.tenant_id, u.role, u.first_name, u.last_name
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
  END IF;

  UPDATE waitlist
  SET status = 'waiting',
      notified_at = NULL,
      offered_slot_date = NULL,
      offered_slot_time = NULL,
      offered_slot_end = NULL,
      offer_expires_at = NULL,
      offer_token = NULL,
      offer_created_by = NULL,
      updated_at = now()
  WHERE id = p_waitlist_id;

  DELETE FROM blocked_slots WHERE id = v_block.id;

  PERFORM notify_waitlist_staff(
    v_entry.tenant_id,
    v_block.employee_id,
    'waitlist_cancelled',
    'Oferta de lista de espera cancelada',
    format('Se canceló la oferta a %s; el turno quedó disponible', v_entry.customer_name),
    jsonb_build_object('waitlist_id', v_entry.id)
  );
END;
$function$;

-- 16. Asignación manual desde la ficha -------------------------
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

  IF v_booking.status <> 'no_show' THEN
    RAISE EXCEPTION 'Solo se puede asignar el turno de una cita descartada';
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

-- 17. Expiración automática (cron) -----------------------------
CREATE OR REPLACE FUNCTION public.expire_waitlist_offers()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_entry RECORD;
BEGIN
  FOR v_entry IN
    SELECT w.id
    FROM waitlist w
    WHERE w.status = 'notified'
      AND w.offer_expires_at IS NOT NULL
      AND w.offer_expires_at <= now()
  LOOP
    PERFORM rotate_waitlist_offer(v_entry.id);
  END LOOP;
END;
$function$;

-- 18. Permisos -------------------------------------------------
REVOKE ALL ON FUNCTION public.require_booking_staff(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_waitlist_staff(UUID, UUID, VARCHAR, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.waitlist_offer_window(UUID, DATE, TIME, TIME, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.waitlist_can_keep_available(UUID, DATE, TIME) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.waitlist_first_candidate(UUID, UUID, UUID, DATE, TIME) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.waitlist_candidates_count(UUID, UUID, UUID, DATE, TIME) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_waitlist_entry(UUID, UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rotate_waitlist_offer(UUID) FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.get_no_show_options(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_no_show_options(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.resolve_no_show(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_no_show(UUID, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.reopen_booking(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reopen_booking(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.assign_waitlist_to_booking(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_waitlist_to_booking(UUID, UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.cancel_waitlist_offer(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_waitlist_offer(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_waitlist_offer_by_token(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_waitlist_offer_by_token(TEXT) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.accept_waitlist_offer(CHARACTER VARYING, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_waitlist_offer(CHARACTER VARYING, TEXT, TEXT, TEXT) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.decline_waitlist_offer(CHARACTER VARYING) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.decline_waitlist_offer(CHARACTER VARYING) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.promote_from_waitlist(UUID, UUID, UUID, DATE, TIME, TIME) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.promote_from_waitlist(UUID, UUID, UUID, DATE, TIME, TIME) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.mark_waitlist_converted(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_waitlist_converted(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.expire_waitlist_offers() FROM PUBLIC, anon, authenticated;

-- Cerrar el INSERT anónimo directo en waitlist: el alta pública
-- entra por join_public_waitlist (SECURITY DEFINER).
DROP POLICY IF EXISTS waitlist_public_insert ON public.waitlist;

-- 19. Cron: expirar y rotar ofertas cada minuto ----------------
DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expire-waitlist-offers') THEN
    PERFORM cron.unschedule('expire-waitlist-offers');
  END IF;
  PERFORM cron.schedule(
    'expire-waitlist-offers',
    '* * * * *',
    'SELECT public.expire_waitlist_offers()'
  );
END;
$do$;
