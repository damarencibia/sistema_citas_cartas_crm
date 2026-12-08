<template>
  <section id="servicios" class="py-16 portal-section">
    <v-container max-width="1100">
      <div class="public-services__head">
        <div class="min-width-0">
          <span class="portal-eyebrow">Servicios</span>
          <h2 class="public-services__title portal-display">Elige tu servicio</h2>
          <p class="public-services__sub">
            Precios y duraciones claras, sin sorpresas.
          </p>
        </div>
        <v-text-field
          v-model="searchQuery"
          prepend-inner-icon="mdi-magnify"
          label="Buscar servicio"
          variant="outlined"
          density="comfortable"
          clearable
          hide-details
          class="public-services__search"
        />
      </div>

      <div class="public-services__chips">
        <v-chip
          :color="selectedCategory === '__all__' ? 'primary' : undefined"
          :variant="selectedCategory === '__all__' ? 'flat' : 'outlined'"
          label
          class="public-services__chip"
          @click="selectedCategory = '__all__'"
        >
          Todos
        </v-chip>
        <v-chip
          v-for="group in groups"
          :key="group.name"
          :color="selectedCategory === group.name ? 'primary' : undefined"
          :variant="selectedCategory === group.name ? 'flat' : 'outlined'"
          label
          class="public-services__chip"
          @click="selectedCategory = group.name"
        >
          {{ group.name }}
        </v-chip>
      </div>

      <template v-for="group in visibleGroups" :key="group.name">
        <h3 class="public-services__group-title">
          <v-icon size="18" color="primary">{{ group.icon }}</v-icon>
          {{ group.name }}
          <span v-if="group.description" class="public-services__group-desc">
            {{ group.description }}
          </span>
        </h3>

        <div class="public-services__list">
          <router-link
            v-for="svc in group.services"
            :key="svc.id"
            class="service-row"
            :to="bookingUrl(svc.id)"
          >
            <span class="service-row__tile" :style="{ backgroundColor: svc.color }">
              <img
                v-if="svc.image_url"
                :src="svc.image_url"
                alt=""
                class="service-row__img"
              >
              <v-icon v-else size="22" color="white">mdi-spa</v-icon>
            </span>

            <span class="service-row__copy">
              <span class="service-row__name">{{ svc.name }}</span>
              <span v-if="svc.description" class="service-row__desc">{{ svc.description }}</span>
              <span class="service-row__meta">
                <v-icon size="13">mdi-clock-outline</v-icon>
                {{ svc.duration_minutes }} min
              </span>
            </span>

            <span class="service-row__side">
              <span class="service-row__price portal-display">
                {{ formatPrice(svc.price, svc.currency) }}
              </span>
              <span class="service-row__cta">Reservar</span>
            </span>
          </router-link>
        </div>
      </template>

      <div v-if="!visibleGroups.length" class="text-center py-10">
        <v-icon size="40" color="medium-emphasis">mdi-magnify-close</v-icon>
        <p class="text-body-2 text-medium-emphasis mt-3 mb-0">
          No hay servicios que coincidan con tu búsqueda.
        </p>
      </div>
    </v-container>
  </section>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import type { ServiceGroup } from '../../composables/usePublicPortalData';

const props = defineProps<{
  groups: ServiceGroup[];
  slug: string;
}>();

const selectedCategory = ref('__all__');
const searchQuery = ref('');

const visibleGroups = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return props.groups
    .filter((g) => selectedCategory.value === '__all__' || g.name === selectedCategory.value)
    .map((g) => ({
      ...g,
      services: q
        ? g.services.filter(
            (s) =>
              s.name.toLowerCase().includes(q)
              || (s.description ?? '').toLowerCase().includes(q),
          )
        : g.services,
    }))
    .filter((g) => g.services.length > 0);
});

function bookingUrl(serviceId: string): string {
  return `/${props.slug}/booking?service_id=${serviceId}`;
}

function formatPrice(centavos: number, currency = 'CUP'): string {
  return `$${(centavos / 100).toFixed(2)} ${currency}`;
}
</script>

<style scoped>
.public-services__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.portal-eyebrow {
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
  margin-bottom: 6px;
}

.public-services__title {
  font-size: clamp(1.6rem, 3vw, 2.1rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0;
}

.public-services__sub {
  margin: 6px 0 0;
  color: rgb(var(--v-theme-on-surface), 0.65);
  font-size: 14px;
}

.public-services__search {
  width: min(300px, 100%);
}

.public-services__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 26px;
}

.public-services__chip {
  cursor: pointer;
}

.public-services__group-title {
  display: flex;
  align-items: baseline;
  gap: 9px;
  font-size: 1.05rem;
  font-weight: 700;
  margin: 26px 0 12px;
}

.public-services__group-title:first-of-type {
  margin-top: 0;
}

.public-services__group-desc {
  font-size: 12.5px;
  font-weight: 400;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.service-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  margin-bottom: 10px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.18s ease;
}

.service-row:hover {
  border-color: rgb(var(--v-theme-primary), 0.45);
  box-shadow: 0 10px 26px rgba(29, 29, 29, 0.08);
  transform: translateY(-1px);
}

.service-row__tile {
  width: 60px;
  height: 60px;
  flex-shrink: 0;
  border-radius: 14px;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.service-row__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.service-row__copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
}

.service-row__name {
  font-size: 15px;
  font-weight: 600;
}

.service-row__desc {
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.62);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.service-row__meta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.55);
  font-variant-numeric: tabular-nums;
}

.service-row__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  flex-shrink: 0;
}

.service-row__price {
  font-size: 1.05rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.service-row__cta {
  display: inline-flex;
  align-items: center;
  min-height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: rgb(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
  font-size: 12px;
  font-weight: 700;
}

@media (prefers-reduced-motion: reduce) {
  .service-row {
    transition: none;
  }

  .service-row:hover {
    transform: none;
  }
}
</style>
