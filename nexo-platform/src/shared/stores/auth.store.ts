import { defineStore } from 'pinia';
import { supabase } from '@/shared/api/supabase.client';
import { resolvePlatformColors, type PlatformColors } from '@/shared/utils/platformTheme';
import type { Database } from '@/shared/types/supabase.gen';

type User = Database['public']['Tables']['users']['Row'];

interface AuthStoreState {
  user: User | null;
  session: any | null;
  isLoading: boolean;
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthStoreState => ({
    user: null,
    session: null,
    isLoading: true,
  }),

  getters: {
    isAuthenticated: (state) => !!state.session,
    userRole: (state) => state.user?.role,
    userName: (state) => (state.user ? `${state.user.first_name} ${state.user.last_name}` : ''),
    initials: (state) => {
      if (!state.user) return 'SA';
      const first = state.user.first_name?.charAt(0) ?? '';
      const last = state.user.last_name?.charAt(0) ?? '';
      return `${first}${last}`.toUpperCase() || 'SA';
    },
    /**
     * Tenant efectivo incluso sin red: el perfil puede no haberse cargado
     * (fetchProfile falla offline), pero el claim del JWT sigue en la sesión
     * persistida. Evita operaciones offline con tenant_id vacío.
     */
    tenantId: (state): string | null =>
      state.user?.tenant_id ??
      (state.session?.user?.app_metadata?.tenant_id as string | undefined) ??
      null,
    isAdmin: (state) => {
      const role = state.user?.role;
      return role === 'super_admin' || role === 'owner' || role === 'admin';
    },
  },

  actions: {
    async initialize() {
      this.isLoading = true;
      const {
        data: { session },
      } = await supabase.auth.getSession();
      this.session = session;
      if (session?.user) {
        await this.fetchProfile(session.user.id);
      }
      this.isLoading = false;

      // IMPORTANTE: signInWithPassword() espera (await) a que terminen los
      // callbacks de onAuthStateChange antes de resolver. Si el callback hace
      // await de una query a Supabase (fetchProfile) y esa query se demora en
      // la red del celular, el sign-in nunca resuelve y el botón de login
      // queda girando para siempre. Por eso acá solo se fija la sesión de
      // forma síncrona y el perfil se carga diferido, fuera del callback.
      supabase.auth.onAuthStateChange((event, session) => {
        console.warn('[auth] evento', event, 'sesion', !!session);
        // Un evento transitorio sin sesión (INITIAL_SESSION en frío, un
        // refresh fallido en red móvil) no debe borrar la sesión vigente en
        // el store: borrarla expulsaba al login en la navegación siguiente
        // (síntoma: "al tocar un módulo me vuelve al login"). Solo un
        // SIGNED_OUT explícito limpia la sesión acá; si el refresh falló de
        // forma definitiva, gotrue emite SIGNED_OUT y el guard la recupera
        // desde el storage con restoreSession() cuando aún existe.
        if (!session && this.session && event !== 'SIGNED_OUT') {
          console.warn('[auth] evento sin sesión ignorado; se conserva la vigente');
          return;
        }
        this.session = session;
        if (session?.user) {
          const userId = session.user.id;
          setTimeout(() => {
            void this.fetchProfile(userId);
          }, 0);
        } else {
          this.user = null;
        }
      });
    },

    async fetchProfile(supabaseUserId: string) {
      // Acotada a 15s y no fatal: si el perfil tarda (red móvil), el login ya
      // tiene sesión válida y puede seguir; el listener diferido y los guards
      // reintentan cargar el perfil. Nunca debe dejar esperando a quien llama.
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15_000);
      try {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('supabase_user_id', supabaseUserId)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (data) {
          this.user = data as unknown as User;
          await this.applyPlatformColors();
        } else {
          // Sin fila visible: RLS filtró el perfil (claims del JWT) o el
          // registro en public.users no existe para este usuario.
          console.warn(
            '[auth] fetchProfile sin perfil para el usuario',
            supabaseUserId,
            error?.message ?? 'sin filas (revisar claims app_metadata / RLS de users)',
          );
        }
      } catch {
        // timeout o error de red: el perfil se carga en un próximo intento.
      } finally {
        clearTimeout(timeoutId);
      }
    },

    /**
     * Aplica los colores guardados de la consola (solo super_admin).
     * El tenant nunca entra acá: su marca la aplica tenant.store.
     */
    async applyPlatformColors() {
      if (this.user?.role !== 'super_admin') return;
      const colors = resolvePlatformColors(this.user.ui_preferences);
      if (!colors) return;
      // Import dinámico: el plugin carga CSS de Vuetify y no debe entrar
      // en el grafo estático del store (tests SSR lo rechazan).
      const { applyTenantTheme } = await import('@/app/plugins/vuetify');
      applyTenantTheme(colors);
    },

    /**
     * Persiste los colores de la consola en la fila propia de `users`.
     * Devuelve false si RLS/red impiden el guardado (0 filas actualizadas).
     */
    async saveUiPreferences(colors: PlatformColors): Promise<boolean> {
      const supabaseUserId = this.user?.supabase_user_id ?? this.session?.user?.id;
      if (!supabaseUserId) return false;

      const uiPreferences = { primary: colors.primary, secondary: colors.secondary };
      const { data, error } = await supabase
        .from('users')
        .update({ ui_preferences: uiPreferences })
        .eq('supabase_user_id', supabaseUserId)
        .select('id, ui_preferences')
        .maybeSingle();

      if (error || !data) return false;

      if (this.user) {
        this.user = { ...this.user, ui_preferences: uiPreferences };
      }
      return true;
    },

    /** Recupera la sesión persistida si el store quedó desincronizado (p. ej. tras un TOKEN_REFRESH_FAILED transitorio). */
    async restoreSession(): Promise<boolean> {
      if (this.session) return true;
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) return false;
        this.session = session;
        if (!this.user && session.user) {
          void this.fetchProfile(session.user.id);
        }
        return true;
      } catch {
        return false;
      }
    },

    async login(email: string, password: string) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      // Cargar el perfil inmediatamente: la navegación por rol puede
      // leer authStore.user antes de que onAuthStateChange dispare.
      this.session = data.session;
      if (data.user) {
        await this.fetchProfile(data.user.id);
      }
      // Cargar el negocio de ESTA cuenta antes de navegar. Sin esto, el
      // tenantStore conserva el negocio de la sesión anterior (o de una
      // página pública visitada) y la UI mezcla nombre/datos de otro tenant.
      const tenantId = this.user?.tenant_id;
      if (tenantId) {
        const { useTenantStore } = await import('@/shared/stores/tenant.store');
        const tenantStore = useTenantStore();
        if (!tenantStore.tenant || tenantStore.tenant.id !== tenantId) {
          await tenantStore.fetchTenant(tenantId);
        }
      }
      if (data.user) {
        const { bindOfflineOwner } = await import('@/shared/offline/local-db');
        await bindOfflineOwner(data.user.id);
      }
      return data;
    },

    async register(
      email: string,
      password: string,
      firstName: string,
      lastName: string,
      businessName: string,
      phone: string,
    ) {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { first_name: firstName, last_name: lastName, business_name: businessName, phone },
        },
      });
      if (authError) throw authError;
      // Con autoconfirm, signUp devuelve sesión: fijarla ya para que
      // la UI (y la redirección) dependan del estado real, no del
      // listener en onAuthStateChange que puede llegar desfasado.
      if (authData.session) {
        this.session = authData.session;
        if (authData.session.user) {
          await this.fetchProfile(authData.session.user.id);
        }
        const tenantId = this.user?.tenant_id;
        if (tenantId) {
          const { useTenantStore } = await import('@/shared/stores/tenant.store');
          const tenantStore = useTenantStore();
          if (!tenantStore.tenant || tenantStore.tenant.id !== tenantId) {
            await tenantStore.fetchTenant(tenantId);
          }
        }
      }
      return authData;
    },

    async logout() {
      await supabase.auth.signOut();
      this.user = null;
      this.session = null;
      // Sin esto, el negocio de esta cuenta sigue visible/dando scope a las
      // vistas hasta que la próxima sesión lo reemplace (mezcla de tenants).
      try {
        const { useTenantStore } = await import('@/shared/stores/tenant.store');
        useTenantStore().clearTenant();
      } catch {
        // El tenant se recarga en el próximo login/bootstrap.
      }
      // La copia local offline (IndexedDB) tampoco debe sobrevivir a la sesión.
      try {
        const { clearOfflineData } = await import('@/shared/offline/local-db');
        const { refreshPendingCount } = await import('@/shared/offline/sync');
        await clearOfflineData();
        await refreshPendingCount();
      } catch {
        // Sin IndexedDB disponible no hay nada que limpiar.
      }
    },

    async sendPasswordReset(email: string) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) throw error;
    },
  },
});
