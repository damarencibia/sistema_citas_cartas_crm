import { ref } from 'vue';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useServiceStore } from '../stores/service.store';
import { useEmployeeStore } from '../stores/employee.store';
import { useServiceCategoryStore } from '../stores/service-category.store';
import type { Tenant } from '@/shared/types/tenant.types';
import type { Service } from '../types/service.types';
import type { ServiceCategory } from '../types/service-category.types';
import type { Employee } from '../types/employee.types';

export interface ServiceGroup {
  name: string;
  icon: string;
  description: string | null;
  services: Service[];
}

/** Snapshot completo que necesita la landing pública (y su vista previa en el editor). */
export interface PublicPortalData {
  tenant: Tenant;
  /** Servicios activos del negocio */
  services: Service[];
  groups: ServiceGroup[];
  employees: Employee[];
  whatsappLink: string;
}

export function buildServiceGroups(
  services: Service[],
  categories: ServiceCategory[],
): ServiceGroup[] {
  const groups = new Map<string, ServiceGroup>();
  for (const svc of services) {
    const name = svc.category_name || 'General';
    if (!groups.has(name)) {
      const cat = categories.find((c) => c.id === svc.category_id);
      groups.set(name, {
        name,
        icon: cat?.icon ?? 'mdi-tag-outline',
        description: cat?.description ?? null,
        services: [],
      });
    }
    groups.get(name)!.services.push(svc);
  }
  return Array.from(groups.values());
}

export function buildWhatsappLink(phone: string | null | undefined): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : '';
}

/**
 * Carga los datos de la página pública de un negocio por su slug.
 * La landing y el editor de portal comparten esta forma de datos:
 * el editor arma el mismo snapshot con datos reales + borrador.
 */
export function usePublicPortalData() {
  const tenantStore = useTenantStore();
  const serviceStore = useServiceStore();
  const employeeStore = useEmployeeStore();
  const categoryStore = useServiceCategoryStore();

  const data = ref<PublicPortalData | null>(null);
  const loading = ref(false);
  const notFound = ref(false);

  async function fetch(slug: string): Promise<PublicPortalData | null> {
    loading.value = true;
    notFound.value = false;
    try {
      const t =
        (await tenantStore.fetchTenantBySlug(slug)) ??
        (tenantStore.tenant?.slug === slug ? tenantStore.tenant : null);
      if (!t) {
        notFound.value = true;
        data.value = null;
        return null;
      }

      const tenant = t as unknown as Tenant;

      // Sin sesión el tenant se resuelve por slug: filtrar explícito
      // por ese tenant (antes fetchCategories() sin id dependía del
      // usuario logueado y quedaba vacío en visitantes anónimos).
      await Promise.all([
        serviceStore.fetchServices(tenant.id),
        employeeStore.fetchEmployees(tenant.id),
        categoryStore.fetchCategories(tenant.id),
      ]);
      const services = serviceStore.services.filter((s) => s.is_active);
      data.value = {
        tenant,
        services,
        groups: buildServiceGroups(services, categoryStore.categories),
        employees: employeeStore.activeEmployees,
        whatsappLink: buildWhatsappLink(tenant.phone),
      };
      return data.value;
    } finally {
      loading.value = false;
    }
  }

  return { data, loading, notFound, fetch };
}
