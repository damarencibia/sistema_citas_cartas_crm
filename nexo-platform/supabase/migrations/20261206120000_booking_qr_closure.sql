-- =============================================================
-- Migration: Cierre de cita por QR
-- 1. bookings.qr_token: token opaco por cita (lo codifica el QR
--    que muestra el cliente; nunca incluye datos personales).
--    Se genera en servidor con trigger BEFORE INSERT.
-- 2. bookings.completed_at / completed_by: auditoría del cierre.
-- 3. complete_booking_by_qr(p_qr_token): RPC authenticated que
--    valida negocio/permisos/estado/fecha y cierra la cita,
--    registrando el movimiento en booking_status_log.
-- 4. get_customer_bookings_by_token ahora devuelve qr_token
--    para que "Mis reservas" pueda mostrar el QR de cada cita.
-- =============================================================

-- 1. Columnas nuevas --------------------------------------------------
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS qr_token VARCHAR(64),
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- Backfill: citas existentes reciben su token.
UPDATE bookings
SET qr_token = encode(extensions.gen_random_bytes(24), 'hex')
WHERE qr_token IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_qr_token
  ON bookings (qr_token)
  WHERE qr_token IS NOT NULL AND deleted_at IS NULL;

-- 2. Generación automática del token al crear la cita -----------------
CREATE OR REPLACE FUNCTION public.set_booking_qr_token()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.qr_token IS NULL OR btrim(NEW.qr_token) = '' THEN
    NEW.qr_token := encode(extensions.gen_random_bytes(24), 'hex');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bookings_set_qr_token ON bookings;
CREATE TRIGGER trg_bookings_set_qr_token
  BEFORE INSERT ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_booking_qr_token();

-- 3. get_customer_bookings_by_token: + qr_token -----------------------
-- La firma RETURNS TABLE cambia, por lo que hay que dropear antes.
DROP FUNCTION IF EXISTS public.get_customer_bookings_by_token(TEXT);

CREATE FUNCTION public.get_customer_bookings_by_token(p_token TEXT)
RETURNS TABLE (
  booking_id UUID,
  tenant_id UUID,
  date DATE,
  start_time TIME,
  end_time TIME,
  status TEXT,
  service_name TEXT,
  employee_name TEXT,
  cancelled_at TIMESTAMPTZ,
  qr_token TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id UUID;
  v_tenant_id UUID;
  v_email TEXT;
  v_phone TEXT;
BEGIN
  SELECT c.id, c.tenant_id, c.email, c.phone INTO v_customer_id, v_tenant_id, v_email, v_phone
  FROM customers c
  WHERE c.access_token = p_token
    AND c.deleted_at IS NULL
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE customers SET access_token_used_at = now() WHERE id = v_customer_id;

  RETURN QUERY
  SELECT b.id::UUID, b.tenant_id::UUID, b.date, b.start_time, b.end_time,
         b.status::TEXT,
         COALESCE(s.name::TEXT, ''),
         TRIM(COALESCE(e.first_name, '') || ' ' || COALESCE(e.last_name, ''))::TEXT,
         b.cancelled_at,
         b.qr_token::TEXT
  FROM bookings b
  LEFT JOIN services s ON s.id = b.service_id
  LEFT JOIN employees e ON e.id = b.employee_id
  WHERE b.tenant_id = v_tenant_id
    AND b.deleted_at IS NULL
    AND (b.customer_id = v_customer_id
         OR (b.customer_email IS NOT NULL AND lower(b.customer_email) = lower(v_email))
         OR (b.customer_phone IS NOT NULL AND normalize_phone(b.customer_phone) = normalize_phone(v_phone)))
  ORDER BY b.date DESC, b.start_time DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_customer_bookings_by_token(TEXT) TO anon, authenticated;

-- 4. complete_booking_by_qr -------------------------------------------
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

  -- Permisos: mismo negocio siempre; el empleado solo cierra sus
  -- citas asignadas; owner/admin (y super_admin) cualquiera del negocio.
  IF v_user.role <> 'super_admin' THEN
    IF v_user.tenant_id IS DISTINCT FROM v_booking.tenant_id THEN
      RAISE EXCEPTION 'Este QR no pertenece a tu negocio';
    END IF;

    IF v_user.role = 'employee' THEN
      IF NOT EXISTS (
        SELECT 1 FROM employees e
        WHERE e.id = v_booking.employee_id
          AND e.user_id = v_user.id
          AND e.deleted_at IS NULL
      ) THEN
        RAISE EXCEPTION 'Solo puedes cerrar citas asignadas a ti';
      END IF;
    ELSIF v_user.role NOT IN ('owner', 'admin') THEN
      RAISE EXCEPTION 'No tienes permiso para cerrar citas';
    END IF;
  END IF;

  -- Datos del resumen que devuelve la RPC.
  SELECT COALESCE(b.customer_name, c.first_name || ' ' || c.last_name, 'Cliente'),
         COALESCE(s.name, 'Servicio'),
         TRIM(COALESCE(e.first_name, '') || ' ' || COALESCE(e.last_name, ''))
    INTO customer_name, service_name, employee_name
  FROM bookings b
  LEFT JOIN customers c ON c.id = b.customer_id
  LEFT JOIN services s ON s.id = b.service_id
  LEFT JOIN employees e ON e.id = b.employee_id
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
