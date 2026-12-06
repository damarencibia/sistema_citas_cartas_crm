<template>
  <nav class="sb-dock" aria-label="Navegación principal">
    <template v-for="(item, index) in items" :key="item.key">
      <button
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
        v-if="showQrAction && index === 1"
        type="button"
        class="sb-dock__scan"
        aria-label="Escanear QR del cliente"
        title="Escanear QR del cliente"
        @click="emit('scanQr')"
      >
        <v-icon size="26" aria-hidden="true">mdi-qrcode-scan</v-icon>
      </button>
    </template>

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
    /** Muestra el botón central de escaneo QR (solo en Agenda). */
    showQrAction?: boolean;
  }>(),
  { expanded: false, showQrAction: false },
);

const emit = defineEmits<{
  navigate: [to: string];
  more: [];
  scanQr: [];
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
  overflow: visible;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 2px;
  min-height: 66px;
  padding: 6px;
  border: 1px solid rgb(var(--v-border), 0.7);
  border-radius: 22px;
  background: rgba(var(--v-theme-surface), 0.88);
  backdrop-filter: blur(20px) saturate(150%);
  -webkit-backdrop-filter: blur(20px) saturate(150%);
  box-shadow:
    inset 0 1px 0 rgb(var(--v-theme-on-surface), 0.07),
    0 12px 32px rgb(0 0 0 / 0.14),
    0 2px 8px rgb(0 0 0 / 0.08);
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
  transition: transform 0.14s ease;
}

.sb-dock__item:active > * {
  transform: scale(0.92);
}

.sb-dock__item--active {
  color: rgb(var(--v-theme-on-surface), 0.95);
}

.sb-dock__item--active::before {
  background: rgb(var(--v-theme-primary), 0.1);
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary), 0.14);
}

/* El icono activo va en una píldora tintada dentro del casillero. */
.sb-dock__item--active .sb-glyph {
  padding: 3px 11px;
  border-radius: 999px;
  background: rgb(var(--v-theme-primary), 0.13);
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary), 0.2);
}

.sb-glyph {
  transition:
    background-color 0.18s ease,
    box-shadow 0.18s ease,
    padding 0.18s ease;
}

/* Acción central de escaneo (solo Agenda): círculo elevado sobre la barra. */
.sb-dock__scan {
  position: relative;
  z-index: 2;
  align-self: start;
  justify-self: center;
  width: 56px;
  height: 56px;
  margin-top: -17px;
  border-radius: 50%;
  border: 1px solid rgb(255 255 255 / 0.28);
  display: grid;
  place-items: center;
  color: #fff;
  background: linear-gradient(
    145deg,
    rgb(var(--v-theme-primary)),
    color-mix(in srgb, rgb(var(--v-theme-primary)) 76%, black)
  );
  box-shadow:
    0 0 0 3px rgb(var(--v-theme-surface)),
    inset 0 1px 0 rgb(255 255 255 / 0.35),
    0 12px 26px rgb(0 0 0 / 0.3);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.15s ease;
  animation: sb-dock-pop 0.28s cubic-bezier(0.2, 1.4, 0.3, 1) both;
}

.sb-dock__scan :deep(.v-icon) {
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.35));
}

.sb-dock__scan:active {
  transform: scale(0.93);
}

.sb-dock__scan:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.75);
  outline-offset: 3px;
}

@keyframes sb-dock-pop {
  from {
    transform: scale(0.5);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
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

  .sb-dock__scan {
    width: 50px;
    height: 50px;
    margin-top: -14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sb-dock__item,
  .sb-dock__item::before,
  .sb-dock__item > *,
  .sb-glyph {
    transition: none;
  }

  .sb-dock__scan {
    animation: none;
    transition: none;
  }
}
</style>
