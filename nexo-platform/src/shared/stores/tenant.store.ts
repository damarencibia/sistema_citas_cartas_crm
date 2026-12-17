import { defineStore } from 'pinia';
import { supabase } from '@/shared/api/supabase.client';
import { applyTenantTheme } from '@/app/plugins/vuetify';
import type { Database } from '@/shared/types/supabase.gen';

type Tenant = Omit<Database['public']['Tables']['tenants']['Row'], 'modules' | 'config'> & {
  modules: { appointments: boolean; crm: boolean; events: boolean };
  config: Record<string, unknown>;
};

interface TenantStoreState {
  tenant: Tenant | null;
  isLoading: boolean;
  // Secuencia de fetches: solo la respuesta más reciente puede escribir el
  // estado. Sin esto, dos cargas concurrentes (p. ej. bootstrap del tenant A
  // y una página pública del tenant B) se pisaban según quién respondiera
  // último, mezclando negocio/datos entre tenants.
  fetchSeq: number;
}

/**
 * Defaults de la paleta anterior al brand refresh de nov-2026.
 * Los tenants que nunca personalizaron su marca deben heredar el tema nuevo;
 * los colores personalizados se respetan. Puede eliminarse cuando la migración
 * 20261112120000_brand_palette_refresh.sql esté aplicada en todos los entornos.
 */
const LEGACY_BRAND_COLORS = new Set(['#1976D2', '#424242', '#3ECF8E', '#6B7280']);

// Caché local del negocio (localStorage) para reaperturas offline: sin red,
// fetchTenant hidrata marca/estado desde acá si el id coincide con el pedido.
// Es solo branding/datos públicos del tenant; se limpia en logout.
const TENANT_CACHE_KEY = 'nexo:tenant-cache';

function readTenantCache(): Tenant | null {
  try {
    const raw = localStorage.getItem(TENANT_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Tenant) : null;
  } catch {
    return null;
  }
}

function writeTenantCache(tenant: Tenant) {
  try {
    localStorage.setItem(TENANT_CACHE_KEY, JSON.stringify(tenant));
  } catch {
    // Storage no disponible: la app sigue online-only para el tenant.
  }
}

function applyCachedTheme(tenant: Tenant) {
  applyTenantTheme({
    primary: customBrandColor(tenant.primary_color),
    secondary: customBrandColor(tenant.secondary_color),
  });
}

function customBrandColor(color: string | null | undefined): string | undefined {
  if (!color) return undefined;
  return LEGACY_BRAND_COLORS.has(color.toUpperCase()) ? undefined : color;
}

// Petición por slug en vuelo, para deduplicar llamadas concurrentes del
// mismo slug (layout público + vista). Sin esto, la segunda llamada
// incrementaba fetchSeq y la primera devolvía el tenant anterior (null en
// frío), marcando "no encontrado" en visitas anónimas.
let inflightSlugFetch: { slug: string; promise: Promise<Tenant | null> } | null = null;

export const useTenantStore = defineStore('tenant', {
  state: (): TenantStoreState => ({
    tenant: null,
    isLoading: false,
    fetchSeq: 0,
  }),

  getters: {
    activeModules: (state) => {
      const t: any = state.tenant;
      return {
        appointments: !!t?.modules?.appointments,
        crm: !!t?.modules?.crm,
        events: !!t?.modules?.events,
      };
    },
    businessType: (state) => {
      const m: any = state.tenant?.modules;
      const appointments = !!m?.appointments;
      const events = !!m?.events;
      if (appointments && events) return 'both';
      if (events) return 'events';
      if (appointments) return 'appointments';
      return 'none';
    },
    primaryColor: (state) => state.tenant?.primary_color ?? '#FC4C13',
    secondaryColor: (state) => state.tenant?.secondary_color ?? '#808080',
  },

  actions: {
    /** Hidrata el tenant desde la caché local si el id coincide. Devuelve si hidrató. */
    hydrateTenantCache(tenantId: string): boolean {
      const cached = readTenantCache();
      if (!cached || cached.id !== tenantId) return false;
      this.tenant = cached;
      applyCachedTheme(cached);
      return true;
    },

    /** Borra la caché local de branding del tenant (logout). */
    clearTenantCache() {
      try {
        localStorage.removeItem(TENANT_CACHE_KEY);
      } catch {
        // Storage no disponible: nada que limpiar.
      }
    },

    /** Vacía el tenant activo (logout / cambio de cuenta) e invalida fetches en vuelo. */
    clearTenant() {
      this.fetchSeq++;
      this.tenant = null;
      this.isLoading = false;
      applyTenantTheme({ primary: '#FC4C13', secondary: '#808080' });
    },

    async fetchTenant(tenantId: string) {
      const seq = ++this.fetchSeq;
      this.isLoading = true;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15_000);
      try {
        const { data } = await supabase
          .from('tenants')
          .select('*')
          .eq('id', tenantId)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (seq !== this.fetchSeq) return;
        if (data) {
          this.tenant = data as unknown as Tenant;
          writeTenantCache(this.tenant);
          applyTenantTheme({
            primary: customBrandColor(data.primary_color),
            secondary: customBrandColor(data.secondary_color),
          });
        } else if (this.hydrateTenantCache(tenantId)) {
          // Sin lectura online (offline): hidratar desde la caché local si es
          // el mismo tenant pedido.
          if (seq !== this.fetchSeq) return;
        } else if (this.tenant && this.tenant.id !== tenantId) {
          // No se pudo cargar el tenant pedido: nunca conservar el anterior
          // (mostraría el negocio/datos de otro tenant).
          this.clearTenant();
          return;
        }
      } catch {
        if (seq === this.fetchSeq && this.hydrateTenantCache(tenantId)) {
          return;
        }
        if (seq === this.fetchSeq && this.tenant && this.tenant.id !== tenantId) {
          this.clearTenant();
          return;
        }
      } finally {
        clearTimeout(timeoutId);
        if (seq === this.fetchSeq) this.isLoading = false;
      }
    },

    async fetchTenantBySlug(slug: string) {
      // Dedupe: si YA hay una petición en vuelo para este slug, compartirla.
      // El layout público y la vista montan a la vez y ambos piden el tenant;
      // antes, el guard por secuencia hacía que el primero en terminar
      // devolviera null ("negocio no encontrado") en frío/sin sesión.
      if (inflightSlugFetch?.slug === slug) {
        return inflightSlugFetch.promise;
      }

      const run = async (): Promise<Tenant | null> => {
        const seq = ++this.fetchSeq;
        this.isLoading = true;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15_000);
        try {
          const { data } = await supabase
            .from('tenants')
            .select('*')
            .eq('slug', slug)
            .abortSignal(controller.signal)
            .maybeSingle();
          if (seq !== this.fetchSeq) return this.tenant;
          if (data) {
            this.tenant = data as unknown as Tenant;
            writeTenantCache(this.tenant);
            applyTenantTheme({
              primary: customBrandColor(data.primary_color),
              secondary: customBrandColor(data.secondary_color),
            });
          } else if (this.tenant && this.tenant.slug !== slug) {
            this.clearTenant();
            return this.tenant;
          }
        } catch {
          if (seq === this.fetchSeq && this.tenant && this.tenant.slug !== slug) {
            this.clearTenant();
          }
        } finally {
          clearTimeout(timeoutId);
          if (seq === this.fetchSeq) this.isLoading = false;
        }
        return this.tenant;
      };

      const promise = run();
      inflightSlugFetch = { slug, promise };
      try {
        return await promise;
      } finally {
        if (inflightSlugFetch?.promise === promise) inflightSlugFetch = null;
      }
    },

    async updateTenant(payload: Partial<Tenant>) {
      if (!this.tenant) return;
      const { data, error } = await supabase
        .from('tenants')
        .update(payload as any)
        .eq('id', this.tenant.id)
        .select('id')
        .single();
      if (error) throw error;
      if (!data) throw new Error('No se pudo guardar los cambios');
      this.tenant = { ...this.tenant, ...payload } as Tenant;
      if (payload.primary_color || payload.secondary_color) {
        applyTenantTheme({
          primary: payload.primary_color ?? undefined,
          secondary: payload.secondary_color ?? undefined,
        });
      }
    },
  },
});
