<template>
  <div class="service-step">
    <div v-if="loading" class="service-step__loading">
      <v-skeleton-loader
        v-for="i in 4"
        :key="i"
        type="list-item-avatar-two-line"
        class="mb-2 rounded-lg"
      />
    </div>

    <template v-else>
      <v-text-field
        v-if="total > 5"
        v-model="query"
        prepend-inner-icon="mdi-magnify"
        label="Buscar servicio"
        variant="outlined"
        density="comfortable"
        hide-details
        clearable
        class="mb-4"
      />

      <div
        v-if="groups.length > 1"
        class="service-step__chips"
        role="group"
        aria-label="Filtrar por categoría"
      >
        <button
          type="button"
          class="service-chip"
          :class="{ 'is-active': category === '__all__' }"
          @click="category = '__all__'"
        >
          Todos
        </button>
        <button
          v-for="group in groups"
          :key="group.name"
          type="button"
          class="service-chip"
          :class="{ 'is-active': category === group.name }"
          @click="category = group.name"
        >
          {{ group.name }}
        </button>
      </div>

      <div v-if="!filteredGroups.length" class="service-step__empty">
        <v-icon size="38" color="medium-emphasis">
          {{ total ? 'mdi-magnify-close' : 'mdi-calendar-remove-outline' }}
        </v-icon>
        <p>
          {{
            total
              ? 'No hay servicios que coincidan con tu búsqueda.'
              : 'Este negocio todavía no tiene servicios disponibles para reservar.'
          }}
        </p>
      </div>

      <template v-for="group in filteredGroups" :key="group.name">
        <h3 v-if="showGroupTitles" class="service-step__group">{{ group.name }}</h3>

        <button
          v-for="service in group.services"
          :key="service.id"
          type="button"
          class="service-card"
          :class="{ 'is-selected': selectedId === service.id }"
          :aria-pressed="selectedId === service.id"
          @click="emit('select', service)"
        >
          <span class="service-card__tile" :style="{ backgroundColor: service.color }">
            <img
              v-if="service.image_url"
              :src="service.image_url"
              alt=""
              class="service-card__img"
            >
            <v-icon v-else size="22" color="white">mdi-spa</v-icon>
          </span>

          <span class="service-card__copy">
            <span class="service-card__name">{{ service.name }}</span>
            <span v-if="service.description" class="service-card__desc">
              {{ service.description }}
            </span>
            <span class="service-card__meta">
              <span class="service-card__meta-item">
                <v-icon size="13">mdi-clock-outline</v-icon>
                {{ service.duration_minutes }} min
              </span>
              <span
                v-if="service.requires_approval"
                class="service-card__badge"
              >
                <v-icon size="13">mdi-clock-alert-outline</v-icon>
                Requiere aprobación
              </span>
            </span>
          </span>

          <span class="service-card__side">
            <span class="service-card__price portal-display">
              {{ formatMoney(service.price, service.currency) }}
            </span>
            <span class="service-card__cta">
              Elegir
              <v-icon size="15">mdi-arrow-right</v-icon>
            </span>
          </span>
        </button>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Service } from '../../types/service.types';
import type { ServiceGroup } from '../../composables/usePublicPortalData';
import { formatMoney } from '../../utils/booking-date';

const props = defineProps<{
  groups: ServiceGroup[];
  selectedId?: string | null;
  loading?: boolean;
}>();

const emit = defineEmits<{
  select: [service: Service];
}>();

const query = ref('');
const category = ref('__all__');

const total = computed(() =>
  props.groups.reduce((count, group) => count + group.services.length, 0),
);

const showGroupTitles = computed(
  () => props.groups.length > 1 || props.groups.some((group) => group.name !== 'General'),
);

const filteredGroups = computed(() => {
  const term = query.value.trim().toLowerCase();
  return props.groups
    .filter((group) => category.value === '__all__' || group.name === category.value)
    .map((group) => ({
      ...group,
      services: term
        ? group.services.filter(
            (service) =>
              service.name.toLowerCase().includes(term)
              || (service.description ?? '').toLowerCase().includes(term),
          )
        : group.services,
    }))
    .filter((group) => group.services.length > 0);
});
</script>

<style scoped>
.service-step__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.service-chip {
  border: 1px solid rgb(var(--v-border));
  border-radius: 999px;
  background: transparent;
  color: rgb(var(--v-theme-on-surface), 0.72);
  font-size: 12.5px;
  font-weight: 600;
  padding: 7px 14px;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.service-chip:hover {
  border-color: rgb(var(--v-theme-primary), 0.45);
  color: rgb(var(--v-theme-primary));
}

.service-chip.is-active {
  background: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}

.service-step__group {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.5);
  margin: 22px 0 10px;
}

.service-step__group:first-of-type {
  margin-top: 0;
}

.service-step__empty {
  text-align: center;
  padding: 40px 16px;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.service-step__empty p {
  margin: 10px 0 0;
  font-size: 14px;
}

.service-card {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  text-align: left;
  padding: 13px 15px;
  margin-bottom: 9px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    background-color 0.16s ease;
}

.service-card:hover {
  border-color: rgb(var(--v-theme-primary), 0.45);
  box-shadow: 0 8px 22px rgba(29, 29, 29, 0.07);
}

.service-card:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.service-card.is-selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.04);
}

.service-card__tile {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  border-radius: 14px;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.service-card__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.service-card__copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1 1 auto;
  min-width: 0;
}

.service-card__name {
  font-size: 15px;
  font-weight: 650;
  line-height: 1.3;
}

.service-card__desc {
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.6);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.service-card__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin-top: 2px;
}

.service-card__meta-item,
.service-card__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: rgb(var(--v-theme-on-surface), 0.55);
  white-space: nowrap;
}

.service-card__badge {
  color: rgb(var(--v-theme-warning));
}

.service-card__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
  flex-shrink: 0;
}

.service-card__price {
  font-size: 1rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.service-card__cta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
  white-space: nowrap;
}

@media (max-width: 480px) {
  .service-card {
    align-items: flex-start;
  }

  .service-card__side {
    align-items: flex-end;
  }

  .service-card__cta {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .service-chip,
  .service-card {
    transition: none;
  }
}
</style>
