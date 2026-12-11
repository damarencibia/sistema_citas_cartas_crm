-- =============================================================
-- Migración: soft-delete de clientes vía RLS (PATCH deleted_at)
-- Causa del 403 al eliminar clientes: la política única
-- customers_tenant_isolation era FOR ALL ... USING (... AND deleted_at IS NULL)
-- sin WITH CHECK explícito, así que Postgres reutilizaba el USING como
-- comprobación de la fila NUEVA en los UPDATE. Al poner deleted_at, la fila
-- resultante no cumplía `deleted_at IS NULL` → violación RLS (403).
-- Afectaba a cualquier rol; los empleados además no tenían vía de borrado
-- acotada a "sus" clientes.
--
-- Se separan las políticas por comando (mismo patrón que
-- bookings_update_staff en 20261208130000_qr_close_assigned_employee_only):
--   · SELECT: solo filas no eliminadas del tenant.
--   · INSERT: filas del tenant y no eliminadas.
--   · UPDATE (edición + borrado lógico): owner/admin/super_admin del tenant,
--     o el empleado que atendió al cliente (tiene una cita completada con él
--     en el mismo tenant). El WITH CHECK no exige deleted_at IS NULL para
--     permitir el soft-delete (deleted_at = now()).
-- Sin política DELETE: el borrado en la app es siempre lógico.
-- Las reservas del cliente no se tocan (historial conservado).
-- =============================================================

DROP POLICY IF EXISTS customers_tenant_isolation ON customers;
DROP POLICY IF EXISTS customers_select_tenant ON customers;
DROP POLICY IF EXISTS customers_insert_tenant ON customers;
DROP POLICY IF EXISTS customers_update_staff ON customers;

CREATE POLICY customers_select_tenant ON customers
  FOR SELECT TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND deleted_at IS NULL
  );

CREATE POLICY customers_insert_tenant ON customers
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND deleted_at IS NULL
  );

CREATE POLICY customers_update_staff ON customers
  FOR UPDATE TO authenticated
  USING (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND deleted_at IS NULL
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin', 'super_admin')
      OR EXISTS (
        SELECT 1
        FROM bookings b
        JOIN employees e ON e.id = b.employee_id
        JOIN users u ON u.id = e.user_id
        WHERE b.customer_id = customers.id
          AND b.tenant_id = customers.tenant_id
          AND b.status = 'completed'
          AND b.deleted_at IS NULL
          AND e.deleted_at IS NULL
          AND u.supabase_user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    tenant_id = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid
    AND (
      (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin', 'super_admin')
      OR EXISTS (
        SELECT 1
        FROM bookings b
        JOIN employees e ON e.id = b.employee_id
        JOIN users u ON u.id = e.user_id
        WHERE b.customer_id = customers.id
          AND b.tenant_id = customers.tenant_id
          AND b.status = 'completed'
          AND b.deleted_at IS NULL
          AND e.deleted_at IS NULL
          AND u.supabase_user_id = auth.uid()
      )
    )
  );

-- Soporte para la comprobación "cliente atendido por el empleado actual"
CREATE INDEX IF NOT EXISTS idx_bookings_customer_employee_completed
  ON bookings (tenant_id, customer_id, employee_id)
  WHERE status = 'completed' AND deleted_at IS NULL;
