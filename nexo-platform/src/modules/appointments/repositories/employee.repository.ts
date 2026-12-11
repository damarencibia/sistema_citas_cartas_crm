import { supabase } from '@/shared/api/supabase.client';
import { cacheEmployees, getCachedEmployees, cacheEmployeeServices, getCachedEmployeeServices } from '@/shared/offline/local-db';
import { isNetworkLikeError } from '@/shared/offline/sync';
import { useAuthStore } from '@/shared/stores/auth.store';
import type { Employee, CreateEmployeeDTO, UpdateEmployeeDTO } from '../types/employee.types';
import type { Service } from '../types/service.types';

const TABLE = 'employees' as const;

export const employeeRepository = {
  async getAll(tenantId?: string): Promise<Employee[]> {
    // Tenant efectivo para la copia local: el explícito (páginas públicas) o
    // el de la sesión (perfil o claim del JWT), para nunca mezclar empleados
    // de otro negocio servidos desde caché.
    const sessionTenantId =
      tenantId ??
      useAuthStore().user?.tenant_id ??
      (useAuthStore().session?.user?.app_metadata?.tenant_id as string | undefined) ??
      null;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return getCachedEmployees(sessionTenantId);
    }
    let query = supabase
      .from(TABLE)
      .select('*')
      .is('deleted_at', null)
      .order('first_name');
    // Páginas públicas (sin sesión): filtrar por tenant explícito.
    if (tenantId) query = query.eq('tenant_id', tenantId);
    const { data, error } = await query;
    if (error) {
      if (isNetworkLikeError(error)) return getCachedEmployees(sessionTenantId);
      throw error;
    }
    const rows = (data ?? []) as Employee[];
    void cacheEmployees(rows);
    return rows;
  },

  async getById(id: string): Promise<Employee | null> {
    const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).single();
    if (error) throw error;
    return data as Employee | null;
  },

  async getServicesByEmployee(employeeId: string): Promise<Service[]> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return getCachedEmployeeServices(employeeId);
    }
    // Disponibilidad real del empleado: vía employee_services
    const { data, error } = await (supabase as any)
      .from('employee_services')
      .select(`
        service:service_id(
          *,
          category:category_id(name)
        )
      `)
      .eq('employee_id', employeeId);
    if (error) {
      if (isNetworkLikeError(error)) return getCachedEmployeeServices(employeeId);
      throw error;
    }
    const services: Service[] = (data ?? [])
      .map((row: any) => row.service)
      .filter((s: any) => s && !s.deleted_at)
      .map((s: any) => ({
        ...s,
        currency: s.currency === 'USD' ? 'USD' : 'CUP',
        category_name: s.category?.name ?? '',
      }));
    void cacheEmployeeServices(employeeId, services);
    return services;
  },

  async getCategoriesByEmployee(employeeId: string): Promise<Employee['categories']> {
    const { data, error } = await (supabase as any)
      .from('employee_categories')
      .select(`category:category_id(id, name, icon)`)
      .eq('employee_id', employeeId);
    if (error) throw error;
    return (data ?? [])
      .map((row: any) => row.category)
      .filter(Boolean);
  },

  async getEmployeesByService(serviceId: string): Promise<Employee[]> {
    // Empleados que realizan un servicio (disponibilidad para reservar)
    const { data, error } = await (supabase as any)
      .from('employee_services')
      .select(`employee:employee_id(*)`)
      .eq('service_id', serviceId);
    if (error) throw error;
    return (data ?? [])
      .map((row: any) => row.employee)
      .filter((e: any) => e && !e.deleted_at && e.is_active);
  },

  async setEmployeeServiceEnabled(employeeId: string, serviceId: string, enabled: boolean): Promise<void> {
    // Admin: asigna o quita cualquier servicio del tenant para un empleado.
    const { error } = await (supabase as any).rpc('set_employee_service_enabled', {
      p_employee_id: employeeId,
      p_service_id: serviceId,
      p_enabled: enabled,
    });
    if (error) throw error;
  },

  async setServiceEnabled(employeeId: string, serviceId: string, enabled: boolean): Promise<void> {
    if (enabled) {
      const { error } = await (supabase as any)
        .from('employee_services')
        .upsert(
          { employee_id: employeeId, service_id: serviceId },
          { ignoreDuplicates: true },
        );
      if (error) throw error;
    } else {
      const { error } = await (supabase as any)
        .from('employee_services')
        .delete()
        .eq('employee_id', employeeId)
        .eq('service_id', serviceId);
      if (error) throw error;
    }
  },

  async create(dto: CreateEmployeeDTO, tenantId: string): Promise<Employee> {
    const { data, error } = await supabase
      .from(TABLE)
      .insert({
        tenant_id: tenantId,
        first_name: dto.first_name,
        last_name: dto.last_name,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        color: dto.color ?? '#FC4C13',
      } as any)
      .select()
      .single();
    if (error) throw error;
    return data as Employee;
  },

  async update(id: string, dto: UpdateEmployeeDTO): Promise<Employee> {
    const { data, error } = await supabase
      .from(TABLE)
      .update({ ...dto, updated_at: new Date().toISOString() } as any)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Employee;
  },

  async getAllWithRoles(): Promise<Employee[]> {
    const sessionTenantId =
      useAuthStore().tenantId ?? null;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return getCachedEmployees(sessionTenantId);
    }
    const { data, error } = await (supabase as any)
      .from('employees')
      .select(`
        *,
        user:user_id(role, supabase_user_id, initial_password_pending),
        employee_categories(category_id, category:category_id(id, name, icon)),
        employee_services(service_id)
      `)
      .is('deleted_at', null)
      .order('first_name');
    if (error) {
      if (isNetworkLikeError(error)) return getCachedEmployees(sessionTenantId);
      throw error;
    }
    return (data ?? []).map((e: any) => ({
      ...e,
      role: e.user?.role ?? 'employee',
      supabase_user_id: e.user?.supabase_user_id ?? null,
      initial_password_pending: e.user?.initial_password_pending ?? false,
      categories: (e.employee_categories ?? [])
        .map((c: any) => c.category)
        .filter(Boolean),
      category_ids: (e.employee_categories ?? []).map((c: any) => c.category_id),
      enabled_service_ids: (e.employee_services ?? []).map((s: any) => s.service_id),
      employee_categories: undefined,
      employee_services: undefined,
      user: undefined,
    })) as Employee[];
  },

  /**
   * Reemplaza las categorías del empleado y sincroniza employee_services.
   * Se hace por RPC para que el admin no necesite escribir directamente
   * las tablas de servicios/categorías de otro empleado.
   */
  async updateCategories(employeeId: string, categoryIds: string[]): Promise<void> {
    const unique = [...new Set(categoryIds)];
    const { error } = await (supabase as any).rpc('replace_employee_categories', {
      p_employee_id: employeeId,
      p_category_ids: unique,
    });
    if (error) throw error;
  },

  async softDelete(id: string): Promise<void> {
    const authStore = useAuthStore();
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const token = authStore.session?.access_token;
    if (!token) throw new Error('No session available');

    const res = await fetch(`${supabaseUrl}/functions/v1/deactivate-team-member`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ employee_id: id }),
    });

    const result = await res.json();
    if (!res.ok || !result.success) {
      throw new Error(result.error || 'Error al eliminar el empleado');
    }
  },
};
