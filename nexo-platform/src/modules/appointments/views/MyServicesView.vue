<template>
  <div class="my-services">
    <PageHeader
      title="Mis Servicios"
      subtitle="Elige qué servicios ofreces dentro de tus categorías"
    >
      <template #actions>
        <v-btn
          class="my-services__new-btn"
          color="primary"
          :disabled="!myCategories.length"
          @click="openCreate"
        >
          <v-icon start>mdi-plus</v-icon>
          Nuevo Servicio
        </v-btn>
      </template>
    </PageHeader>

    <!-- Cargando -->
    <div v-if="loading" class="my-services-grid" aria-hidden="true">
      <v-skeleton-loader
        v-for="i in 6"
        :key="i"
        type="image, article"
        boilerplate
        class="my-services-grid__skeleton"
      />
    </div>

    <!-- Sin categorías asignadas -->
    <EmptyState
      v-else-if="!myCategories.length"
      icon="mdi-shape-outline"
      title="Aún no tienes categorías asignadas"
      description="El administrador de tu negocio te asignará categorías desde Empleados; los servicios que cree dentro de ellas aparecerán aquí para que los ofrezcas."
    />

    <template v-else>
      <!-- Resumen de la oferta -->
      <div v-if="myServices.length" class="my-services-summary">
        <div class="my-services-summary__row">
          <span class="my-services-summary__icon">
            <v-icon size="22">mdi-content-cut</v-icon>
          </span>
          <div class="flex-grow-1 min-width-0">
            <div class="my-services-summary__title">Tu oferta</div>
            <div class="my-services-summary__detail">
              Ofreces
              <strong>{{ offeredCount }}</strong>
              de {{ myServices.length }} {{ myServices.length === 1 ? 'servicio' : 'servicios' }} en
              {{ myCategories.length }}
              {{ myCategories.length === 1 ? 'categoría' : 'categorías' }}
            </div>
          </div>
          <div class="my-services-summary__stat">
            <span class="my-services-summary__percent font-numeric"> {{ offerProgress }}% </span>
            <span class="my-services-summary__percent-label">activo</span>
          </div>
        </div>
        <v-progress-linear
          :model-value="offerProgress"
          color="primary"
          height="8"
          rounded
          class="my-services-summary__bar"
        />
        <p v-if="offerProgress < 100" class="my-services-summary__hint mb-0">
          Te {{ myServices.length - offeredCount === 1 ? 'falta' : 'faltan' }}
          {{ myServices.length - offeredCount }}
          {{ myServices.length - offeredCount === 1 ? 'servicio' : 'servicios' }}
          por activar.
        </p>
      </div>

      <!-- Servicios agrupados por categoría -->
      <section v-for="cat in myCategories" :key="cat.id" class="my-services-category">
        <div class="my-services-category__header">
          <span class="my-services-category__icon">
            <v-icon size="20">{{ cat.icon || 'mdi-tag-outline' }}</v-icon>
          </span>
          <div class="min-width-0 flex-grow-1">
            <h2 class="my-services-category__title text-truncate">
              {{ cat.name }}
            </h2>
            <p class="my-services-category__summary mb-0">
              {{ categorySummary(cat.id) }}
            </p>
          </div>
          <span
            v-if="servicesInCategory(cat.id).length"
            class="my-services-category__count font-numeric"
          >
            {{ categoryOfferedCount(cat.id) }}/{{ servicesInCategory(cat.id).length }}
            activos
          </span>
        </div>

        <div v-if="servicesInCategory(cat.id).length" class="my-services-grid">
          <ServiceCard
            v-for="svc in servicesInCategory(cat.id)"
            :key="svc.id"
            :service="svc"
            :show-actions="true"
            class="my-service-card"
            :class="{ 'my-service-card--not-offered': !isEnabled(svc) }"
            @select="openEdit"
            @edit="openEdit"
            @delete="onDelete"
          >
            <template #footer>
              <div
                class="my-service-card__footer"
                :class="{ 'is-offered': isEnabled(svc) }"
                @click.stop
              >
                <span class="my-service-card__status">
                  <span class="my-service-card__status-dot" />
                  {{ isEnabled(svc) ? 'Lo ofrezco' : 'No lo ofrezco' }}
                </span>
                <v-switch
                  :model-value="isEnabled(svc)"
                  color="primary"
                  density="compact"
                  hide-details
                  :aria-label="`${isEnabled(svc) ? 'Dejar de ofrecer' : 'Ofrecer'} ${svc.name}`"
                  :loading="togglingServiceId === svc.id"
                  @update:model-value="onToggle(svc, $event === true)"
                />
              </div>
            </template>
          </ServiceCard>
        </div>

        <div v-else class="my-services-empty">
          <span class="my-services-empty__icon">
            <v-icon size="20">mdi-content-cut</v-icon>
          </span>
          <span>Sin servicios en esta categoría aún</span>
        </div>
      </section>
    </template>

    <ServiceForm
      :visible="showForm"
      :service="editingService"
      :allowed-category-ids="myCategoryIds"
      @close="closeForm"
      @save="onSave"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import PageHeader from '@/shared/components/PageHeader.vue';
import EmptyState from '@/shared/components/EmptyState.vue';
import { useNotification } from '@/shared/composables/useNotification';
import { useConfirm } from '@/shared/composables/useConfirm';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useServiceCategoryStore } from '../stores/service-category.store';
import { useServiceStore } from '../stores/service.store';
import { useEmployeeStore } from '../stores/employee.store';
import { employeeRepository } from '../repositories/employee.repository';
import ServiceForm from '../components/ServiceForm.vue';
import ServiceCard from '../components/ServiceCard.vue';
import type { Service, CreateServiceDTO } from '../types/service.types';
import type { Employee } from '../types/employee.types';

const authStore = useAuthStore();
const categoryStore = useServiceCategoryStore();
const serviceStore = useServiceStore();
const employeeStore = useEmployeeStore();
const notification = useNotification();
const { confirm } = useConfirm();

const loading = ref(true);
const showForm = ref(false);
const editingService = ref<Service | null>(null);
const myEmployee = ref<Employee | null>(null);
const togglingServiceId = ref<string | null>(null);

// Categorías asignadas por el admin al empleado (nuevo modelo)
const myCategories = ref<NonNullable<Employee['categories']>>([]);
const myCategoryIds = computed(() => myCategories.value.map((c) => c.id));

// Servicios del tenant que pertenecen a las categorías del empleado
const myServices = computed(() => {
  if (!myCategoryIds.value.length) return [];
  const ids = new Set(myCategoryIds.value);
  return serviceStore.services.filter((s) => ids.has(s.category_id));
});

// Servicios que actualmente marco como "lo ofrezco"
const enabledServiceIds = ref<Set<string>>(new Set());

const offeredCount = computed(
  () => myServices.value.filter((s) => enabledServiceIds.value.has(s.id)).length,
);

const offerProgress = computed(() =>
  myServices.value.length ? Math.round((offeredCount.value / myServices.value.length) * 100) : 0,
);

function servicesInCategory(categoryId: string) {
  return myServices.value.filter((s) => s.category_id === categoryId);
}

function categoryOfferedCount(categoryId: string): number {
  return servicesInCategory(categoryId).filter((s) => enabledServiceIds.value.has(s.id)).length;
}

function categorySummary(categoryId: string): string {
  const services = servicesInCategory(categoryId);
  if (!services.length) return 'Sin servicios';
  const label = services.length === 1 ? 'servicio' : 'servicios';
  return `${services.length} ${label} · ${categoryOfferedCount(categoryId)} que ofreces`;
}

function isEnabled(service: Service) {
  return enabledServiceIds.value.has(service.id);
}

onMounted(async () => {
  loading.value = true;
  const userId = authStore.user?.id;
  if (!userId) return;

  await employeeStore.fetchEmployees();
  myEmployee.value = employeeStore.employees.find((e) => e.user_id === userId) ?? null;

  await Promise.all([categoryStore.fetchCategories(), serviceStore.fetchServices()]);

  if (myEmployee.value) {
    const [cats, performed] = await Promise.all([
      employeeRepository.getCategoriesByEmployee(myEmployee.value.id),
      employeeRepository.getServicesByEmployee(myEmployee.value.id),
    ]);
    myCategories.value = cats ?? [];
    enabledServiceIds.value = new Set(performed.map((s) => s.id));
  } else {
    myCategories.value = [];
  }
  loading.value = false;
});

async function onToggle(service: Service, value: boolean) {
  if (!myEmployee.value) return;
  togglingServiceId.value = service.id;
  try {
    await employeeStore.setServiceEnabled(myEmployee.value.id, service.id, value);
    const next = new Set(enabledServiceIds.value);
    if (value) next.add(service.id);
    else next.delete(service.id);
    enabledServiceIds.value = next;
    notification.success(
      value ? 'Ahora ofreces este servicio' : 'Dejaste de ofrecer este servicio',
    );
  } catch {
    notification.error('Error al actualizar el servicio');
  } finally {
    togglingServiceId.value = null;
  }
}

function openCreate() {
  editingService.value = null;
  showForm.value = true;
}

function openEdit(service: Service) {
  editingService.value = service;
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  editingService.value = null;
}

async function onSave(dto: CreateServiceDTO) {
  if (!myEmployee.value) return;
  try {
    if (editingService.value) {
      await serviceStore.updateService(editingService.value.id, dto);
      notification.success('Servicio actualizado');
    } else {
      // Servicio propio: queda vinculado automáticamente a mi oferta
      const created = await serviceStore.createService(dto);
      await employeeStore.setServiceEnabled(myEmployee.value.id, created.id, true);
      enabledServiceIds.value = new Set([...enabledServiceIds.value, created.id]);
      notification.success('Servicio creado y disponible para tus citas');
    }
    await serviceStore.fetchServices();
    closeForm();
  } catch {
    notification.error('Error al guardar servicio');
  }
}

async function onDelete(service: Service) {
  const ok = await confirm(
    `¿Eliminar el servicio "${service.name}"? Dejará de estar disponible para todos los empleados.`,
    'Eliminar Servicio',
    { danger: true, confirmText: 'Eliminar' },
  );
  if (!ok) return;
  try {
    await serviceStore.deleteService(service.id);
    enabledServiceIds.value = new Set(
      [...enabledServiceIds.value].filter((id) => id !== service.id),
    );
    notification.success('Servicio eliminado');
  } catch {
    notification.error('Error al eliminar servicio');
  }
}
</script>

<style scoped>
.my-services__new-btn {
  height: 42px;
  padding-inline: 18px;
  border-radius: 12px;
  font-weight: 600;
  letter-spacing: -0.01em;
  box-shadow: 0 8px 20px -8px rgba(var(--v-theme-primary), 0.55);
}

/* --- Resumen de la oferta --- */
.my-services-summary {
  position: relative;
  overflow: hidden;
  padding: 22px 24px 20px;
  margin-bottom: 8px;
  border: 1px solid rgba(var(--v-theme-primary), 0.22);
  border-radius: 20px;
  background:
    radial-gradient(420px circle at 0% 0%, rgba(var(--v-theme-primary), 0.1), transparent 65%),
    rgb(var(--v-theme-surface));
  box-shadow: 0 1px 2px rgba(29, 29, 29, 0.04);
}

.my-services-summary__row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.my-services-summary__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 14px;
  background-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  box-shadow: 0 10px 20px -8px rgba(var(--v-theme-primary), 0.6);
}

.my-services-summary__title {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.015em;
  line-height: 1.3;
  color: var(--text-primary);
}

.my-services-summary__detail {
  margin-top: 2px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-muted);
}

.my-services-summary__detail strong {
  font-weight: 700;
  color: var(--text-primary);
}

.my-services-summary__stat {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
  line-height: 1.1;
}

.my-services-summary__percent {
  font-size: 30px;
  font-weight: 750;
  letter-spacing: -0.03em;
  color: rgb(var(--v-theme-primary));
}

.my-services-summary__percent-label {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--text-faint);
}

.my-services-summary__bar {
  margin-top: 18px;
  background-color: rgb(var(--v-theme-surface-variant));
}

.my-services-summary__hint {
  margin-top: 10px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-muted);
}

/* --- Secciones por categoría --- */
.my-services-category {
  margin-top: 38px;
}

.my-services-category__header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 18px;
}

.my-services-category__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  flex-shrink: 0;
  border-radius: 14px;
  background-color: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
}

.my-services-category__title {
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 1.3;
  color: var(--text-primary);
}

.my-services-category__summary {
  margin-top: 1px;
  font-size: 13px;
  color: var(--text-muted);
}

.my-services-category__count {
  flex-shrink: 0;
  padding: 6px 12px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 999px;
  background-color: rgb(var(--v-theme-surface));
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  white-space: nowrap;
}

/* --- Rejilla de tarjetas --- */
.my-services-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
}

.my-services-grid__skeleton {
  border-radius: 20px;
  overflow: hidden;
}

@media (min-width: 600px) {
  .my-services-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 960px) {
  .my-services-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1920px) {
  .my-services-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .my-services-summary {
    padding: 18px;
  }

  .my-services-summary__percent {
    font-size: 24px;
  }

  .my-services-category__count {
    display: none;
  }
}

/* --- Estado vacío de categoría --- */
.my-services-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 120px;
  padding: 24px 16px;
  border: 1px dashed rgb(var(--v-border-strong));
  border-radius: 20px;
  background-color: rgb(var(--v-theme-surface-bright));
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 500;
  text-align: center;
}

.my-services-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background-color: rgb(var(--v-theme-surface-variant));
  color: var(--text-muted);
}

/* --- Footer de activación dentro de la tarjeta --- */
.my-service-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid rgb(var(--v-border));
}

.my-service-card__status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--text-muted);
}

.my-service-card__status-dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
  background-color: rgb(var(--v-border-stronger));
  transition: background-color 0.2s ease;
}

.my-service-card__footer.is-offered .my-service-card__status {
  color: var(--text-primary);
}

.my-service-card__footer.is-offered .my-service-card__status-dot {
  background-color: rgb(var(--v-theme-success));
  box-shadow: 0 0 0 3px rgba(var(--v-theme-success), 0.16);
}

/* Estado «no lo ofrezco»: portada atenuada, el texto queda legible */
.my-service-card :deep(.service-card__cover) {
  transition:
    opacity 0.22s ease,
    filter 0.22s ease;
}

.my-service-card--not-offered {
  background-color: rgb(var(--v-theme-surface-bright));
}

.my-service-card--not-offered :deep(.service-card__cover) {
  opacity: 0.45;
  filter: saturate(0.25);
}

.my-service-card--not-offered :deep(.service-card__title) {
  color: var(--text-muted);
}

.my-service-card--not-offered :deep(.service-card__price) {
  color: var(--text-muted);
}

.my-service-card--not-offered :deep(.service-card__duration) {
  background-color: transparent;
  border: 1px solid rgb(var(--v-border));
}

.min-width-0 {
  min-width: 0;
}
</style>
