<template>
  <div class="service-directory">
    <!-- Module hero -->
    <header class="module-hero">
      <div class="module-hero__copy">
        <p class="module-hero__eyebrow">Ajustes</p>
        <h1 class="module-hero__title">Categorias</h1>
        <p class="module-hero__subtitle">
          Categorías con sus servicios y empleados que los ofrecen. Organiza tu catálogo y revisa qué falta asignar.
        </p>
      </div>
      <div class="module-hero__actions">
        <v-btn
          color="primary"
          variant="flat"
          class="new-category-btn"
          prepend-icon="mdi-plus"
          rounded="lg"
          @click="openCreateCategory"
        >
          Nueva Categoría
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          class="new-category-btn"
          prepend-icon="mdi-plus"
          rounded="lg"
          @click="openCreateService"
        >
          Nuevo Servicio
        </v-btn>
      </div>
    </header>

    <!-- Resumen -->
    <section class="summary-grid" aria-label="Resumen de categorías">
      <article class="summary-card">
        <span class="summary-card__icon"><v-icon size="20">mdi-shape-outline</v-icon></span>
        <div>
          <p class="summary-card__label">Categorías</p>
          <p class="summary-card__value">{{ totalCategories }}</p>
          <p class="summary-card__hint">{{ activeCategories }} activas</p>
        </div>
      </article>
      <article class="summary-card">
        <span class="summary-card__icon"><v-icon size="20">mdi-content-cut</v-icon></span>
        <div>
          <p class="summary-card__label">Servicios</p>
          <p class="summary-card__value">{{ totalServices }}</p>
          <p class="summary-card__hint">{{ inactiveServices }} inactivos</p>
        </div>
      </article>
      <article class="summary-card">
        <span class="summary-card__icon"><v-icon size="20">mdi-account-group-outline</v-icon></span>
        <div>
          <p class="summary-card__label">Empleados</p>
          <p class="summary-card__value">{{ assignedEmployees }}</p>
          <p class="summary-card__hint">ofreciendo servicios</p>
        </div>
      </article>
      <article class="summary-card" :class="{ 'summary-card--alert': servicesWithoutEmployees > 0 }">
        <span class="summary-card__icon"><v-icon size="20">mdi-alert-circle-outline</v-icon></span>
        <div>
          <p class="summary-card__label">Sin asignar</p>
          <p class="summary-card__value">{{ servicesWithoutEmployees }}</p>
          <p class="summary-card__hint">servicios sin empleados</p>
        </div>
      </article>
    </section>

    <!-- Filtros -->
    <v-card class="nexo-card filters-card mt-4">
      <div class="filters">
        <v-text-field
          v-model="search"
          label="Buscar servicio, empleado o categoría"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="comfortable"
          hide-details
          clearable
        />
        <button
          type="button"
          class="filter-toggle"
          :class="{ 'filter-toggle--active': showInactive }"
          :aria-pressed="showInactive"
          @click="showInactive = !showInactive"
        >
          <span class="filter-toggle__icon">
            <v-icon size="18">{{ showInactive ? 'mdi-eye-outline' : 'mdi-eye-off-outline' }}</v-icon>
          </span>
          <span class="filter-toggle__label">Mostrar inactivos</span>
          <span class="filter-toggle__switch" aria-hidden="true" />
        </button>
      </div>
    </v-card>

    <div v-if="loading" class="text-center pa-10">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div
      v-else-if="filteredCategories.length === 0"
      class="empty-state nexo-card mt-4"
    >
      <v-icon size="48" color="primary">mdi-shape-outline</v-icon>
      <p class="empty-state__title">No hay categorías ni servicios que coincidan</p>
      <p class="empty-state__desc">
        Ajusta la búsqueda o activa "Mostrar inactivos".
      </p>
    </div>

    <v-card
      v-for="cat in filteredCategories"
      v-else
      :key="cat.id"
      class="nexo-card category-card mt-4"
      :class="{ 'category-card--inactive': !cat.is_active }"
    >
      <header class="category-card__header">
        <span class="category-card__icon">
          <v-icon>{{ cat.icon || 'mdi-tag-outline' }}</v-icon>
        </span>
        <div class="flex-grow-1">
          <h2 class="category-card__title">
            {{ cat.name }}
            <span v-if="!cat.is_active" class="badge badge--muted">Inactiva</span>
          </h2>
          <p v-if="cat.description" class="category-card__desc">{{ cat.description }}</p>
        </div>
        <div class="category-card__counts">
          <v-chip size="small" variant="tonal">{{ cat.services.length }} servicios</v-chip>
          <v-chip size="small" variant="tonal">{{ uniqueEmployeeCount(cat.services) }} empleados</v-chip>
        </div>
        <div class="category-card__actions">
          <v-btn
            icon
            variant="text"
            size="small"
            color="primary"
            title="Editar categoría"
            @click="openEditCategory(cat)"
          >
            <v-icon size="18">mdi-pencil</v-icon>
          </v-btn>
          <v-btn
            icon
            variant="text"
            size="small"
            color="error"
            title="Eliminar categoría"
            @click="onDeleteCategory(cat)"
          >
            <v-icon size="18">mdi-delete-outline</v-icon>
          </v-btn>
        </div>
      </header>

      <div v-if="cat.services.length === 0" class="category-card__empty">
        <v-icon size="20">mdi-content-cut</v-icon>
        <span>Sin servicios en esta categoría</span>
        <v-btn
          variant="tonal"
          size="small"
          prepend-icon="mdi-plus"
          class="ml-auto"
          @click="openCreateService"
        >
          Nuevo Servicio
        </v-btn>
      </div>

      <div v-else class="service-list">
        <div
          v-for="svc in cat.services"
          :key="svc.id"
          class="service-row"
          :class="{ 'service-row--inactive': !svc.is_active }"
        >
          <span
            class="service-row__thumb"
            :style="{ '--service-color': svc.color || 'rgb(var(--v-theme-primary))' }"
          >
            <v-img v-if="svc.image_url" :src="svc.image_url" cover />
            <v-icon v-else size="18" color="white">mdi-content-cut</v-icon>
          </span>

          <div class="service-row__main">
            <div class="service-row__name">
              {{ svc.name }}
              <span v-if="!svc.is_active" class="badge badge--muted">Inactivo</span>
              <span v-if="svc.requires_approval" class="badge">Requiere aprobación</span>
            </div>
            <div class="service-row__meta">
              {{ svc.duration_minutes }} min · {{ formatPrice(svc.price, svc.currency) }}
              <template v-if="svc.max_participants > 1"> · {{ svc.max_participants }} personas</template>
            </div>
          </div>

          <v-select
            :model-value="employeeIdsForService(svc.id)"
            :items="employeeOptions"
            item-title="title"
            item-value="value"
            label="Empleados que ofrecen"
            placeholder="Sin empleados asignados"
            multiple
            chips
            closable-chips
            density="comfortable"
            hide-details
            :loading="isServiceEmployeeUpdating(svc.id)"
            :disabled="isServiceEmployeeUpdating(svc.id)"
            class="service-row__employees service-row__employee-select"
            @update:model-value="(value) => setEmployeesForService(svc.id, (value as string[]) ?? [])"
          >
            <template #no-data>
              <v-list-item title="No hay empleados activos" />
            </template>
          </v-select>

          <div class="service-row__actions">
            <v-btn
              icon
              variant="text"
              size="small"
              color="primary"
              title="Editar servicio"
              @click="openEditService(svc)"
            >
              <v-icon size="18">mdi-pencil</v-icon>
            </v-btn>
            <v-btn
              icon
              variant="text"
              size="small"
              color="error"
              title="Eliminar servicio"
              @click="onDeleteService(svc)"
            >
              <v-icon size="18">mdi-delete-outline</v-icon>
            </v-btn>
          </div>
        </div>
      </div>
    </v-card>

    <!-- Gestión de categorías -->
    <CategoryForm
      :visible="showCategoryForm"
      :category="editingCategory"
      @close="closeCategoryForm"
      @save="onSaveCategory"
    />

    <!-- Gestión de servicios -->
    <ServiceForm
      :visible="showServiceForm"
      :service="editingService"
      @close="closeServiceForm"
      @save="onSaveService"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import CategoryForm from '@/modules/appointments/components/CategoryForm.vue';
import ServiceForm from '@/modules/appointments/components/ServiceForm.vue';
import { useServiceStore } from '@/modules/appointments/stores/service.store';
import { useServiceCategoryStore } from '@/modules/appointments/stores/service-category.store';
import { useEmployeeStore } from '@/modules/appointments/stores/employee.store';
import { useConfirm } from '@/shared/composables/useConfirm';
import { useNotification } from '@/shared/composables/useNotification';
import type { Service, CreateServiceDTO } from '@/modules/appointments/types/service.types';
import type { Employee } from '@/modules/appointments/types/employee.types';
import type {
  ServiceCategory,
  CreateServiceCategoryDTO,
} from '@/modules/appointments/types/service-category.types';

const serviceStore = useServiceStore();
const categoryStore = useServiceCategoryStore();
const employeeStore = useEmployeeStore();
const notification = useNotification();
const { confirm } = useConfirm();

const loading = ref(true);
const search = ref('');
const showInactive = ref(false);

/* Gestión de categorías */
const showCategoryForm = ref(false);
const editingCategory = ref<ServiceCategory | null>(null);

function openCreateCategory() {
  editingCategory.value = null;
  showCategoryForm.value = true;
}

function openEditCategory(category: ServiceCategory) {
  editingCategory.value = category;
  showCategoryForm.value = true;
}

function closeCategoryForm() {
  showCategoryForm.value = false;
  editingCategory.value = null;
}

async function onSaveCategory(dto: CreateServiceCategoryDTO) {
  try {
    if (editingCategory.value) {
      await categoryStore.updateCategory(editingCategory.value.id, dto);
      notification.success('Categoría actualizada');
    } else {
      await categoryStore.createCategory(dto);
      notification.success('Categoría creada');
    }
    closeCategoryForm();
  } catch {
    notification.error('Error al guardar categoría');
  }
}

async function onDeleteCategory(category: ServiceCategory) {
  const ok = await confirm(`¿Eliminar la categoría "${category.name}"?`, 'Eliminar Categoría', {
    danger: true,
    confirmText: 'Eliminar',
  });
  if (!ok) return;
  try {
    await categoryStore.deleteCategory(category.id);
    notification.success('Categoría eliminada');
  } catch {
    notification.error('Error al eliminar categoría');
  }
}

/* Gestión de servicios */
const showServiceForm = ref(false);
const editingService = ref<Service | null>(null);

function openCreateService() {
  editingService.value = null;
  showServiceForm.value = true;
}

function openEditService(service: Service) {
  editingService.value = service;
  showServiceForm.value = true;
}

function closeServiceForm() {
  showServiceForm.value = false;
  editingService.value = null;
}

async function onSaveService(dto: CreateServiceDTO) {
  try {
    if (editingService.value) {
      await serviceStore.updateService(editingService.value.id, dto);
      notification.success('Servicio actualizado');
    } else {
      await serviceStore.createService(dto);
      notification.success('Servicio creado');
    }
    closeServiceForm();
  } catch {
    notification.error('Error al guardar servicio');
  }
}

async function onDeleteService(service: Service) {
  const ok = await confirm(
    `¿Eliminar el servicio "${service.name}"? Dejará de estar disponible para todos los empleados.`,
    'Eliminar Servicio',
    { danger: true, confirmText: 'Eliminar' },
  );
  if (!ok) return;
  try {
    await serviceStore.deleteService(service.id);
    notification.success('Servicio eliminado');
  } catch {
    notification.error('Error al eliminar servicio');
  }
}

/* Empleados por servicio */
const employeeOptions = computed(() =>
  activeEmployees.value.map((e) => ({ value: e.id, title: fullName(e) })),
);

function employeeIdsForService(serviceId: string): string[] {
  return employeesForService(serviceId).map((e) => e.id);
}

const updatingServiceEmployees = ref<Set<string>>(new Set());

function isServiceEmployeeUpdating(serviceId: string): boolean {
  return updatingServiceEmployees.value.has(serviceId);
}

async function setEmployeesForService(serviceId: string, selectedEmployeeIds: string[]) {
  if (isServiceEmployeeUpdating(serviceId)) return;

  const currentIds = new Set(employeeIdsForService(serviceId));
  const nextIds = new Set(selectedEmployeeIds);
  const toEnable = [...nextIds].filter((id) => !currentIds.has(id));
  const toDisable = [...currentIds].filter((id) => !nextIds.has(id));
  if (toEnable.length === 0 && toDisable.length === 0) return;

  const pending = new Set(updatingServiceEmployees.value);
  pending.add(serviceId);
  updatingServiceEmployees.value = pending;

  try {
    await Promise.all([
      ...toEnable.map((employeeId) => employeeStore.setEmployeeServiceEnabled(employeeId, serviceId, true)),
      ...toDisable.map((employeeId) => employeeStore.setEmployeeServiceEnabled(employeeId, serviceId, false)),
    ]);
    await employeeStore.fetchEmployeesWithRoles();
    notification.success('Empleados del servicio actualizados');
  } catch {
    await employeeStore.fetchEmployeesWithRoles().catch(() => undefined);
    notification.error('Error al actualizar empleados del servicio');
  } finally {
    const next = new Set(updatingServiceEmployees.value);
    next.delete(serviceId);
    updatingServiceEmployees.value = next;
  }
}

onMounted(async () => {
  try {
    await Promise.all([
      categoryStore.fetchCategories(),
      serviceStore.fetchServices(),
      employeeStore.fetchEmployeesWithRoles(),
    ]);
  } finally {
    loading.value = false;
  }
});

const activeEmployees = computed(() => employeeStore.employees.filter((e) => e.is_active));

/* Resumen */
const totalCategories = computed(() => categoryStore.categories.length);
const activeCategories = computed(() => categoryStore.categories.filter((c) => c.is_active).length);
const totalServices = computed(() => serviceStore.services.length);
const inactiveServices = computed(() => serviceStore.services.filter((s) => !s.is_active).length);
const servicesWithoutEmployees = computed(
  () => serviceStore.services.filter((s) => employeesForService(s.id).length === 0).length,
);
const assignedEmployees = computed(() => uniqueEmployeeCount(serviceStore.services));

function employeesForService(serviceId: string): Employee[] {
  return activeEmployees.value
    .filter((e) => (e.enabled_service_ids ?? []).includes(serviceId))
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));
}

function fullName(e: Employee): string {
  return `${e.first_name ?? ''} ${e.last_name ?? ''}`.trim();
}

function formatPrice(centavos: number, currency = 'CUP'): string {
  return `$${(centavos / 100).toFixed(2)} ${currency}`;
}

function uniqueEmployeeCount(services: Service[]): number {
  const ids = new Set<string>();
  for (const svc of services) {
    for (const emp of employeesForService(svc.id)) ids.add(emp.id);
  }
  return ids.size;
}

const normalizedSearch = computed(() => (search.value ?? '').trim().toLowerCase());

const filteredCategories = computed(() => {
  const q = normalizedSearch.value;
  const cats = [...categoryStore.categories].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name),
  );

  return cats
    .filter((cat) => (showInactive.value ? true : cat.is_active))
    .map((cat) => {
      let services = serviceStore.services
        .filter((s) => s.category_id === cat.id)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name));

      if (!showInactive.value) services = services.filter((s) => s.is_active);

      if (q) {
        const categoryMatch = cat.name.toLowerCase().includes(q);
        services = services.filter((s) => {
          if (categoryMatch) return true;
          if (s.name.toLowerCase().includes(q)) return true;
          return employeesForService(s.id).some((e) => fullName(e).toLowerCase().includes(q));
        });
      }

      return { ...cat, services };
    })
    .filter((cat) => {
      if (!q) return true; // mostrar categorías vacías cuando no se busca
      if (cat.services.length > 0) return true;
      return cat.name.toLowerCase().includes(q);
    });
});
</script>

<style scoped lang="scss">
.service-directory {
  max-width: 1080px;
  margin-inline: auto;
  padding-bottom: 48px;
}

/* Module hero */
.module-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding: 8px 0 24px;
  border-bottom: 1px solid rgb(var(--v-border));
  margin-bottom: 24px;
}

.module-hero__copy {
  min-width: 0;
  flex: 1 1 360px;
}

.module-hero__eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
  margin: 0 0 6px;
}

.module-hero__title {
  font-size: 30px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  margin: 0;
}

.module-hero__subtitle {
  font-size: 14px;
  color: var(--text-muted);
  margin: 8px 0 0;
  max-width: 560px;
  line-height: 1.5;
}

.module-hero__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

/* Summary */
.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 24px;
}

.summary-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
  transition: border-color 0.12s ease;
}

.summary-card:hover {
  border-color: rgb(var(--v-border-strong));
}

.summary-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  border-radius: 12px;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 12%, transparent);
  color: rgb(var(--v-theme-primary));
}

.summary-card__label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin: 0;
}

.summary-card__value {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 2px 0 0;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.summary-card__hint {
  font-size: 11px;
  color: var(--text-muted);
  margin: 4px 0 0;
}

.summary-card--alert .summary-card__icon {
  background: rgb(var(--v-theme-warning), 0.12);
  color: rgb(var(--v-theme-warning));
}

/* Filters */
.filters-card {
  padding: 16px 20px;
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
}

.filters {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.filters :deep(.v-text-field) {
  flex: 1 1 320px;
}

/* Filter toggle (Mostrar inactivos) */
.filter-toggle {
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  flex: 0 0 auto;
  padding: 8px 12px 8px 14px;
  border-radius: 12px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
  color: var(--text-primary);
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  transition:
    border-color 0.12s ease,
    background 0.12s ease,
    color 0.12s ease;
}

.filter-toggle:hover {
  border-color: rgb(var(--v-border-strong));
  background: rgb(var(--v-theme-on-surface), 0.03);
}

.filter-toggle:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.filter-toggle__icon {
  display: inline-flex;
  align-items: center;
  color: var(--text-muted);
}

.filter-toggle__label {
  white-space: nowrap;
}

.filter-toggle__switch {
  position: relative;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.18);
  margin-left: 4px;
  transition: background 0.16s ease;
}

.filter-toggle__switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  transition: transform 0.16s ease;
}

.filter-toggle--active {
  border-color: color-mix(in srgb, rgb(var(--v-theme-primary)) 50%, transparent);
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 10%, transparent);
}

.filter-toggle--active .filter-toggle__icon {
  color: rgb(var(--v-theme-primary));
}

.filter-toggle--active .filter-toggle__switch {
  background: rgb(var(--v-theme-primary));
}

.filter-toggle--active .filter-toggle__switch::after {
  transform: translateX(16px);
}

/* Module hero actions */
.new-category-btn {
  min-height: 46px;
  padding-inline: 20px;
  border-radius: 12px;
  font-weight: 600;
  letter-spacing: -0.01em;
  text-transform: none;
  transition:
    transform 0.12s ease,
    filter 0.12s ease,
    box-shadow 0.12s ease;
}

.new-category-btn:hover {
  filter: brightness(1.04);
  box-shadow: 0 6px 18px color-mix(in srgb, rgb(var(--v-theme-primary)) 28%, transparent);
}

.new-category-btn:active {
  transform: translateY(1px);
}

.new-category-btn :deep(.v-icon) {
  margin-inline-end: 2px;
}

/* Empty */
.empty-state {
  text-align: center;
  padding: 56px 24px;
  color: var(--text-muted);
  border-style: dashed;
}

.empty-state__title {
  font-weight: 600;
  color: var(--text-primary);
  margin: 12px 0 4px;
}

.empty-state__desc {
  font-size: 12px;
  margin: 0;
}

/* Category card */
.category-card {
  padding: 24px;
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
  transition: border-color 0.12s ease, box-shadow 0.12s ease;
}

.category-card:hover {
  border-color: rgb(var(--v-border-strong));
  box-shadow: 0 4px 16px var(--overlay-shadow);
}

.category-card--inactive {
  border-style: dashed;
}

.category-card--inactive .category-card__title {
  color: var(--text-muted);
}

.category-card__header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.category-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border-radius: 10px;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 12%, transparent);
  color: rgb(var(--v-theme-primary));
}

.category-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  color: var(--text-primary);
}

.category-card__desc {
  font-size: 12px;
  color: var(--text-muted);
  margin: 4px 0 0;
  line-height: 1.4;
}

.category-card__counts {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.category-card__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.category-card__empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  border: 1px dashed rgb(var(--v-border));
  color: var(--text-muted);
  font-size: 12px;
}

/* Service list */
.service-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.service-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
  transition: border-color 0.12s ease, background 0.12s ease;
}

.service-row:hover {
  border-color: rgb(var(--v-border-strong));
  background: rgb(var(--v-theme-on-surface), 0.03);
}

.service-row--inactive {
  opacity: 0.55;
}

.service-row__thumb {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  flex-shrink: 0;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--service-color, rgb(var(--v-theme-primary)));
  border: 1px solid rgb(var(--v-border));
}

.service-row__thumb :deep(.v-img) {
  width: 100%;
  height: 100%;
}

.service-row__main {
  min-width: 0;
}

.service-row__name {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.service-row__meta {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 3px;
}

/* Badges */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 14%, transparent);
  color: rgb(var(--v-theme-primary));
}

.badge--muted {
  background: rgb(var(--v-theme-on-surface), 0.08);
  color: var(--text-muted);
}

/* Employees */
.service-row__employees {
  min-width: 0;
  grid-column: 1 / -1;
}

.service-row__employee-select :deep(.v-chip) {
  border-radius: 999px;
}

.service-row__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

@media (max-width: 900px) {
  .summary-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .summary-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .service-row {
    grid-template-columns: auto 1fr;
  }
  .service-row__employees {
    grid-column: 1 / -1;
  }
}
</style>
