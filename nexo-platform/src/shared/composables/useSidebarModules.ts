import { computed } from 'vue';
import type { ComputedRef } from 'vue';
import type { RouteLocationNormalizedLoaded } from 'vue-router';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';

export type AgendaTab = 'reservas' | 'espera';

export interface SidebarOption {
  title: string;
  icon: string;
  to: string;
  tab?: AgendaTab;
  vista?: 'equipo';
}

export interface SidebarModule {
  key: string;
  title: string;
  icon: string;
  to: string;
  options: SidebarOption[];
}

export interface BreadcrumbItem {
  title: string;
  to: string;
  isCurrent: boolean;
}

const AGENDA_ADMIN_OPTIONS: SidebarOption[] = [
  {
    title: 'Reservas',
    icon: 'mdi-clipboard-text-outline',
    to: '/appointments/agenda?tab=reservas',
    tab: 'reservas',
  },
  {
    title: 'Espera',
    icon: 'mdi-account-clock-outline',
    to: '/appointments/agenda?tab=espera',
    tab: 'espera',
  },
  { title: 'Historial', icon: 'mdi-history', to: '/appointments/history' },
];

const CRM_OPTIONS: SidebarOption[] = [
  { title: 'Clientes', icon: 'mdi-account-outline', to: '/crm/customers' },
  { title: 'Etiquetas', icon: 'mdi-tag-outline', to: '/crm/tags' },
  { title: 'Fidelización', icon: 'mdi-star-outline', to: '/crm/loyalty' },
];

/**
 * Ajustes: entrada padre que se expande en el sidebar para mostrar sus
 * submódulos (Negocio, Página pública, Módulos, Citas + Categorias).
 * Las opciones operativas (Catálogo, Empleados, Historial) viven fuera de
 * este grupo. `Categorias` solo se añade si el módulo de citas está activo.
 */
const CONFIG_OPTIONS: SidebarOption[] = [
  { title: 'Negocio', icon: 'mdi-store-outline', to: '/settings/business' },
  { title: 'Página pública', icon: 'mdi-web', to: '/settings/portal' },
  { title: 'Módulos', icon: 'mdi-puzzle-outline', to: '/settings/modules' },
  { title: 'Citas', icon: 'mdi-calendar-cursor', to: '/settings/appointments-config' },
];

const CATEGORIES_CONFIG_OPTION: SidebarOption = {
  title: 'Categorias',
  icon: 'mdi-book-open-outline',
  to: '/appointments/service-directory',
};

export function useSidebarModules() {
  const authStore = useAuthStore();
  const tenantStore = useTenantStore();
  const workspaceStore = useWorkspaceStore();

  const modules: ComputedRef<SidebarModule[]> = computed(() => {
    const m = tenantStore.activeModules;
    const admin = authStore.isAdmin;
    const role = authStore.userRole;
    const workMode = workspaceStore.isWorkMode;
    const list: SidebarModule[] = [];

    // ── Espacio de trabajo (gestión individual) ────────────────────────
    if (workMode) {
      if (m.appointments) {
        list.push({
          key: 'reservas',
          title: 'Reservas',
          icon: 'mdi-clipboard-text-outline',
          to: '/appointments/agenda?tab=reservas',
          options: [],
        });
        list.push({
          key: 'mi-horario',
          title: 'Horario',
          icon: 'mdi-clock-outline',
          to: '/appointments/schedules',
          options: [],
        });
        list.push({
          key: 'espera',
          title: 'Espera',
          icon: 'mdi-account-clock-outline',
          to: '/appointments/agenda?tab=espera',
          options: [],
        });
        list.push({
          key: 'my-services',
          title: 'Servicios',
          icon: 'mdi-content-cut',
          to: '/appointments/my-services',
          options: [],
        });
        list.push({
          key: 'my-customers',
          title: 'Clientes',
          icon: 'mdi-account-outline',
          to: '/appointments/customers',
          options: [],
        });
        list.push({
          key: 'my-stats',
          title: 'Estadísticas',
          icon: 'mdi-chart-box-outline',
          to: '/appointments/my-stats',
          options: [],
        });
      }
      return list;
    }

    // ── Espacio de administración (gestión del negocio) ────────────────
    if (m.events && admin) {
      list.push({
        key: 'events',
        title: 'Eventos',
        icon: 'mdi-calendar-star',
        to: '/events',
        options: [],
      });
    }

    if (m.appointments && admin) {
      list.push({
        key: 'agenda',
        title: 'Agenda',
        icon: 'mdi-calendar-outline',
        to: '/appointments/agenda?tab=reservas',
        options: AGENDA_ADMIN_OPTIONS,
      });
    }

    if (m.appointments && admin) {
      list.push({
        key: 'employees',
        title: 'Empleados',
        icon: 'mdi-account-multiple-outline',
        to: '/appointments/employees',
        options: [],
      });
    }

    if (m.appointments && admin) {
      list.push({
        key: 'schedules',
        title: 'Horario',
        icon: 'mdi-clock-outline',
        to: '/appointments/schedules',
        options: [],
      });
    }

    if (m.appointments && admin) {
      list.push({
        key: 'stats',
        title: 'Estadísticas',
        icon: 'mdi-chart-box-outline',
        to: '/appointments/stats',
        options: [],
      });
    }

    if (m.crm && admin) {
      list.push({
        key: 'crm',
        title: 'CRM',
        icon: 'mdi-account-group-outline',
        to: '/crm/customers',
        options: CRM_OPTIONS,
      });
    }

    if (admin) {
      list.push({
        key: 'config',
        title: 'Ajustes',
        icon: 'mdi-cog-outline',
        to: '/settings/business',
        options: m.appointments ? [...CONFIG_OPTIONS, CATEGORIES_CONFIG_OPTION] : CONFIG_OPTIONS,
      });
    }

    // empleados puros (único caso sin toggle): ven Servicios en su menú propio
    if (m.appointments && role === 'employee' && !admin) {
      list.push({
        key: 'my-services',
        title: 'Servicios',
        icon: 'mdi-content-cut',
        to: '/appointments/my-services',
        options: [],
      });
    }

    return list;
  });

  function routeToModuleKey(route: RouteLocationNormalizedLoaded): string {
    const { path } = route;
    if (path === '/') return 'dashboard';
    if (path === '/settings' || path.startsWith('/settings/')) return 'config';
    if (path.startsWith('/appointments/agenda')) {
      if (!workspaceStore.isWorkMode) return 'agenda';
      return (route.query.tab as string | undefined) === 'espera' ? 'espera' : 'reservas';
    }
    if (path === '/appointments/schedules') {
      return workspaceStore.isWorkMode ? 'mi-horario' : 'schedules';
    }
    if (path === '/appointments/employees') return 'employees';
    if (path === '/appointments/service-directory') return 'config';
    if (path === '/appointments/history') return 'agenda';
    if (path === '/appointments/my-services') return 'my-services';
    if (path === '/appointments/customers') return 'my-customers';
    if (path === '/appointments/my-stats') return 'my-stats';
    if (path === '/appointments/stats') return 'stats';
    if (path.startsWith('/events')) return 'events';
    if (path.startsWith('/crm/')) return 'crm';
    if (path.startsWith('/appointments/')) return 'config';
    if (path.startsWith('/admin/')) return 'super-admin';
    return 'dashboard';
  }

  function isOptionActive(route: RouteLocationNormalizedLoaded, opt: SidebarOption): boolean {
    if (route.path !== opt.to.split('?')[0]) return false;
    if (opt.vista) {
      return (route.query.vista as string | undefined) === opt.vista;
    }
    if (opt.tab) {
      const tab = route.query.tab as string | undefined;
      if ((tab ?? 'reservas') !== opt.tab) return false;
      // 'Reservas' solo cuando no estamos en la vista de equipo
      return route.query.vista !== 'equipo';
    }
    return route.query.nueva !== '1';
  }

  function getBreadcrumbs(route: RouteLocationNormalizedLoaded): BreadcrumbItem[] {
    const moduleKey = routeToModuleKey(route);
    if (moduleKey === 'super-admin') {
      const title = route.meta.title as string | undefined;
      return title ? [{ title, to: route.fullPath, isCurrent: true }] : [];
    }
    const mod = modules.value.find((m) => m.key === moduleKey);
    if (!mod) return [];

    const crumbs: BreadcrumbItem[] = [{ title: mod.title, to: mod.to, isCurrent: false }];

    // Configuración: el módulo padre apunta a /settings (redirect a Negocio).
    // Los hijos de /settings/* usan su propia subopción como miga activa.
    if (moduleKey === 'config' && route.path.startsWith('/settings/')) {
      const activeOpt = mod.options.find((opt) => isOptionActive(route, opt));
      if (activeOpt) {
        crumbs.push({ title: activeOpt.title, to: activeOpt.to, isCurrent: true });
      } else {
        crumbs[0].isCurrent = true;
      }
      return crumbs;
    }

    const activeOpt = mod.options.find((opt) => isOptionActive(route, opt));
    if (activeOpt) {
      crumbs.push({ title: activeOpt.title, to: activeOpt.to, isCurrent: true });
    } else {
      crumbs[0].isCurrent = true;
    }
    return crumbs;
  }

  return { modules, routeToModuleKey, isOptionActive, getBreadcrumbs };
}
