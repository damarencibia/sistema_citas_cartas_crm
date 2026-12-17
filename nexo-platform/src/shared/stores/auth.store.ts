import { defineStore } from 'pinia';
import { supabase } from '@/shared/api/supabase.client';
import { resolvePlatformColors, type PlatformColors } from '@/shared/utils/platformTheme';
import {
  evaluateOfflineStatus,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
  touchOfflineSync,
  type OfflineSessionSnapshot,
} from '@/shared/offline/offline-session';
import { resolveMaxOfflineMs } from '@/shared/offline/config';
import { isNetworkLikeError } from '@/shared/offline/sync';
import type { Database } from '@/shared/types/supabase.gen';

type User = Database['public']['Tables']['users']['Row'];

interface AuthStoreState {
  user: User | null;
  session: any | null;
  isLoading: boolean;
  /** True cuando la sesión activa es el snapshot offline (sin token válido de Supabase). */
  isOfflineSession: boolean;
}

/**
 * Sesión sintética para reapertura offline: gotrue puede perder la sesión
 * persistida (refresh token vencido tras horas en modo avión), pero si el
 * snapshot offline sigue vigente (plazo de offline/config.ts) el usuario
 * conserva acceso local hasta ese vencimiento. Sin tokens utilizables: toda
 * llamada online real fallará hasta reconectar y refreshar de verdad.
 */
function fabricateOfflineSession(snapshot: OfflineSessionSnapshot) {
  return {
    access_token: '',
    refresh_token: '',
    token_type: 'bearer',
    expires_in: 0,
    expires_at: Math.floor(snapshot.expiresAt / 1000),
    user: {
      id: snapshot.userId,
      aud: 'authenticated',
      role: '',
      app_metadata: { tenant_id: snapshot.tenantId, provider: 'email' },
      user_metadata: {},
      created_at: new Date(snapshot.lastSyncAt).toISOString(),
    },
  };
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthStoreState => ({
    user: null,
    session: null,
    isLoading: true,
    isOfflineSession: false,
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
      const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine;
      const snapshot = await loadOfflineSnapshot().catch(() => null);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      this.session = session;
      if (session?.user) {
        if (!browserOffline) {
          await this.fetchProfile(session.user.id);
          // Bootstrap online con perfil: contacto real con el servidor, se
          // renueva el temporizador offline del tenant.
          if (this.user) await touchOfflineSync(this.tenantId ?? undefined);
        }
        // Sin red (o perfil no cargado): hidratar desde el snapshot guardado
        // en el último login/bootstrap online de este usuario.
        if (!this.user && snapshot && snapshot.userId === session.user.id) {
          this.user = snapshot.profile;
        }
      } else if (snapshot) {
        // Sin sesión de Supabase recuperable (p. ej. gotrue perdió el refresh
        // token durante el modo avión): si el plazo offline sigue vigente, se
        // restaura la sesión local acotada a ese vencimiento.
        const status = evaluateOfflineStatus(snapshot);
        if (status.state === 'valid' || status.state === 'expiring') {
          this.session = fabricateOfflineSession(snapshot);
          this.user = snapshot.profile;
          this.isOfflineSession = true;
        }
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
        this.isOfflineSession = false;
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
          // Perfil fresco online: refrescar el snapshot offline (conserva el
          // `lastSyncAt`; el temporizador solo se renueva al sincronizar).
          void this.persistOfflineSnapshot();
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
     * Guarda perfil + tenant + temporizador offline para reabrir sin red.
     * Jamás la contraseña: solo rehidrata el estado de la app mientras el
     * plazo de offline/config.ts siga vigente. Best-effort (sin IndexedDB
     * simplemente no hay snapshot y se vuelve al flujo online-only).
     */
    async persistOfflineSnapshot() {
      const tenantId = this.tenantId;
      const userId = this.user?.supabase_user_id ?? this.session?.user?.id;
      if (!tenantId || !userId || !this.user) return;
      try {
        const { useTenantStore } = await import('@/shared/stores/tenant.store');
        const tenant = useTenantStore().tenant as unknown as
          | { offline_max_hours?: number | null }
          | null;
        await saveOfflineSnapshot({
          tenantId,
          userId,
          profile: this.user,
          maxOfflineMs: resolveMaxOfflineMs({ tenantMaxHours: tenant?.offline_max_hours ?? null }),
        });
      } catch {
        // Sin IndexedDB disponible no hay snapshot: login online sigue funcionando.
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
        if (session) {
          this.session = session;
          this.isOfflineSession = false;
          if (!this.user && session.user) {
            void this.fetchProfile(session.user.id);
          }
          return true;
        }
      } catch {
        // Sin sesión de Supabase: queda el snapshot offline vigente, si lo hay.
      }
      const snapshot = await loadOfflineSnapshot().catch(() => null);
      if (snapshot) {
        const status = evaluateOfflineStatus(snapshot);
        if (status.state === 'valid' || status.state === 'expiring') {
          this.session = fabricateOfflineSession(snapshot);
          if (!this.user) this.user = snapshot.profile;
          this.isOfflineSession = true;
          return true;
        }
      }
      return false;
    },

    async login(email: string, password: string) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        // Sin red no hay login nuevo posible (la reapertura offline usa el
        // snapshot de una sesión online previa, no la contraseña): mensaje
        // claro en vez del error crudo de red de Supabase.
        const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine;
        if (browserOffline || isNetworkLikeError(error)) {
          const hours = Math.round(resolveMaxOfflineMs() / 3_600_000);
          throw new Error(
            `Sin conexión. La primera vez debes iniciar sesión con conexión; después podrás entrar offline por hasta ${hours} h.`,
          );
        }
        throw error;
      }
      this.isOfflineSession = false;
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
      // Recién logueado online: snapshot offline fresco y temporizador renovado.
      await this.persistOfflineSnapshot();
      await touchOfflineSync(this.tenantId ?? undefined);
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
        await this.persistOfflineSnapshot();
        await touchOfflineSync(this.tenantId ?? undefined);
      }
      return authData;
    },

    async logout() {
      // Offline, signOut puede fallar por red: la limpieza local (snapshot,
      // IndexedDB, tenant) debe ocurrir igual o quedaría una sesión fantasma.
      try {
        await supabase.auth.signOut();
      } catch {
        // Sin conexión: se limpia el estado local de todos modos.
      }
      this.user = null;
      this.session = null;
      this.isOfflineSession = false;
      // Sin esto, el negocio de esta cuenta sigue visible/dando scope a las
      // vistas hasta que la próxima sesión lo reemplace (mezcla de tenants).
      try {
        const { useTenantStore } = await import('@/shared/stores/tenant.store');
        useTenantStore().clearTenant();
        useTenantStore().clearTenantCache();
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
