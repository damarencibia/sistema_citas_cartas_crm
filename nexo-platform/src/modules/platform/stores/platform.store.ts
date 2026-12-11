import { defineStore } from 'pinia';
import { platformRepository } from '../repositories/platform.repository';
import type {
  DeleteTenantResult,
  PlatformAuditLog,
  PlatformOverview,
  PlatformPlan,
  PlatformTenantDetail,
  PlatformTenantFilters,
  PlatformTenantRow,
  RecordPaymentPayload,
  UpdateTenantPayload,
} from '../types/platform.types';

interface PlatformState {
  overview: PlatformOverview | null;
  overviewLoading: boolean;
  tenants: PlatformTenantRow[];
  tenantsTotal: number;
  tenantsLoading: boolean;
  plans: PlatformPlan[];
  plansLoading: boolean;
  detail: PlatformTenantDetail | null;
  detailLoading: boolean;
  logs: PlatformAuditLog[];
  logsLoading: boolean;
  saving: boolean;
}

export const usePlatformStore = defineStore('platform', {
  state: (): PlatformState => ({
    overview: null,
    overviewLoading: false,
    tenants: [],
    tenantsTotal: 0,
    tenantsLoading: false,
    plans: [],
    plansLoading: false,
    detail: null,
    detailLoading: false,
    logs: [],
    logsLoading: false,
    saving: false,
  }),

  getters: {
    planByCode: (state) => (code: string | null | undefined) =>
      state.plans.find((plan) => plan.code === code) ?? null,
  },

  actions: {
    async fetchOverview() {
      this.overviewLoading = true;
      try {
        this.overview = await platformRepository.getOverview();
      } finally {
        this.overviewLoading = false;
      }
    },

    async fetchPlans() {
      if (this.plans.length) return;
      this.plansLoading = true;
      try {
        this.plans = await platformRepository.getPlans();
      } finally {
        this.plansLoading = false;
      }
    },

    async fetchTenants(filters: PlatformTenantFilters) {
      this.tenantsLoading = true;
      try {
        const page = await platformRepository.getTenantsPage(filters);
        this.tenants = page.items;
        this.tenantsTotal = page.total;
      } finally {
        this.tenantsLoading = false;
      }
    },

    async fetchTenantDetail(tenantId: string) {
      if (this.detail?.tenant.id !== tenantId) {
        this.detail = null;
        this.logs = [];
      }
      this.detailLoading = true;
      this.logsLoading = true;
      try {
        const [detail, logs] = await Promise.all([
          platformRepository.getTenantDetail(tenantId),
          platformRepository.getAuditLogs(tenantId).catch(() => []),
        ]);
        this.detail = detail;
        this.logs = logs;
      } finally {
        this.detailLoading = false;
        this.logsLoading = false;
      }
    },

    async recordPayment(payload: RecordPaymentPayload) {
      this.saving = true;
      try {
        const result = await platformRepository.recordPayment(payload);
        await this.refreshAfterMutation(payload.tenantId);
        return result;
      } finally {
        this.saving = false;
      }
    },

    async extendTrial(tenantId: string, days: number) {
      this.saving = true;
      try {
        const result = await platformRepository.extendTrial(tenantId, days);
        await this.refreshAfterMutation(tenantId);
        return result;
      } finally {
        this.saving = false;
      }
    },

    async setStatus(tenantId: string, status: string) {
      this.saving = true;
      try {
        const result = await platformRepository.setStatus(tenantId, status);
        await this.refreshAfterMutation(tenantId);
        return result;
      } finally {
        this.saving = false;
      }
    },

    async setModules(tenantId: string, modules: Record<string, boolean>) {
      this.saving = true;
      try {
        await platformRepository.setModules(tenantId, modules);
        if (this.detail?.tenant.id === tenantId) {
          this.detail = {
            ...this.detail,
            tenant: { ...this.detail.tenant, modules },
          };
        }
      } finally {
        this.saving = false;
      }
    },

    async updateTenant(payload: UpdateTenantPayload) {
      this.saving = true;
      try {
        await platformRepository.updateTenant(payload);
        await this.refreshAfterMutation(payload.tenantId);
      } finally {
        this.saving = false;
      }
    },

    async deleteTenant(
      tenantId: string,
      confirmText: string,
    ): Promise<DeleteTenantResult> {
      this.saving = true;
      try {
        const result = await platformRepository.deleteTenant(tenantId, confirmText);
        // No se limpia `detail` aquí: el diálogo de borrado vive bajo
        // v-if="tenant" y desmontarlo antes del emit perdería la navegación.
        // El detalle stale se descarta al cargar otro tenant.
        await this.fetchOverview().catch(() => undefined);
        return result;
      } finally {
        this.saving = false;
      }
    },

    async refreshAfterMutation(tenantId: string) {
      const jobs: Promise<unknown>[] = [this.fetchOverview()];
      if (this.detail?.tenant.id === tenantId) {
        jobs.push(this.fetchTenantDetail(tenantId));
      }
      await Promise.all(jobs);
    },
  },
});
