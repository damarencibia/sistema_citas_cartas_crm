<template>
  <v-card
    class="service-card h-100"
    :class="{ 'service-card--inactive': !service.is_active }"
    @click="emit('select', service)"
  >
    <!-- Portada: imagen del servicio o degradado con su color -->
    <div class="service-card__cover" :style="coverStyle">
      <span v-if="!service.image_url" class="service-card__cover-icon">
        <v-icon size="26">mdi-content-cut</v-icon>
      </span>
      <span v-if="!service.is_active" class="service-card__status">
        <span class="service-card__status-dot" />
        Inactivo
      </span>
    </div>

    <v-card-text class="service-card__body d-flex flex-column flex-grow-1">
      <div v-if="service.category_name" class="service-card__category">
        <v-icon size="13">mdi-shape-outline</v-icon>
        <span class="text-truncate">{{ service.category_name }}</span>
      </div>

      <div class="d-flex align-start ga-2">
        <div class="service-card__title flex-grow-1 min-width-0" :title="service.name">
          {{ service.name }}
        </div>
        <v-menu v-if="showActions">
          <template #activator="{ props: menuProps }">
            <v-btn
              icon="mdi-dots-vertical"
              size="small"
              variant="text"
              class="service-card__menu-btn"
              v-bind="menuProps"
              @click.stop
            />
          </template>
          <v-list density="compact">
            <v-list-item
              prepend-icon="mdi-pencil"
              title="Editar"
              @click.stop="emit('edit', service)"
            />
            <v-list-item
              prepend-icon="mdi-delete"
              title="Eliminar"
              class="text-error"
              @click.stop="emit('delete', service)"
            />
          </v-list>
        </v-menu>
      </div>

      <p v-if="service.description" class="service-card__description mb-0">
        {{ service.description }}
      </p>

      <div class="mt-auto">
        <div
          v-if="service.max_participants > 1 || service.requires_approval"
          class="service-card__features"
        >
          <span v-if="service.max_participants > 1" class="service-card__feature">
            <v-icon size="14">mdi-account-group-outline</v-icon>
            Hasta {{ service.max_participants }}
          </span>
          <span v-if="service.requires_approval" class="service-card__feature">
            <v-icon size="14">mdi-shield-check-outline</v-icon>
            Requiere aprobación
          </span>
        </div>

        <div class="service-card__meta">
          <span class="service-card__duration font-numeric">
            <v-icon size="14">mdi-clock-outline</v-icon>
            {{ formatDuration(service.duration_minutes) }}
          </span>
          <span class="service-card__price font-numeric">
            {{ formatCurrency(service.price, service.currency) }}
          </span>
        </div>

        <slot name="footer" />
      </div>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Service } from '../types/service.types';
import { formatCurrency } from '@/shared/utils/format';

const props = defineProps<{
  service: Service;
  showActions?: boolean;
}>();

const emit = defineEmits<{
  select: [service: Service];
  edit: [service: Service];
  delete: [service: Service];
}>();

const coverStyle = computed(() => {
  if (props.service.image_url) {
    return { backgroundImage: `url(${props.service.image_url})` };
  }
  const color = props.service.color || '#808080';
  return {
    backgroundImage: `linear-gradient(135deg, ${color} 0%, ${color}d9 55%, ${color}a6 100%)`,
  };
});

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${minutes} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
</script>

<style scoped>
.service-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 20px;
  background-color: rgb(var(--v-theme-surface));
  box-shadow: 0 1px 2px rgba(29, 29, 29, 0.04);
  cursor: pointer;
  transition:
    box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.22s ease;
}

.service-card:hover {
  border-color: rgb(var(--v-border-strong));
  box-shadow:
    0 1px 2px rgba(29, 29, 29, 0.05),
    0 16px 36px -12px var(--overlay-shadow-strong);
  transform: translateY(-3px);
}

/* Inactivo: solo se atenúa la portada; el texto mantiene contraste */
.service-card--inactive .service-card__cover {
  filter: saturate(0.35);
}

.service-card--inactive .service-card__title,
.service-card--inactive .service-card__price {
  color: var(--text-muted);
}

.service-card__cover {
  height: 116px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-size: cover;
  background-position: center;
  position: relative;
  overflow: hidden;
}

/* Luz superior + velo inferior sutiles sobre foto o degradado */
.service-card__cover::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.14) 0%,
    rgba(255, 255, 255, 0) 42%,
    rgba(0, 0, 0, 0.14) 100%
  );
  pointer-events: none;
}

.service-card__cover-icon {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border-radius: 18px;
  color: #fff;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.38);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.14);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.service-card__status {
  position: absolute;
  z-index: 2;
  top: 12px;
  left: 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px 5px 9px;
  border-radius: 999px;
  background: rgba(29, 29, 29, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 1;
  text-transform: uppercase;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.service-card__status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #d4d4d4;
}

.service-card__body {
  padding: 18px 20px 20px;
}

.service-card__category {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 6px;
  color: var(--text-faint);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.service-card__title {
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.015em;
  line-height: 1.3;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.service-card__menu-btn {
  width: 32px;
  height: 32px;
  margin: -4px -8px 0 0;
  flex-shrink: 0;
  border-radius: 10px;
  color: var(--text-muted);
  transition:
    background-color 0.18s ease,
    color 0.18s ease;
}

.service-card__menu-btn:hover {
  background-color: rgb(var(--v-theme-surface-variant));
  color: var(--text-primary);
}

.service-card__description {
  margin-top: 8px;
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.service-card__features {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 14px;
}

.service-card__feature {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 500;
}

.service-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 16px;
}

.service-card__duration {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  background-color: rgb(var(--v-theme-surface-variant));
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 550;
  line-height: 1.2;
  white-space: nowrap;
}

.service-card__price {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.2;
  color: var(--text-primary);
  white-space: nowrap;
}

.min-width-0 {
  min-width: 0;
}

@media (prefers-reduced-motion: reduce) {
  .service-card {
    transition: none;
  }

  .service-card:hover {
    transform: none;
  }
}
</style>
