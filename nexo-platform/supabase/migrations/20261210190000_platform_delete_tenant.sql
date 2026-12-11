-- =============================================================
-- Migration: Platform hard delete of a tenant
-- -------------------------------------------------------------
-- platform_delete_tenant(p_tenant_id, p_confirm_text):
--   * Super_admin JWT (or service_role from the edge function) only.
--   * Server-side confirmation: text must be exactly
--     "Borrar <slug>" (case-insensitive, trimmed).
--   * Deletes the tenant's Auth accounts, every public row that
--     points at the tenant (explicit FK-safe order), storage
--     object rows under logos/{tenant_id}/ (files are removed by
--     the delete-tenant edge function via the Storage API), and
--     finally the tenant row. All in one transaction: any failure
--     rolls everything back.
--   * Writes an audit entry with tenant_id = NULL so the trail
--     survives the deletion.
-- =============================================================

CREATE OR REPLACE FUNCTION public.platform_delete_tenant(
  p_tenant_id UUID,
  p_confirm_text TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, storage
AS $$
DECLARE
  v_slug TEXT;
  v_name TEXT;
  v_uids UUID[];
  v_auth_deleted INT := 0;
  v_users_deleted INT := 0;
  v_caller_id UUID;
BEGIN
  IF NOT (
    public.is_super_admin()
    OR COALESCE((auth.jwt() ->> 'role'), '') = 'service_role'
  ) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT slug, name
  INTO v_slug, v_name
  FROM public.tenants
  WHERE id = p_tenant_id AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tenant no encontrado';
  END IF;

  IF lower(btrim(COALESCE(p_confirm_text, ''))) <> 'borrar ' || lower(v_slug) THEN
    RAISE EXCEPTION 'Confirmación inválida: escribe exactamente "Borrar %"', v_slug;
  END IF;

  SELECT COALESCE(array_agg(supabase_user_id), ARRAY[]::uuid[])
  INTO v_uids
  FROM public.users
  WHERE tenant_id = p_tenant_id AND supabase_user_id IS NOT NULL;

  SELECT count(*) INTO v_users_deleted
  FROM public.users
  WHERE tenant_id = p_tenant_id;

  -- Auth accounts of the tenant (same transaction: rollback restores them).
  IF array_length(v_uids, 1) IS NOT NULL THEN
    DELETE FROM auth.users WHERE id = ANY (v_uids);
    GET DIAGNOSTICS v_auth_deleted = ROW_COUNT;
  END IF;

  -- Explicit child deletes in FK-safe order.
  -- (Tables with ON DELETE CASCADE to tenants would go away with the
  -- tenant row, but deleting them explicitly keeps one clear path and
  -- removes rows whose other FKs (users/employees/...) are NO ACTION.)
  DELETE FROM public.audit_logs            WHERE tenant_id = p_tenant_id;
  DELETE FROM public.booking_approvals     WHERE tenant_id = p_tenant_id;
  DELETE FROM public.booking_status_log    WHERE tenant_id = p_tenant_id;
  DELETE FROM public.blocked_slots         WHERE tenant_id = p_tenant_id;
  DELETE FROM public.customer_notes        WHERE tenant_id = p_tenant_id;
  DELETE FROM public.loyalty_points        WHERE tenant_id = p_tenant_id;
  DELETE FROM public.client_blocks         WHERE tenant_id = p_tenant_id;
  DELETE FROM public.waitlist_slot_events  WHERE tenant_id = p_tenant_id;
  DELETE FROM public.bookings              WHERE tenant_id = p_tenant_id;
  DELETE FROM public.daily_closures        WHERE tenant_id = p_tenant_id;
  DELETE FROM public.daily_extras          WHERE tenant_id = p_tenant_id;
  DELETE FROM public.push_deliveries       WHERE tenant_id = p_tenant_id;
  DELETE FROM public.notifications         WHERE tenant_id = p_tenant_id;
  DELETE FROM public.push_subscriptions    WHERE tenant_id = p_tenant_id;
  DELETE FROM public.waitlist              WHERE tenant_id = p_tenant_id;
  DELETE FROM public.walkin_queue          WHERE tenant_id = p_tenant_id;
  DELETE FROM public.event_registrations   WHERE tenant_id = p_tenant_id;
  DELETE FROM public.events                WHERE tenant_id = p_tenant_id;
  DELETE FROM public.recurring_booking_patterns WHERE tenant_id = p_tenant_id;
  DELETE FROM public.fixed_slot_definitions WHERE tenant_id = p_tenant_id;
  DELETE FROM public.holiday_exceptions    WHERE tenant_id = p_tenant_id;
  DELETE FROM public.employee_categories   WHERE tenant_id = p_tenant_id;
  DELETE FROM public.booking_windows       WHERE tenant_id = p_tenant_id;
  DELETE FROM public.schedules             WHERE tenant_id = p_tenant_id;
  DELETE FROM public.loyalty_config        WHERE tenant_id = p_tenant_id;
  DELETE FROM public.customers             WHERE tenant_id = p_tenant_id;
  DELETE FROM public.tags                  WHERE tenant_id = p_tenant_id;
  DELETE FROM public.services              WHERE tenant_id = p_tenant_id;
  DELETE FROM public.service_categories    WHERE tenant_id = p_tenant_id;
  DELETE FROM public.service_resources     WHERE tenant_id = p_tenant_id;
  DELETE FROM public.resources             WHERE tenant_id = p_tenant_id;
  DELETE FROM public.subscription_payments WHERE tenant_id = p_tenant_id;
  DELETE FROM public.employees             WHERE tenant_id = p_tenant_id;
  DELETE FROM public.users                 WHERE tenant_id = p_tenant_id;

  DELETE FROM public.tenants WHERE id = p_tenant_id;

  -- Storage object rows (files themselves are removed beforehand by the
  -- delete-tenant edge function through the Storage API). Best effort:
  -- never fail the whole deletion because of storage bookkeeping.
  BEGIN
    DELETE FROM storage.objects
    WHERE bucket_id = 'logos'
      AND (name = p_tenant_id::text || '/.emptyFolderPlaceholder'
           OR name LIKE p_tenant_id::text || '/%');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  SELECT id INTO v_caller_id
  FROM public.users
  WHERE supabase_user_id = auth.uid() AND deleted_at IS NULL
  LIMIT 1;

  INSERT INTO public.audit_logs (tenant_id, user_id, action, entity_type, entity_id, details)
  VALUES (
    NULL,
    v_caller_id,
    'platform.delete_tenant',
    'tenant',
    p_tenant_id,
    jsonb_build_object(
      'tenant_id', p_tenant_id,
      'slug', v_slug,
      'name', v_name,
      'auth_users_deleted', v_auth_deleted,
      'users_deleted', v_users_deleted
    )
  );

  RETURN jsonb_build_object(
    'tenant_id', p_tenant_id,
    'slug', v_slug,
    'name', v_name,
    'auth_users_deleted', v_auth_deleted,
    'users_deleted', v_users_deleted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.platform_delete_tenant(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_delete_tenant(UUID, TEXT) TO authenticated, service_role;
