export type TenantStatus = 'trial' | 'active' | 'expired' | 'suspended' | 'cancelled';

export type PaymentMethod = 'efectivo' | 'transferencia' | 'otro';

export interface TenantModules {
  appointments?: boolean;
  crm?: boolean;
  events?: boolean;
  [key: string]: boolean | undefined;
}

export interface PlatformPlan {
  id: string;
  code: string;
  name: string;
  duration_months: number;
  price: number;
  currency: string;
  is_active: boolean;
  sort_order: number;
}

export interface PlatformTenantRow {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone: string | null;
  logo_url: string | null;
  plan_id: string | null;
  status: TenantStatus;
  modules: TenantModules | null;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  created_at: string;
  mrr: number;
  users_count: number;
  owner_email: string | null;
  last_login_at: string | null;
  days_left: number | null;
}

export interface PlatformTenantDetailTenant {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone: string | null;
  address: string | null;
  description: string | null;
  logo_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  plan_id: string | null;
  status: TenantStatus;
  modules: TenantModules | null;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  timezone: string | null;
  locale: string | null;
  created_at: string;
  updated_at: string;
  mrr: number;
  plan_name: string | null;
  plan_duration_months: number | null;
  days_left: number | null;
}

export interface PlatformTenantMetrics {
  users_count: number;
  customers_count: number;
  employees_count: number;
  services_count: number;
  bookings_total: number;
  bookings_month: number;
  events_total: number;
}

export interface PlatformTenantUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  role: string;
  last_login_at: string | null;
  created_at: string;
}

export interface PlatformPayment {
  id: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  paid_at: string;
  period_start: string | null;
  period_end: string | null;
  notes: string | null;
  created_at: string;
  plan_code: string | null;
  plan_name: string | null;
}

export interface PlatformTenantDetail {
  tenant: PlatformTenantDetailTenant;
  metrics: PlatformTenantMetrics;
  users: PlatformTenantUser[];
  payments: PlatformPayment[];
}

export interface PlatformAuditLog {
  id: string;
  tenant_id: string | null;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface PlatformOverviewAlertTenant {
  id: string;
  name: string;
  trial_ends_at?: string | null;
  subscription_ends_at?: string | null;
}

export interface PlatformOverview {
  tenants_total: number;
  tenants_active: number;
  tenants_trial: number;
  tenants_expired: number;
  tenants_suspended: number;
  tenants_cancelled: number;
  trials_expiring: number;
  new_tenants_month: number;
  mrr: number;
  collected_month: number;
  collected_total: number;
  total_users: number;
  total_customers: number;
  bookings_month: number;
  events_total: number;
  growth: { month: string; count: number }[];
  revenue: { month: string; amount: number }[];
  expiring_trials: PlatformOverviewAlertTenant[];
  expired_tenants: PlatformOverviewAlertTenant[];
}

export interface PlatformTenantsPage {
  total: number;
  items: PlatformTenantRow[];
}

export interface PlatformTenantFilters {
  search?: string | null;
  status?: TenantStatus | null;
  plan?: string | null;
  limit: number;
  offset: number;
}

export interface RecordPaymentPayload {
  tenantId: string;
  planCode: string;
  amount?: number | null;
  currency?: string | null;
  method: PaymentMethod;
  paidAt?: string | null;
  notes?: string | null;
}

export interface UpdateTenantPayload {
  tenantId: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  description?: string | null;
}

export interface DeleteTenantResult {
  success: boolean;
  tenant_id: string;
  slug: string;
  name: string;
  auth_users_deleted: number;
  users_deleted: number;
  storage_objects_deleted: number;
}
