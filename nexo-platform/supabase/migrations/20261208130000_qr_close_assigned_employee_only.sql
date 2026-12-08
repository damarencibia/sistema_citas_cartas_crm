-- =============================================================
-- Migration 20261208130000: cierre por QR solo del especialista asignado
-- =============================================================
-- Problema: complete_booking_by_qr permitía a cualquier usuario con rol
-- 'admin' u 'owner' del negocio cerrar la cita de OTRO empleado escaneando
-- su QR. El QR es del cliente y pertenece a una cita asignada a un
-- especialista concreto: solo ese especialista debe poder cerrarla.
--
-- Cambios:
-- 1. complete_booking_by_qr: el permiso pasa a ser "empleado asignado"
--    (employees.user_id = users.id), sin excepción por rol admin/owner.
--    super_admin sigue exento (soporte de plataforma).
-- 2. preview_booking_by_qr: RPC nueva de solo lectura para que la app
--    muestre el resumen y valide antes de cerrar (sin mutar nada).
-- 3. RLS de bookings: un empleado solo puede actualizar/eliminar sus
--    propias reservas; owner/admin siguen pudiendo con las del negocio.
--    Se retira el INSERT anónimo directo (la reserva pública ya entra por
--    create_public_booking, SECURITY DEFINER).
-- =============================================================

-- -------------------------------------------------------------
-- 1. complete_booking_by_qr — solo el empleado asignado
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_booking_by_qr(p_qr_token TEXT)
RETURNS TABLE (
  booking_id UUID,
  status TEXT,
  already_completed BOOLEAN,
  customer_name TEXT,
  service_name TEXT,
  employee_name TEXT,
  date DATE,
  start_time TIME,
  end_time TIME
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_user RECORD;
  v_booking RECORD;
  v_tenant_tz TEXT;
  v_today DATE;
  v_old_status TEXT;
  v_employee_name TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para cerrar citas';
  END IF;

  IF NULLIF(btrim(p_qr_token), '') IS NULL THEN
    RAISE EXCEPTION 'Código QR no válido';
  END IF;

  -- Usuario de la app vinculado a la sesión de Supabase.
  SELECT u.id, u.tenant_id, u.role, u.first_name, u.last_name
    INTO v_user
  FROM users u
  WHERE u.supabase_user_id = auth.uid()
    AND u.deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario no encontrado';
  END IF;

  SELECT b.*
    INTO v_booking
  FROM bookings b
  WHERE b.qr_token = btrim(p_qr_token)
    AND b.deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Código QR no válido';
  END IF;

  SELECT NULLIF(TRIM(COALESCE(e.first_name, '') || ' ' || COALESCE(e.last_name, '')), '')
    INTO v_employee_name
  FROM employees e
  WHERE e.id = v_booking.employee_id;

  -- Permisos: mismo negocio siempre; SOLO el especialista asignado a la
  -- cita puede cerrarla por QR. Ni admin ni owner pueden cerrar por otro
  -- (el cierre administrativo se hace desde la Agenda, no por QR).
  IF v_user.role <> 'super_admin' THEN
    IF v_user.tenant_id IS DISTINCT FROM v_booking.tenant_id THEN
      RAISE EXCEPTION 'Este QR no pertenece a tu negocio';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = v_booking.employee_id
        AND e.user_id = v_user.id
        AND e.deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Esta cita está asignada a %. Solo ese especialista puede cerrarla.',
        COALESCE(v_employee_name, 'otro especialista');
    END IF;
  END IF;

  -- Datos del resumen que devuelve la RPC.
  SELECT COALESCE(b.customer_name, c.first_name || ' ' || c.last_name, 'Cliente'),
         COALESCE(s.name, 'Servicio'),
         COALESCE(v_employee_name, '')
    INTO customer_name, service_name, employee_name
  FROM bookings b
  LEFT JOIN customers c ON c.id = b.customer_id
  LEFT JOIN services s ON s.id = b.service_id
  WHERE b.id = v_booking.id;

  booking_id := v_booking.id;
  date := v_booking.date;
  start_time := v_booking.start_time;
  end_time := v_booking.end_time;
  v_old_status := v_booking.status;

  -- Re-escaneo idempotente: la cita ya fue cerrada.
  IF v_booking.status = 'completed' THEN
    status := 'completed';
    already_completed := true;
    RETURN NEXT;
    RETURN;
  END IF;

  IF v_booking.status = 'cancelled' THEN
    RAISE EXCEPTION 'Esta cita fue cancelada';
  ELSIF v_booking.status = 'no_show' THEN
    RAISE EXCEPTION 'Esta cita está marcada como no asistió';
  ELSIF v_booking.status = 'pending_approval' THEN
    RAISE EXCEPTION 'Esta cita aún no fue confirmada por el negocio';
  ELSIF v_booking.status NOT IN ('confirmed', 'in_progress') THEN
    RAISE EXCEPTION 'Esta cita no puede cerrarse en su estado actual';
  END IF;

  -- Solo puede cerrarse el día de la cita (zona horaria del negocio).
  SELECT t.timezone INTO v_tenant_tz FROM tenants t WHERE t.id = v_booking.tenant_id;
  v_today := (now() AT TIME ZONE COALESCE(NULLIF(v_tenant_tz, ''), 'UTC'))::date;
  IF v_booking.date <> v_today THEN
    RAISE EXCEPTION 'Este QR corresponde a una cita del %. Solo puede cerrarse el día de la cita.',
      to_char(v_booking.date, 'DD/MM/YYYY');
  END IF;

  UPDATE bookings
  SET status = 'completed',
      completed_at = now(),
      completed_by = v_user.id,
      updated_at = now()
  WHERE id = v_booking.id;

  INSERT INTO booking_status_log (
    tenant_id, booking_id, old_status, new_status, changed_by, changed_by_name, reason
  ) VALUES (
    v_booking.tenant_id, v_booking.id, v_old_status, 'completed', 'employee',
    NULLIF(TRIM(COALESCE(v_user.first_name, '') || ' ' || COALESCE(v_user.last_name, '')), ''),
    'Cierre por QR'
  );

  status := 'completed';
  already_completed := false;
  RETURN NEXT;
  RETURN;
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_booking_by_qr(TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.complete_booking_by_qr(TEXT) FROM PUBLIC, anon;

COMMENT ON FUNCTION public.complete_booking_by_qr(TEXT) IS
  'Cierra la cita del QR. Solo el especialista asignado (o super_admin) puede cerrarla.';

-- -------------------------------------------------------------
-- 2. preview_booking_by_qr — validación sin mutar (para confirmar)
-- -------------------------------------------------------------
-- Devuelve el resumen de la cita y si el usuario actual puede cerrarla.
-- No revela datos de otros negocios: token de otro tenant => error genérico.
CREATE OR REPLACE FUNCTION public.preview_booking_by_qr(p_qr_token TEXT)
RETURNS TABLE (
  booking_id UUID,
  can_close BOOLEAN,
  block_reason TEXT,
  status TEXT,
  already_completed BOOLEAN,
  customer_name TEXT,
  service_name TEXT,
  employee_name TEXT,
  date DATE,
  start_time TIME,
  end_time TIME
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_user RECORD;
  v_booking RECORD;
  v_tenant_tz TEXT;
  v_today DATE;
  v_customer_name TEXT;
  v_service_name TEXT;
  v_employee_name TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para cerrar citas';
  END IF;

  IF NULLIF(btrim(p_qr_token), '') IS NULL THEN
    RAISE EXCEPTION 'Código QR no válido';
  END IF;

  SELECT u.id, u.tenant_id, u.role
    INTO v_user
  FROM users u
  WHERE u.supabase_user_id = auth.uid()
    AND u.deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario no encontrado';
  END IF;

  SELECT b.*
    INTO v_booking
  FROM bookings b
  WHERE b.qr_token = btrim(p_qr_token)
    AND b.deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Código QR no válido';
  END IF;

  -- Un QR de otro negocio no expone datos: mismo error que token inválido.
  IF v_user.role <> 'super_admin'
     AND v_user.tenant_id IS DISTINCT FROM v_booking.tenant_id THEN
    RAISE EXCEPTION 'Este QR no pertenece a tu negocio';
  END IF;

  SELECT COALESCE(b.customer_name, c.first_name || ' ' || c.last_name, 'Cliente'),
         COALESCE(s.name, 'Servicio'),
         NULLIF(TRIM(COALESCE(e.first_name, '') || ' ' || COALESCE(e.last_name, '')), ''),
         COALESCE(NULLIF(t.timezone, ''), 'UTC')
    INTO v_customer_name, v_service_name, v_employee_name, v_tenant_tz
  FROM bookings b
  LEFT JOIN customers c ON c.id = b.customer_id
  LEFT JOIN services s ON s.id = b.service_id
  LEFT JOIN employees e ON e.id = b.employee_id
  LEFT JOIN tenants t ON t.id = b.tenant_id
  WHERE b.id = v_booking.id;

  booking_id := v_booking.id;
  status := v_booking.status;
  customer_name := v_customer_name;
  service_name := v_service_name;
  employee_name := COALESCE(v_employee_name, '');
  date := v_booking.date;
  start_time := v_booking.start_time;
  end_time := v_booking.end_time;
  already_completed := (v_booking.status = 'completed');
  can_close := false;
  block_reason := NULL;

  IF v_booking.status = 'completed' THEN
    can_close := false;
    block_reason := 'Esta cita ya fue cerrada';
  ELSIF v_user.role <> 'super_admin' AND NOT EXISTS (
    SELECT 1 FROM employees e
    WHERE e.id = v_booking.employee_id
      AND e.user_id = v_user.id
      AND e.deleted_at IS NULL
  ) THEN
    block_reason := format(
      'Esta cita está asignada a %s. Solo ese especialista puede cerrarla.',
      COALESCE(v_employee_name, 'otro especialista')
    );
  ELSIF v_booking.status = 'cancelled' THEN
    block_reason := 'Esta cita fue cancelada';
  ELSIF v_booking.status = 'no_show' THEN
    block_reason := 'Esta cita está marcada como no asistió';
  ELSIF v_booking.status = 'pending_approval' THEN
    block_reason := 'Esta cita aún no fue confirmada por el negocio';
  ELSIF v_booking.status NOT IN ('confirmed', 'in_progress') THEN
    block_reason := 'Esta cita no puede cerrarse en su estado actual';
  ELSE
    v_today := (now() AT TIME ZONE v_tenant_tz)::date;
    IF v_booking.date <> v_today THEN
      block_reason := format(
        'Este QR corresponde a una cita del %s. Solo puede cerrarse el día de la cita.',
        to_char(v_booking.date, 'DD/MM/YYYY')
      );
    ELSE
      can_close := true;
    END IF;
  END IF;

  RETURN NEXT;
  RETURN;
END;
$$;

GRANT EXECUTE ON FUNCTION public.preview_booking_by_qr(TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.preview_booking_by_qr(TEXT) FROM PUBLIC, anon;

COMMENT ON FUNCTION public.preview_booking_by_qr(TEXT) IS
  'Resumen de la cita del QR y si el usuario actual puede cerrarla. No muta datos.';

-- -------------------------------------------------------------
-- 3. RLS de bookings: empleados solo sus propias reservas
-- -------------------------------------------------------------
-- Se retira la policy única FOR ALL y se reemplaza por una por comando.
-- El helper de "empleado propio" se resuelve con employees.user_id ->
-- users.supabase_user_id = auth.uid().
DROP POLICY IF EXISTS bookings_tenant_isolation ON bookings;

-- Lectura: staff del mismo negocio (comportamiento anterior).
CREATE POLICY bookings_select_staff ON bookings
  FOR SELECT TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND deleted_at IS NULL
  );

-- Alta manual desde la app (la reserva pública usa create_public_booking).
CREATE POLICY bookings_insert_staff ON bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
  );

-- Modificación: owner/admin cualquier cita del negocio; empleado solo las
-- suyas (employee_id vinculado a su usuario).
CREATE POLICY bookings_update_staff ON bookings
  FOR UPDATE TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND deleted_at IS NULL
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin', 'super_admin')
      OR employee_id IN (
        SELECT e.id
        FROM employees e
        JOIN users u ON u.id = e.user_id
        WHERE u.supabase_user_id = auth.uid()
          AND e.deleted_at IS NULL
      )
    )
  )
  WITH CHECK (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin', 'super_admin')
      OR employee_id IN (
        SELECT e.id
        FROM employees e
        JOIN users u ON u.id = e.user_id
        WHERE u.supabase_user_id = auth.uid()
          AND e.deleted_at IS NULL
      )
    )
  );

-- Borrado: misma regla que la edición.
CREATE POLICY bookings_delete_staff ON bookings
  FOR DELETE TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin', 'super_admin')
      OR employee_id IN (
        SELECT e.id
        FROM employees e
        JOIN users u ON u.id = e.user_id
        WHERE u.supabase_user_id = auth.uid()
          AND e.deleted_at IS NULL
      )
    )
  );

-- Se cierra el INSERT anónimo directo: las reservas públicas entran por
-- create_public_booking (SECURITY DEFINER) y la lista de espera por
-- join_public_waitlist. Un anon ya no puede fabricar filas en bookings.
DROP POLICY IF EXISTS bookings_public_insert ON bookings;
