<template>
  <nav class="sb-dock" aria-label="Navegación principal">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      class="sb-dock__item"
      :class="{ 'sb-dock__item--active': item.key === activeKey }"
      :aria-label="item.title"
      :aria-current="item.key === activeKey ? 'page' : undefined"
      @click="emit('navigate', item.to)"
    >
      <SidebarGlyph :icon="item.icon" :size="22" :active="item.key === activeKey" />
      <span class="sb-dock__label">{{ shortLabel(item) }}</span>
    </button>

    <button
      type="button"
      class="sb-dock__item sb-dock__item--more"
      :class="{ 'sb-dock__item--active': expanded }"
      :aria-label="props.hasMore ? 'Abrir navegación completa' : 'Abrir menú'"
      :aria-expanded="expanded"
      @click="emit('more')"
    >
      <v-icon size="22" aria-hidden="true">mdi-dots-horizontal</v-icon>
      <span class="sb-dock__label">Más</span>
      <span v-if="hasHiddenActive" class="sb-dock__hidden-dot" aria-hidden="true" />
    </button>
  </nav>
</template>

<script setup lang="ts">
import SidebarGlyph from './SidebarGlyph.vue';
import type { SidebarModule } from '@/shared/composables/useSidebarModules';

const props = withDefaults(
  defineProps<{
    items: SidebarModule[];
    activeKey: string;
    hasMore: boolean;
    hasHiddenActive: boolean;
    expanded?: boolean;
  }>(),
  { expanded: false },
);

const emit = defineEmits<{
  navigate: [to: string];
  more: [];
}>();

const SHORT_LABELS: Record<string, string> = {
  dashboard: 'Inicio',
  agenda: 'Agenda',
  reservas: 'Reservas',
  'mi-horario': 'Horario',
  espera: 'Espera',
  events: 'Eventos',
  crm: 'CRM',
  config: 'Ajustes',
  'my-services': 'Servicios',
  'my-stats': 'Estadísticas',
};

function shortLabel(module: SidebarModule): string {
  return SHORT_LABELS[module.key] ?? module.title;
}
</script>

<style scoped>
.sb-dock {
  position: fixed;
  left: 10px;
  right: 10px;
  bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  z-index: 995;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 2px;
  min-height: 62px;
  padding: 5px 4px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 20px;
  background: rgba(var(--v-theme-surface), 0.92);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 10px 32px rgb(0, 0, 0, 0.14);
}

.sb-dock__item {
  all: unset;
  box-sizing: border-box;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  min-height: 52px;
  padding: 4px 2px;
  border-radius: 14px;
  color: rgb(var(--v-theme-on-surface), 0.55);
  cursor: pointer;
  transition: color 0.14s ease;
}

.sb-dock__item::before {
  content: '';
  position: absolute;
  inset: 4px 2px;
  border-radius: 12px;
  background: transparent;
  box-shadow: inset 0 0 0 1px transparent;
  pointer-events: none;
  transition:
    background-color 0.14s ease,
    box-shadow 0.14s ease;
}

.sb-dock__item > * {
  position: relative;
  z-index: 1;
}

.sb-dock__item--active {
  color: rgb(var(--v-theme-on-surface), 0.95);
}

.sb-dock__item--active::before {
  background: rgb(var(--v-theme-primary), 0.1);
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary), 0.14);
}

.sb-dock__item:active::before {
  background: rgb(var(--v-theme-on-surface), 0.1);
}

.sb-dock__item:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.sb-dock__label {
  max-width: 100%;
  overflow: hidden;
  font-size: 10px;
  line-height: 1.1;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sb-dock__item--more .sb-dock__label {
  color: rgb(var(--v-theme-on-surface), 0.62);
}

.sb-dock__hidden-dot {
  position: absolute;
  top: 7px;
  right: 9px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}

@media (max-width: 360px) {
  .sb-dock__label {
    font-size: 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sb-dock__item,
  .sb-dock__item::before {
    transition: none;
  }
}
</style>
