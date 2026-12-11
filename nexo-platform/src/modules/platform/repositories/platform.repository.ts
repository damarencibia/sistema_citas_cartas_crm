import { supabase } from '@/shared/api/supabase.client';
import type {
  DeleteTenantResult,
  PlatformAuditLog,
  PlatformOverview,
  PlatformPayment,
  PlatformPlan,
  PlatformTenantDetail,
  PlatformTenantFilters,
  PlatformTenantsPage,
  RecordPaymentPayload,
  UpdateTenantPayload,
} from '../types/platform.types';

/**
 * The new platform tables/RPCs are not part of the generated Database type yet,
 * so the client is widened here instead of regenerating supabase.gen.ts.
 * Regenerate the types after applying the migrations to remove this cast.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

type RawPaymentRow = {
  plan?: { code?: string | null; name?: string | null } | null;
} & Record<string, unknown>;

export const platformRepository = {
  async getOverview(): Promise<PlatformOverview> {
    const { data, error } = await db.rpc('platform_overview');
    if (error) throw error;
    return data as PlatformOverview;
  },

  async getTenantsPage(filters: PlatformTenantFilters): Promise<PlatformTenantsPage> {
    const { data, error } = await db.rpc('platform_tenants_page', {
      p_search: filters.search ?? null,
      p_status: filters.status ?? null,
      p_plan: filters.plan ?? null,
      p_limit: filters.limit,
      p_offset: filters.offset,
    });
    if (error) throw error;
    return data as PlatformTenantsPage;
  },

  async getTenantDetail(tenantId: string): Promise<PlatformTenantDetail> {
    const { data, error } = await db.rpc('platform_tenant_detail', {
      p_tenant_id: tenantId,
    });
    if (error) throw error;
    return data as PlatformTenantDetail;
  },

  async getPlans(): Promise<PlatformPlan[]> {
    const { data, error } = await db
      .from('plans')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data ?? []) as PlatformPlan[];
  },

  async getPayments(tenantId: string): Promise<PlatformPayment[]> {
    const { data, error } = await db
      .from('subscription_payments')
      .select('*, plan:plan_id(code, name)')
      .eq('tenant_id', tenantId)
      .order('paid_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row: RawPaymentRow) => ({
      ...row,
      plan_code: row.plan?.code ?? null,
      plan_name: row.plan?.name ?? null,
    })) as unknown as PlatformPayment[];
  },

  async getAuditLogs(tenantId: string, limit = 40): Promise<PlatformAuditLog[]> {
    const { data, error } = await db
      .from('audit_logs')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as PlatformAuditLog[];
  },

  async recordPayment(payload: RecordPaymentPayload) {
    const { data, error } = await db.rpc('platform_record_payment', {
      p_tenant_id: payload.tenantId,
      p_plan_code: payload.planCode,
      p_amount: payload.amount ?? null,
      p_currency: payload.currency ?? null,
      p_method: payload.method,
      p_paid_at: payload.paidAt ?? null,
      p_notes: payload.notes ?? null,
    });
    if (error) throw error;
    return data;
  },

  async extendTrial(tenantId: string, days: number) {
    const { data, error } = await db.rpc('platform_extend_trial', {
      p_tenant_id: tenantId,
      p_days: days,
    });
    if (error) throw error;
    return data;
  },

  async setStatus(tenantId: string, status: string) {
    const { data, error } = await db.rpc('platform_set_tenant_status', {
      p_tenant_id: tenantId,
      p_status: status,
    });
    if (error) throw error;
    return data;
  },

  async setModules(tenantId: string, modules: Record<string, boolean>) {
    const { data, error } = await db.rpc('platform_set_tenant_modules', {
      p_tenant_id: tenantId,
      p_modules: modules,
    });
    if (error) throw error;
    return data;
  },

  async updateTenant(payload: UpdateTenantPayload) {
    const { data, error } = await db.rpc('platform_update_tenant', {
      p_tenant_id: payload.tenantId,
      p_name: payload.name ?? null,
      p_email: payload.email ?? null,
      p_phone: payload.phone ?? null,
      p_address: payload.address ?? null,
      p_description: payload.description ?? null,
    });
    if (error) throw error;
    return data;
  },

  /**
   * Borrado total vía edge function delete-tenant: elimina los archivos
   * de storage del tenant y luego invoca el RPC transaccional que borra
   * cuentas Auth, filas públicas y el tenant (con confirmación escrita).
   */
  async deleteTenant(tenantId: string, confirmText: string): Promise<DeleteTenantResult> {
    const { data, error } = await db.functions.invoke('delete-tenant', {
      body: { tenant_id: tenantId, confirm_text: confirmText },
    });
    if (error) {
      let message = 'No se pudo eliminar el tenant';
      try {
        const body = await (error as { context?: Response }).context?.clone().json();
        if (body?.error) message = body.error as string;
      } catch {
        message = error.message || message;
      }
      throw new Error(message);
    }
    return data as DeleteTenantResult;
  },
};
