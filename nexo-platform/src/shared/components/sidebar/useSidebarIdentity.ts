import { computed } from 'vue';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useTenantStore } from '@/shared/stores/tenant.store';

const ROLE_LABELS: Record<string, string> = {
  owner: 'Propietario',
  admin: 'Admin',
  employee: 'Empleado',
  super_admin: 'Super Admin',
};

/**
 * Identidad que presenta el encabezado del sidebar: negocio activo + rol de
 * la sesión. Compartida por el rail de escritorio y la hoja móvil para que
 * ambas cabeceras cuenten lo mismo.
 */
export function useSidebarIdentity() {
  const authStore = useAuthStore();
  const tenantStore = useTenantStore();

  const tenantName = computed(() => tenantStore.tenant?.name?.trim() || 'Nexo');
  const tenantInitial = computed(() => tenantName.value.charAt(0).toUpperCase());
  const tenantLogo = computed(() => tenantStore.tenant?.logo_url?.trim() || '');
  const tenantSlug = computed(() => tenantStore.tenant?.slug?.trim() || '');
  const isTenantActive = computed(
    () => (tenantStore.tenant?.status ?? '').toLowerCase() === 'active',
  );
  const roleLabel = computed(() => ROLE_LABELS[authStore.userRole ?? ''] ?? 'Nexo');
  /** Color de marca del tenant (paleta personalizada) con fallback al naranja de Nexo. */
  const tenantPrimary = computed(() => tenantStore.primaryColor || '#FC4C13');

  return {
    tenantName,
    tenantInitial,
    tenantLogo,
    tenantSlug,
    isTenantActive,
    roleLabel,
    tenantPrimary,
  };
}
