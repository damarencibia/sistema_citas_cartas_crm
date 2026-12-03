-- =============================================================
-- Migración: autogestión de datos del empleado
-- -------------------------------------------------------------
-- Regla:
--  * owner/admin pueden LEER los datos de todo el equipo.
--  * Cada empleado gestiona sus propios datos: perfil, horario,
--    excepciones y políticas de reserva.
--  * owner/admin conservan la gestión de cuenta (alta, activación,
--    rol, reseteo de contraseña y baja) y la asignación de categorías.
--  * Un admin no puede modificar el perfil ni las políticas de otro
--    empleado con cuenta, ni su horario/excepciones.
-- =============================================================

-- -------------------------------------------------------------
-- 1. Horarios: lectura para el tenant, escritura solo del propio
--    empleado (o del horario global para owner/admin).
-- -------------------------------------------------------------
DROP POLICY IF EXISTS schedules_tenant_isolation ON schedules;
DROP POLICY IF EXISTS schedules_select ON schedules;
DROP POLICY IF EXISTS schedules_write ON schedules;

CREATE POLICY schedules_select ON schedules
  FOR SELECT TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
  );

CREATE POLICY schedules_write ON schedules
  FOR ALL TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND (
      (
        employee_id IS NULL
        AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin')
      )
      OR employee_id IN (
        SELECT e.id
        FROM employees e
        JOIN users u ON u.id = e.user_id
        WHERE e.tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
          AND e.deleted_at IS NULL
          AND u.supabase_user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND (
      (
        employee_id IS NULL
        AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin')
      )
      OR employee_id IN (
        SELECT e.id
        FROM employees e
        JOIN users u ON u.id = e.user_id
        WHERE e.tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
          AND e.deleted_at IS NULL
          AND u.supabase_user_id = auth.uid()
      )
    )
  );

-- Descansos de un horario: misma regla que el horario al que pertenecen.
DROP POLICY IF EXISTS schedule_breaks_tenant_isolation ON schedule_breaks;
DROP POLICY IF EXISTS schedule_breaks_select ON schedule_breaks;
DROP POLICY IF EXISTS schedule_breaks_write ON schedule_breaks;

CREATE POLICY schedule_breaks_select ON schedule_breaks
  FOR SELECT TO authenticated
  USING (
    schedule_id IN (
      SELECT id FROM schedules
      WHERE tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    )
  );

CREATE POLICY schedule_breaks_write ON schedule_breaks
  FOR ALL TO authenticated
  USING (
    schedule_id IN (
      SELECT id FROM schedules
      WHERE tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
        AND (
          (
            employee_id IS NULL
            AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin')
          )
          OR employee_id IN (
            SELECT e.id
            FROM employees e
            JOIN users u ON u.id = e.user_id
            WHERE e.tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
              AND e.deleted_at IS NULL
              AND u.supabase_user_id = auth.uid()
          )
        )
    )
  )
  WITH CHECK (
    schedule_id IN (
      SELECT id FROM schedules
      WHERE tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
        AND (
          (
            employee_id IS NULL
            AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin')
          )
          OR employee_id IN (
            SELECT e.id
            FROM employees e
            JOIN users u ON u.id = e.user_id
            WHERE e.tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
              AND e.deleted_at IS NULL
              AND u.supabase_user_id = auth.uid()
          )
        )
    )
  );

-- -------------------------------------------------------------
-- 2. Excepciones: lectura para el tenant, escritura solo del
--    empleado propio. Los cierres globales siguen siendo de owner/admin.
-- -------------------------------------------------------------
DROP POLICY IF EXISTS holiday_exceptions_tenant_isolation ON holiday_exceptions;
DROP POLICY IF EXISTS holiday_exceptions_select ON holiday_exceptions;
DROP POLICY IF EXISTS holiday_exceptions_write ON holiday_exceptions;

CREATE POLICY holiday_exceptions_select ON holiday_exceptions
  FOR SELECT TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
  );

CREATE POLICY holiday_exceptions_write ON holiday_exceptions
  FOR ALL TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND (
      (
        employee_id IS NULL
        AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin')
      )
      OR employee_id IN (
        SELECT e.id
        FROM employees e
        JOIN users u ON u.id = e.user_id
        WHERE e.tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
          AND e.deleted_at IS NULL
          AND u.supabase_user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND (
      (
        employee_id IS NULL
        AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin')
      )
      OR employee_id IN (
        SELECT e.id
        FROM employees e
        JOIN users u ON u.id = e.user_id
        WHERE e.tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
          AND e.deleted_at IS NULL
          AND u.supabase_user_id = auth.uid()
      )
    )
  );

-- -------------------------------------------------------------
-- 3. Servicios y categorías.
--    El empleado solo puede escribir sus propios employee_services.
--    El admin asigna categorías mediante un RPC atómico que también
--    sincroniza los servicios; así no necesita escribir directamente
--    las tablas de otro empleado.
-- -------------------------------------------------------------
DROP POLICY IF EXISTS employee_services_tenant_isolation ON employee_services;
DROP POLICY IF EXISTS employee_services_select ON employee_services;
DROP POLICY IF EXISTS employee_services_write ON employee_services;

CREATE POLICY employee_services_select ON employee_services
  FOR SELECT TO authenticated
  USING (
    employee_id IN (
      SELECT id FROM employees
      WHERE tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
        AND deleted_at IS NULL
    )
  );

CREATE POLICY employee_services_write ON employee_services
  FOR ALL TO authenticated
  USING (
    employee_id IN (
      SELECT e.id
      FROM employees e
      JOIN users u ON u.id = e.user_id
      WHERE e.tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
        AND e.deleted_at IS NULL
        AND u.supabase_user_id = auth.uid()
    )
  )
  WITH CHECK (
    employee_id IN (
      SELECT e.id
      FROM employees e
      JOIN users u ON u.id = e.user_id
      WHERE e.tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
        AND e.deleted_at IS NULL
        AND u.supabase_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS employee_categories_tenant_isolation ON employee_categories;
DROP POLICY IF EXISTS employee_categories_select ON employee_categories;

CREATE POLICY employee_categories_select ON employee_categories
  FOR SELECT TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
  );

CREATE OR REPLACE FUNCTION replace_employee_categories(
  p_employee_id UUID,
  p_category_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id UUID;
  v_role TEXT;
  v_user_id UUID;
  v_category_ids UUID[] := COALESCE(p_category_ids, ARRAY[]::UUID[]);
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_tenant_id := (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid;
  v_role := auth.jwt() -> 'app_metadata' ->> 'role';

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant context';
  END IF;

  IF v_role NOT IN ('owner', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'Not authorized to assign categories';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM employees e
    WHERE e.id = p_employee_id
      AND e.tenant_id = v_tenant_id
      AND e.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Employee not found in tenant';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(v_category_ids) AS c
    WHERE NOT EXISTS (
      SELECT 1
      FROM service_categories sc
      WHERE sc.id = c
        AND sc.tenant_id = v_tenant_id
        AND sc.deleted_at IS NULL
    )
  ) THEN
    RAISE EXCEPTION 'Invalid category for tenant';
  END IF;

  DELETE FROM employee_categories
  WHERE employee_id = p_employee_id;

  IF array_length(v_category_ids, 1) IS NOT NULL THEN
    INSERT INTO employee_categories (tenant_id, employee_id, category_id)
    SELECT v_tenant_id, p_employee_id, c
    FROM unnest(v_category_ids) AS c
    ON CONFLICT DO NOTHING;
  END IF;

  -- Retira servicios que quedaron fuera de las categorías asignadas.
  DELETE FROM employee_services es
  WHERE es.employee_id = p_employee_id
    AND NOT EXISTS (
      SELECT 1
      FROM services s
      WHERE s.id = es.service_id
        AND s.tenant_id = v_tenant_id
        AND s.deleted_at IS NULL
        AND s.category_id = ANY(v_category_ids)
    );

  -- Autohabilita los servicios de las categorías asignadas.
  INSERT INTO employee_services (employee_id, service_id)
  SELECT p_employee_id, s.id
  FROM services s
  WHERE s.tenant_id = v_tenant_id
    AND s.deleted_at IS NULL
    AND s.category_id = ANY(v_category_ids)
  ON CONFLICT (employee_id, service_id) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION replace_employee_categories(UUID, UUID[]) TO authenticated;

-- -------------------------------------------------------------
-- 4. Perfil y políticas de reserva: solo el propio empleado.
--    El admin conserva la gestión de cuenta (is_active, deleted_at)
--    y puede editar empleados sin cuenta de acceso.
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION enforce_employee_self_management()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_role TEXT := auth.jwt() -> 'app_metadata' ->> 'role';
  v_is_self BOOLEAN := false;
  v_target_has_account BOOLEAN := false;
BEGIN
  -- Service role / procesos internos.
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM users u
    WHERE u.id = NEW.user_id
      AND u.supabase_user_id = v_uid
  ) INTO v_is_self;

  IF v_is_self THEN
    RETURN NEW;
  END IF;

  -- Un empleado no puede modificar la fila de otro empleado.
  IF v_role = 'employee' THEN
    RAISE EXCEPTION 'Employees can only update their own employee profile';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM users u
    WHERE u.id = NEW.user_id
      AND u.supabase_user_id IS NOT NULL
  ) INTO v_target_has_account;

  -- Empleados sin cuenta: el admin puede completar su perfil.
  IF v_role IN ('owner', 'admin', 'super_admin') AND NOT v_target_has_account THEN
    RETURN NEW;
  END IF;

  IF v_role IN ('owner', 'admin', 'super_admin') THEN
    IF NEW.first_name IS DISTINCT FROM OLD.first_name
      OR NEW.last_name IS DISTINCT FROM OLD.last_name
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.phone IS DISTINCT FROM OLD.phone
      OR NEW.color IS DISTINCT FROM OLD.color
      OR NEW.advance_booking_days IS DISTINCT FROM OLD.advance_booking_days
      OR NEW.min_advance_minutes IS DISTINCT FROM OLD.min_advance_minutes
    THEN
      RAISE EXCEPTION 'Employee profile and booking policy are managed by the employee';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Not authorized to update employees';
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_employee_self_management ON employees;

CREATE TRIGGER trg_enforce_employee_self_management
  BEFORE UPDATE ON employees
  FOR EACH ROW
  EXECUTE FUNCTION enforce_employee_self_management();

-- -------------------------------------------------------------
-- 5. RPC atómico de horarios: owner/admin ya no pueden reescribir
--    el horario de otro empleado; solo el propio o el global.
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION replace_schedules(
  p_employee_id UUID,
  p_schedules JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id UUID;
  v_role TEXT;
  v_user_id UUID;
  v_item JSONB;
  v_day SMALLINT;
  v_start TIME;
  v_end TIME;
  v_frame_start TIME;
  v_frame_end TIME;
  v_has_frame BOOLEAN;
  v_count INT := 0;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_tenant_id := (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid;
  v_role := auth.jwt() -> 'app_metadata' ->> 'role';

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant context';
  END IF;

  IF v_role = 'employee' THEN
    IF p_employee_id IS NULL THEN
      RAISE EXCEPTION 'Employees cannot edit the business default schedule';
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM employees e
      JOIN users u ON u.id = e.user_id
      WHERE e.id = p_employee_id
        AND e.tenant_id = v_tenant_id
        AND e.deleted_at IS NULL
        AND u.supabase_user_id = v_user_id
    ) THEN
      RAISE EXCEPTION 'Not authorized to edit this schedule';
    END IF;
  ELSIF v_role IN ('owner', 'admin') THEN
    -- El horario global (p_employee_id IS NULL) sigue siendo administrativo.
    -- Para un empleado concreto, solo se permite el propio.
    IF p_employee_id IS NOT NULL AND NOT EXISTS (
      SELECT 1
      FROM employees e
      JOIN users u ON u.id = e.user_id
      WHERE e.id = p_employee_id
        AND e.tenant_id = v_tenant_id
        AND e.deleted_at IS NULL
        AND u.supabase_user_id = v_user_id
    ) THEN
      RAISE EXCEPTION 'Not authorized to edit this schedule';
    END IF;
  ELSE
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_employee_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM schedules
      WHERE tenant_id = v_tenant_id
        AND employee_id IS NULL
        AND is_active
    ) INTO v_has_frame;
  END IF;

  DELETE FROM schedules
  WHERE tenant_id = v_tenant_id
    AND employee_id IS NOT DISTINCT FROM p_employee_id;

  IF jsonb_typeof(p_schedules) <> 'array' THEN
    RETURN jsonb_build_object('success', true, 'count', 0);
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_schedules)
  LOOP
    v_day := (v_item ->> 'day_of_week')::SMALLINT;
    v_start := (v_item ->> 'start_time')::TIME;
    v_end := (v_item ->> 'end_time')::TIME;

    IF v_day IS NULL OR v_day NOT BETWEEN 0 AND 6 THEN
      RAISE EXCEPTION 'Invalid day_of_week: %', v_day;
    END IF;
    IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
      RAISE EXCEPTION 'Invalid time range: % - %', v_start, v_end;
    END IF;

    IF p_employee_id IS NOT NULL AND v_has_frame THEN
      SELECT MIN(start_time), MAX(end_time)
        INTO v_frame_start, v_frame_end
      FROM schedules
      WHERE tenant_id = v_tenant_id
        AND employee_id IS NULL
        AND is_active
        AND day_of_week = v_day;

      IF v_frame_start IS NULL THEN
        RAISE EXCEPTION 'BUSINESS_DAY_CLOSED:%', v_day
          USING ERRCODE = 'check_violation';
      END IF;

      IF v_start < v_frame_start OR v_end > v_frame_end THEN
        RAISE EXCEPTION 'SHIFT_OUT_OF_BUSINESS_HOURS:%:%:%',
          v_day,
          to_char(v_frame_start, 'HH24:MI'),
          to_char(v_frame_end, 'HH24:MI')
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;

    INSERT INTO schedules (
      tenant_id, employee_id, day_of_week, start_time, end_time, is_active
    )
    VALUES (
      v_tenant_id, p_employee_id, v_day, v_start, v_end, true
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'count', v_count);
END;
$$;

GRANT EXECUTE ON FUNCTION replace_schedules(UUID, JSONB) TO authenticated;
