import type { RouteLocationNormalized } from 'vue-router';

export async function authGuard(to: RouteLocationNormalized) {
  const { useAuthStore } = await import('@/shared/stores/auth.store');
  const authStore = useAuthStore();

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    // El store pudo quedar desincronizado de la sesión persistida (un evento
    // de refresh fallido, por ejemplo). Antes de mandar al login, intentar
    // recuperar la sesión guardada.
    const restored = await authStore.restoreSession();
    if (!restored) {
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
