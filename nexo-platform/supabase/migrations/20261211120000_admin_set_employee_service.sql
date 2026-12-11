-- Permite a owner/admin/super_admin asignar o quitar servicios de cualquier
-- empleado del tenant. La escritura directa en employee_services queda restringida
-- a self-service; esta RPC atómica evita depender de policy admin amplia.

CREATE OR REPLACE FUNCTION public.set_employee_service_enabled(
  p_employee_id UUID,
  p_service_id UUID,
  p_enabled BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id UUID;
  v_role TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_tenant_id := (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid;
  v_role := auth.jwt() -> 'app_metadata' ->> 'role';

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant context';
  END IF;

  IF v_role NOT IN ('owner', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'Not authorized to assign employee services';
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

  IF NOT EXISTS (
    SELECT 1
    FROM services s
    WHERE s.id = p_service_id
      AND s.tenant_id = v_tenant_id
      AND s.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Service not found in tenant';
  END IF;

  IF p_enabled THEN
    INSERT INTO employee_services (employee_id, service_id)
    VALUES (p_employee_id, p_service_id)
    ON CONFLICT (employee_id, service_id) DO NOTHING;
  ELSE
    DELETE FROM employee_services
    WHERE employee_id = p_employee_id
      AND service_id = p_service_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_employee_service_enabled(UUID, UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_employee_service_enabled(UUID, UUID, BOOLEAN) TO authenticated;
