import { computed } from 'vue';
import type { ComputedRef } from 'vue';
import { useRoute } from 'vue-router';
import { useSidebarModules } from './useSidebarModules';
import type { SidebarModule, SidebarOption } from './useSidebarModules';

export const SIDEBAR_PRIMARY_LIMIT = 4;

/**
 * Vista de navegación compartida por el rail de escritorio, el dock móvil y la hoja.
 * La fuente de verdad sigue siendo `useSidebarModules()`.
 */
export function useSidebarNav() {
  const route = useRoute();
  const { modules, routeToModuleKey, isOptionActive } = useSidebarModules();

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

  function isActiveOption(option: SidebarOption): boolean {
    return isOptionActive(route, option);
  }

  return {
    modules,
    activeModuleKey,
    activeModule,
    primaryModules,
    hasMore,
    isActiveOption,
  };
}
