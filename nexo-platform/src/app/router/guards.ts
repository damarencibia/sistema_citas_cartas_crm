import type { RouteLocationNormalized } from 'vue-router';

export async function authGuard(to: RouteLocationNormalized) {
  // Pantalla de bloqueo offline: accesible aun sin sesión válida (es el
  // destino cuando el snapshot venció); nunca redirigirla al login.
  if (to.name === 'offline-expired') return;

  const { useAuthStore } = await import('@/shared/stores/auth.store');
  const authStore = useAuthStore();

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    // El store pudo quedar desincronizado de la sesión persistida (un evento
    // de refresh fallido, por ejemplo). Antes de mandar al login, intentar
    // recuperar la sesión guardada.
    const restored = await authStore.restoreSession();
    if (!restored) {
      // Snapshot offline vencido y sin conexión (arranque en frío tras el
      // plazo): bloquear acá en vez de mandar al login, donde cerrar sesión
      // borraría la cola de operaciones pendientes.
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const { evaluateOfflineStatus, loadOfflineSnapshot } =
          await import('@/shared/offline/offline-session');
        const snapshot = await loadOfflineSnapshot().catch(() => null);
        if (snapshot && evaluateOfflineStatus(snapshot).state === 'expired') {
          return { name: 'offline-expired' };
        }
      }
      return { name: 'login', query: { redirect: to.fullPath } };
    }
  }

  if (to.meta.guest && authStore.isAuthenticated) {
    return { name: 'dashboard' };
  }

  // Consistencia de tenant en rutas protegidas: el tenant activo debe ser el
  // del perfil de la sesión. Esto cubre el tenant remanente de una cuenta
  // anterior o de una página pública (fetchTenantBySlug escribe el mismo
  // store), que si no se mezclaba con los datos de esta sesión.
  const profileTenantId = authStore.user?.tenant_id;
  if (to.meta.requiresAuth && authStore.isAuthenticated && profileTenantId) {
    const { useTenantStore } = await import('@/shared/stores/tenant.store');
    const tenantStore = useTenantStore();
    if (!tenantStore.tenant || tenantStore.tenant.id !== profileTenantId) {
      await tenantStore.fetchTenant(profileTenantId);
    }
  }
}

export async function roleGuard(to: RouteLocationNormalized) {
  if (!to.meta.role) return;

  const { useAuthStore } = await import('@/shared/stores/auth.store');
  const authStore = useAuthStore();

  const requiredRole = to.meta.role as string;
  let userRole = authStore.user?.role;

  if (!userRole) {
    if (!authStore.isAuthenticated) return { name: 'login' };

    // Sesión válida pero perfil aún no cargado (red lenta, reintento diferido
    // en curso): cargar el perfil ahora en vez de expulsar al login. Si aun
    // así no viene, se permite la navegación — las policies RLS son las que
    // protegen los datos — en lugar de rebotar a /auth/login en bucle.
    const userId = authStore.session?.user?.id;
    if (userId) await authStore.fetchProfile(userId);
    userRole = authStore.user?.role;
    if (!userRole) {
      console.warn(
        '[roleGuard] perfil no disponible tras reintento; se permite la navegación (RLS protege los datos)',
        { requiredRole },
      );
      return;
    }
  }

  const roleHierarchy: Record<string, number> = {
    super_admin: 4,
    owner: 3,
    admin: 2,
    employee: 1,
  };

  if ((roleHierarchy[userRole] ?? 0) < (roleHierarchy[requiredRole] ?? 0)) {
    return { name: 'dashboard' };
  }
}

/**
 * Separa los espacios de trabajo: si la vista exige un modo
 * (meta.workspace = 'admin' | 'work') y no coincide con el modo activo,
 * redirigimos al inicio de ese modo. Las rutas sin meta.workspace son
 * compartidas por ambos espacios (agenda, Mi Cuenta).
 */
export async function workspaceGuard(to: RouteLocationNormalized) {
  const required = to.meta.workspace as 'admin' | 'work' | undefined;
  if (!required) return;

  const { useWorkspaceStore } = await import('@/shared/stores/workspace.store');
  const workspaceStore = useWorkspaceStore();

  if (workspaceStore.mode === required) return;

  if (required === 'work') {
    // Destino sin meta.workspace: no reentra en este guard (evita bucles).
    return { path: '/appointments/agenda', query: { tab: 'reservas' } };
  }

  // required === 'admin': alinear el modo en vez de redirigir a '/',
  // que también exige workspace 'admin' y provocaría un bucle infinito.
  workspaceStore.setMode('admin');
  if (workspaceStore.mode !== 'admin') {
    // Empleado sin acceso al espacio admin: destino seguro sin meta.workspace.
    return { path: '/appointments/agenda', query: { tab: 'reservas' } };
  }
}

const PLATFORM_PREFIX = '/platform';
const TENANT_APP_PREFIXES = ['/dashboard', '/appointments', '/events', '/crm', '/settings'];

/**
 * "Modo Dios": el super_admin vive en /platform y nunca en la app de tenant.
 * Y un usuario de tenant no puede entrar a /platform.
 *
 * Si el perfil aún no cargó (red lenta), se espera a fetchProfile antes de
 * decidir: montar un layout protegido sin rol produce el flash del layout
 * de tenant (o de la consola vacía) detrás de la navegación.
 */
export async function platformGuard(to: RouteLocationNormalized, from: RouteLocationNormalized) {
  const { useAuthStore } = await import('@/shared/stores/auth.store');
  const authStore = useAuthStore();
  if (!authStore.isAuthenticated) return;

  let role = authStore.user?.role;
  if (!role) {
    const userId = authStore.session?.user?.id;
    if (userId) {
      await authStore.fetchProfile(userId);
      role = authStore.user?.role;
    }
  }

  const isPlatformRoute =
    to.path === PLATFORM_PREFIX || to.path.startsWith(`${PLATFORM_PREFIX}/`);
  const isProtectedRoute = isPlatformRoute || Boolean(to.meta.requiresAuth);

  if (isPlatformRoute) {
    if (!role) {
      // Sin rol confirmado no se monta la consola a ciegas.
      if (from?.name) return false;
      return { name: 'login', query: { redirect: to.fullPath } };
    }
    if (role !== 'super_admin') {
      return { name: 'agenda' };
    }
    return;
  }

  if (
    role === 'super_admin' &&
    TENANT_APP_PREFIXES.some(
      (prefix) => to.path === prefix || to.path.startsWith(`${prefix}/`),
    )
  ) {
    return { name: 'platform-overview' };
  }

  // Ruta protegida sin rol conocido: cancelar en vez de montar el layout
  // de tenant a ciegas (evita el flash negro/naranja tras un redirect).
  if (!role && isProtectedRoute) {
    return false;
  }
}

/**
 * Bloqueo total de tenants vencidos/suspendidos/cancelados.
 * El super_admin y la pantalla de bloqueo quedan exentos.
 */
export async function tenantAccessGuard(to: RouteLocationNormalized) {
  if (!to.meta.requiresAuth) return;
  if (to.name === 'account-blocked') return;

  const isPlatformRoute =
    to.path === PLATFORM_PREFIX || to.path.startsWith(`${PLATFORM_PREFIX}/`);
  if (isPlatformRoute) return;

  const { useAuthStore } = await import('@/shared/stores/auth.store');
  const authStore = useAuthStore();
  if (!authStore.isAuthenticated) return;
  if (authStore.user?.role === 'super_admin') return;

  const { useTenantStore } = await import('@/shared/stores/tenant.store');
  const tenantStore = useTenantStore();
  const status = tenantStore.tenant?.status;
  if (status && ['expired', 'suspended', 'cancelled'].includes(status)) {
    return { name: 'account-blocked' };
  }
}

/**
 * Temporizador offline por tenant (ver shared/offline/config.ts y
 * offline-session.ts): sin conexión y con el plazo vencido desde la última
 * sincronización exitosa, se bloquea el acceso hasta reconectar. Online
 * nunca bloquea (la sync en curso renueva el plazo); sin snapshot (sesiones
 * previas a esta función) tampoco: no hay vencimiento que probar.
 *
 * Los datos locales y la cola de operaciones se conservan intactos: solo se
 * corta la navegación a rutas protegidas del tenant.
 */
export async function offlineExpiryGuard(to: RouteLocationNormalized) {
  if (!to.meta.requiresAuth) return;
  if (to.name === 'offline-expired' || to.name === 'account-blocked') return;
  if (typeof navigator !== 'undefined' && navigator.onLine) return;
  if (to.path.startsWith('/platform')) return;

  const { useAuthStore } = await import('@/shared/stores/auth.store');
  const authStore = useAuthStore();
  if (!authStore.isAuthenticated) return;
  if (authStore.user?.role === 'super_admin') return;

  const { evaluateOfflineStatus, loadOfflineSnapshot } = await import('@/shared/offline/offline-session');
  const snapshot = await loadOfflineSnapshot(authStore.tenantId ?? undefined).catch(() => null);
  if (!snapshot) return;
  if (authStore.tenantId && snapshot.tenantId !== authStore.tenantId) return;

  const status = evaluateOfflineStatus(snapshot);
  if (status.state === 'expired') {
    return { name: 'offline-expired' };
  }
}
