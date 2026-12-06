-- =============================================================
-- Migration: Acceso anónimo al portal público del tenant
-- La página pública (/:slug, /booking) debe funcionar sin
-- sesión: el visitante lee el catálogo del negocio como anon.
-- 1. services/employees: lectura pública solo de tenants
--    activos (trial/active), filas activas y no eliminadas.
-- 2. employee_services: lectura pública solo de vínculos
--    entre empleados y servicios públicos.
-- 3. service_categories: se habilita RLS (no tenía políticas)
--    con aislamiento por tenant para staff + lectura pública.
-- 4. RPCs de disponibilidad: EXECUTE explícito para anon.
-- Las políticas son idempotentes (DROP IF EXISTS + CREATE).
-- =============================================================

-- 1. Servicios públicos ------------------------------------------------
DROP POLICY IF EXISTS services_public_read ON services;
CREATE POLICY services_public_read ON services
  FOR SELECT TO anon
  USING (
    is_active = true
    AND deleted_at IS NULL
    AND tenant_id IN (
      SELECT id FROM tenants
      WHERE status IN ('trial', 'active')
        AND deleted_at IS NULL
    )
  );

-- 2. Empleados públicos ------------------------------------------------
DROP POLICY IF EXISTS employees_public_read ON employees;
CREATE POLICY employees_public_read ON employees
  FOR SELECT TO anon
  USING (
    is_active = true
    AND deleted_at IS NULL
    AND tenant_id IN (
      SELECT id FROM tenants
      WHERE status IN ('trial', 'active')
        AND deleted_at IS NULL
    )
  );

-- 3. Vínculos empleado-servicio públicos -------------------------------
DROP POLICY IF EXISTS employee_services_public_read ON employee_services;
CREATE POLICY employee_services_public_read ON employee_services
  FOR SELECT TO anon
  USING (
    employee_id IN (
      SELECT id FROM employees
      WHERE is_active = true AND deleted_at IS NULL
    )
    AND service_id IN (
      SELECT id FROM services
      WHERE is_active = true AND deleted_at IS NULL
    )
  );

-- 4. Categorías de servicios -------------------------------------------
ALTER TABLE service_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_categories_select ON service_categories;
CREATE POLICY service_categories_select ON service_categories
  FOR SELECT TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
  );

DROP POLICY IF EXISTS service_categories_insert ON service_categories;
CREATE POLICY service_categories_insert ON service_categories
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
  );

DROP POLICY IF EXISTS service_categories_update ON service_categories;
CREATE POLICY service_categories_update ON service_categories
  FOR UPDATE TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND deleted_at IS NULL
  )
  WITH CHECK (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
  );

DROP POLICY IF EXISTS service_categories_delete ON service_categories;
CREATE POLICY service_categories_delete ON service_categories
  FOR DELETE TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS service_categories_public_read ON service_categories;
CREATE POLICY service_categories_public_read ON service_categories
  FOR SELECT TO anon
  USING (
    is_active = true
    AND deleted_at IS NULL
    AND tenant_id IN (
      SELECT id FROM tenants
      WHERE status IN ('trial', 'active')
        AND deleted_at IS NULL
    )
  );

-- 5. Disponibilidad pública --------------------------------------------
GRANT EXECUTE ON FUNCTION public.get_available_slots(uuid, uuid, date, integer, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_full_slot_grid(uuid, uuid, date, integer, uuid) TO anon, authenticated;
