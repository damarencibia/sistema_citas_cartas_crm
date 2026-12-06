<template>
  <div class="services-tab">
    <!-- Cargando -->
    <v-row v-if="serviceStore.loading">
      <v-col
        v-for="i in 6"
        :key="i"
        cols="12"
        sm="6"
        md="4"
        xl="3"
      >
        <v-skeleton-loader type="image, article" boilerplate />
      </v-col>
    </v-row>

    <!-- Sin servicios -->
    <EmptyState
      v-else-if="serviceStore.services.length === 0"
      icon="mdi-content-cut"
      title="No hay servicios configurados"
      description="Crea tu primer servicio para empezar a ofrecerlo en las reservas de tu negocio."
    >
      <template #actions>
        <v-btn color="primary" variant="flat" @click="openCreate">
          <v-icon start>mdi-plus</v-icon>
          Crear Primer Servicio
        </v-btn>
      </template>
    </EmptyState>

    <template v-else>
      <!-- Barra de herramientas -->
      <div class="services-tab__toolbar mb-2">
        <v-text-field
          v-model="search"
          prepend-inner-icon="mdi-magnify"
          label="Buscar servicio"
          placeholder="Corte, manicura, masaje…"
          clearable
          hide-details
          class="services-tab__search"
        />
        <v-select
          v-model="filterCategory"
          :items="categoryOptions"
          item-title="text"
          item-value="value"
          label="Filtrar por categoría"
          clearable
          hide-details
          class="services-tab__filter"
        />
      </div>

      <p class="services-tab__count text-caption text-medium-emphasis mb-4">
        {{ filteredServices.length }}
        {{ filteredServices.length === 1 ? 'servicio' : 'servicios' }}
        <template v-if="hasActiveFilters"> de {{ serviceStore.services.length }} </template>
      </p>

      <!-- Sin resultados para los filtros -->
      <EmptyState
        v-if="filteredServices.length === 0"
        icon="mdi-magnify-close"
        title="Sin resultados"
        :description="noResultsText"
      >
        <template #actions>
          <v-btn variant="tonal" @click="clearFilters">
            <v-icon start>mdi-filter-remove-outline</v-icon>
            Limpiar filtros
          </v-btn>
        </template>
      </EmptyState>

      <v-row v-else>
        <v-col
          v-for="service in filteredServices"
          :key="service.id"
          cols="12"
          sm="6"
          md="4"
          xl="3"
        >
          <ServiceCard
            :service="service"
            :show-actions="true"
            @select="openEdit"
            @edit="openEdit"
            @delete="onDelete"
          />
        </v-col>
      </v-row>
    </template>

    <ServiceForm
      :visible="showForm"
      :service="editingService"
      @close="closeForm"
      @save="onSave"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useNotification } from '@/shared/composables/useNotification';
import { useConfirm } from '@/shared/composables/useConfirm';
import EmptyState from '@/shared/components/EmptyState.vue';
import { useServiceStore } from '../stores/service.store';
import { useServiceCategoryStore } from '../stores/service-category.store';
import ServiceCard from '../components/ServiceCard.vue';
import ServiceForm from '../components/ServiceForm.vue';
import type { Service, CreateServiceDTO } from '../types/service.types';

const serviceStore = useServiceStore();
const categoryStore = useServiceCategoryStore();
const notification = useNotification();
const { confirm } = useConfirm();

const showForm = ref(false);
const editingService = ref<Service | null>(null);
const filterCategory = ref<string | null>(null);
const search = ref('');

const hasActiveFilters = computed(() => !!search.value || !!filterCategory.value);

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '');
}

const filteredServices = computed(() => {
  let result = serviceStore.services;
  if (filterCategory.value) {
    result = result.filter((s) => s.category_id === filterCategory.value);
  }
  const term = normalize(search.value.trim());
  if (term) {
    result = result.filter((s) =>
      [s.name, s.category_name ?? '', s.description ?? ''].some((field) =>
        normalize(field).includes(term),
      ),
    );
  }
  return result;
});

const noResultsText = computed(() => {
  const term = search.value.trim();
  return term
    ? `No encontramos servicios que coincidan con "${term}". Prueba con otro término.`
    : 'No hay servicios en esta categoría.';
});

function clearFilters() {
  search.value = '';
  filterCategory.value = null;
}

const categoryOptions = computed(() =>
  categoryStore.activeCategories.map((c) => ({
    value: c.id,
    text: c.name,
  })),
);

onMounted(() => {
  Promise.all([serviceStore.fetchServices(), categoryStore.fetchCategories()]);
});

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
  try {
    if (editingService.value) {
      await serviceStore.updateService(editingService.value.id, dto);
      notification.success('Servicio actualizado');
    } else {
      await serviceStore.createService(dto);
      notification.success('Servicio creado');
    }
    closeForm();
  } catch {
    notification.error('Error al guardar servicio');
  }
}

async function onDelete(service: Service) {
  const ok = await confirm(`¿Eliminar el servicio "${service.name}"?`, 'Eliminar Servicio', {
    danger: true,
    confirmText: 'Eliminar',
  });
  if (!ok) return;
  try {
    await serviceStore.deleteService(service.id);
    notification.success('Servicio eliminado');
  } catch {
    notification.error('Error al eliminar servicio');
  }
}

defineExpose({ openCreate });
</script>

<style scoped>
.services-tab__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.services-tab__search {
  flex: 1 1 280px;
}

.services-tab__filter {
  flex: 1 1 220px;
}

@media (min-width: 960px) {
  .services-tab__search {
    flex-basis: 360px;
  }

  .services-tab__filter {
    flex: 0 1 300px;
  }
}
</style>
