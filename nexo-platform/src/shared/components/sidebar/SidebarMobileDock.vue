<template>
  <nav class="sb-dock" aria-label="Navegación principal" :style="{ '--sb-brand': tenantBrand }">
    <template v-for="(slot, index) in slots" :key="slot.key">
      <button
        type="button"
        class="sb-dock__item"
        :class="{ 'sb-dock__item--active': slot.key === activeKey }"
        :aria-label="slot.label"
        :aria-current="slot.key === activeKey ? 'page' : undefined"
        @click="emit('navigate', slot.to)"
      >
        <span class="sb-dock__icon">
          <component
            :is="iconFor(slot.key)"
            :size="26"
            :stroke-width="slot.key === activeKey ? 2.4 : 1.9"
            aria-hidden="true"
          />
        </span>
      </button>

      <button
        v-if="showQrAction && index === 1"
        type="button"
        class="sb-dock__scan"
        aria-label="Escanear QR del cliente"
        title="Escanear QR del cliente"
        @click="emit('scanQr')"
      >
        <QrCode :size="24" :stroke-width="2" aria-hidden="true" />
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
      <span class="sb-dock__icon">
        <Ellipsis :size="26" :stroke-width="1.9" aria-hidden="true" />
      </span>
      <span v-if="hasHiddenActive" class="sb-dock__hidden-dot" aria-hidden="true" />
    </button>
  </nav>
</template>

<script setup lang="ts">
import type { Component } from 'vue';
import { computed } from 'vue';
import { CalendarCheck, Clock, Ellipsis, QrCode, Scissors, Store } from 'lucide-vue-next';
import type { DockSlot } from '@/shared/composables/useSidebarNav';
import { useTenantStore } from '@/shared/stores/tenant.store';

/**
 * Dock móvil solo-iconos (Lucide): Reservas · Horario · QR/Negocio · Servicios · Más.
 * El QR es una acción (no una ruta) y solo se muestra en modo Trabajo;
 * en modo Admin ocupa el Negocio como acceso directo.
 * Va outlined y plano, sin degradé ni sombra.
 */
const props = withDefaults(
  defineProps<{
    slots: DockSlot[];
    activeKey: string;
    hasMore: boolean;
    hasHiddenActive: boolean;
    expanded?: boolean;
    /** Muestra el acceso al escáner QR (solo modo Trabajo). */
    showQrAction?: boolean;
  }>(),
  { expanded: false, showQrAction: false },
);

const emit = defineEmits<{
  navigate: [to: string];
  more: [];
  scanQr: [];
}>();

const tenantStore = useTenantStore();
const tenantBrand = computed(() => tenantStore.primaryColor || '#FC4C13');

const SLOT_ICONS: Record<string, Component> = {
  reservas: CalendarCheck,
  'mi-horario': Clock,
  servicios: Scissors,
  negocio: Store,
};

function iconFor(key: string): Component {
  return SLOT_ICONS[key] ?? Ellipsis;
}
</script>

<style scoped>
.sb-dock {
  position: fixed;
  left: calc(10px + env(safe-area-inset-left, 0px));
  right: calc(10px + env(safe-area-inset-right, 0px));
  bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  z-index: 995;
  overflow: visible;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 1px;
  min-height: 60px;
  padding: 5px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 18px;
  background: rgba(var(--v-theme-surface), 0.92);
  --sb-brand: #FC4C13;
  box-shadow:
    inset 0 1px 0 rgb(var(--v-theme-on-surface), 0.07),
    0 12px 32px rgb(0 0 0 / 0.14),
    0 2px 8px rgb(0 0 0 / 0.08);
}

.sb-dock__item {
  all: unset;
  box-sizing: border-box;
  position: relative;
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 50px;
  border-radius: 12px;
  color: rgb(var(--v-theme-on-surface), 0.55);
  cursor: pointer;
}

.sb-dock__icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 32px;
  border-radius: 999px;
  transition:
    background-color 0.18s ease,
    box-shadow 0.18s ease,
    color 0.18s ease,
    transform 0.14s ease;
}

.sb-dock__item--active {
  color: var(--sb-brand);
}

.sb-dock__item--active .sb-dock__icon {
  background: color-mix(in srgb, var(--sb-brand) 10%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sb-brand) 45%, transparent);
}

.sb-dock__item:active .sb-dock__icon {
  transform: scale(0.9);
}

.sb-dock__item:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

/* QR: outlined y plano — sin degradé, sin sombra, sin brillo. */
.sb-dock__scan {
  position: relative;
  align-self: center;
  justify-self: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  border: 1.5px solid rgb(var(--v-theme-on-surface), 0.32);
  background: transparent;
  color: rgb(var(--v-theme-on-surface), 0.85);
  display: grid;
  place-items: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 0.15s ease,
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.sb-dock__scan:active {
  transform: scale(0.94);
  background: rgb(var(--v-theme-on-surface), 0.08);
  border-color: rgb(var(--v-theme-on-surface), 0.5);
}

.sb-dock__scan:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.75);
  outline-offset: 2px;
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
  .sb-dock__scan {
    width: 40px;
    height: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sb-dock__icon,
  .sb-dock__scan {
    transition: none;
  }
}
</style>
