import { computed } from 'vue';
import type { ComputedRef } from 'vue';
import { useRoute } from 'vue-router';
import { useSidebarModules } from './useSidebarModules';
import type { SidebarModule, SidebarOption } from './useSidebarModules';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';

export const SIDEBAR_PRIMARY_LIMIT = 4;

/** Slot fijo del dock móvil (solo icono; la etiqueta es accesible). */
export interface DockSlot {
  key: string;
  label: string;
  to: string;
}

/**
 * Vista de navegación compartida por el rail de escritorio, el dock móvil y la hoja.
 * La fuente de verdad sigue siendo `useSidebarModules()`.
 */
export function useSidebarNav() {
  const route = useRoute();
  const { modules, routeToModuleKey, isOptionActive } = useSidebarModules();
  const tenantStore = useTenantStore();
  const workspaceStore = useWorkspaceStore();

  const activeModuleKey = computed(() => routeToModuleKey(route));
  const activeModule = computed(() =>
    modules.value.find((module) => module.key === activeModuleKey.value),
  );

  /** Módulos visibles en el dock móvil; el activo entra aunque esté más abajo. */
  const primaryModules: ComputedRef<SidebarModule[]> = computed(() => {
    const primary = modules.value.slice(0, SIDEBAR_PRIMARY_LIMIT);
    const active = activeModule.value;
    if (!active || primary.some((module) => module.key === active.key)) return primary;

    if (primary.length >= SIDEBAR_PRIMARY_LIMIT) {
      primary[primary.length - 1] = active;
    } else {
      primary.push(active);
    }
    return primary;
  });

  const hasMore = computed(() => modules.value.length > primaryModules.value.length);

  /**
   * Slots fijos del dock móvil (solo iconos): Reservas, Horario, Servicios.
   * El QR lo inserta el dock como acción entre Horario y Servicios,
   * solo en modo Trabajo. El resto de módulos vive en la hoja «Más».
   */
  const dockSlots = computed<DockSlot[]>(() => {
    if (!tenantStore.activeModules.appointments) return [];
    return [
      { key: 'reservas', label: 'Reservas', to: '/appointments/agenda?tab=reservas' },
      { key: 'mi-horario', label: 'Horario', to: '/appointments/schedules' },
      workspaceStore.isWorkMode
        ? {
            key: 'servicios',
            label: 'Servicios',
            to: '/appointments/my-services',
          }
        : {
            key: 'negocio',
            label: 'Negocio',
            to: '/settings/business',
          },
    ];
  });

  /** Slot activo según la ruta; '' cuando la ruta no está en el dock. */
  const dockActiveKey = computed<string>(() => {
    const path = route.path;
    if (path === '/appointments/schedules') return 'mi-horario';
    if (path === '/appointments/my-services' || path === '/appointments/catalog') return 'servicios';
    if (!workspaceStore.isWorkMode && path === '/settings/business') return 'negocio';
    if (path.startsWith('/appointments/agenda')) {
      if (workspaceStore.isWorkMode && route.query.tab === 'espera') return '';
      return 'reservas';
    }
    return '';
  });

  function isActiveOption(option: SidebarOption): boolean {
    return isOptionActive(route, option);
  }

  return {
    modules,
    activeModuleKey,
    activeModule,
    primaryModules,
    hasMore,
    dockSlots,
    dockActiveKey,
    isActiveOption,
  };
}
