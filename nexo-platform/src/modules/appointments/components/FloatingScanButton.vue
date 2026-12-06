<template>
  <button
    ref="btnRef"
    type="button"
    class="fsb"
    :class="{ 'fsb--dragging': dragging }"
    :style="posStyle"
    aria-label="Escanear QR del cliente"
    title="Escanear QR del cliente (arrastra para mover)"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @contextmenu.prevent
    @click="onClick"
  >
    <v-icon size="26" aria-hidden="true">mdi-qrcode-scan</v-icon>
  </button>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';

/**
 * Botón flotante tipo AssistiveTouch (solo móvil, <960px):
 * el usuario lo arrastra libremente por la pantalla y queda donde lo
 * deja (la posición se recuerda en localStorage). Un toque abre el
 * escáner; un arrastre solo lo reubica, sin disparar la acción.
 * En desktop está oculto: ahí el acceso es el botón del panel lateral.
 */
const emit = defineEmits<{
  tap: [];
}>();

const STORAGE_KEY = 'nexo:qr-fab-pos';
const MARGIN = 8;
const FALLBACK_SIZE = 56;
const DRAG_THRESHOLD = 6;

interface FabPos {
  x: number;
  y: number;
}

function loadStoredPos(): FabPos | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FabPos;
    if (typeof parsed?.x !== 'number' || typeof parsed?.y !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

const btnRef = ref<HTMLButtonElement | null>(null);
const pos = ref<FabPos | null>(loadStoredPos());
const dragging = ref(false);

let pointerId: number | null = null;
let startPointer: FabPos = { x: 0, y: 0 };
let startPos: FabPos = { x: 0, y: 0 };
let moved = false;
let suppressClick = false;

const posStyle = computed(() =>
  pos.value
    ? { left: `${pos.value.x}px`, top: `${pos.value.y}px`, right: 'auto', bottom: 'auto' }
    : undefined,
);

function buttonSize(): number {
  return btnRef.value?.offsetWidth || FALLBACK_SIZE;
}

function clampPos(x: number, y: number): FabPos {
  const size = buttonSize();
  const maxX = Math.max(MARGIN, window.innerWidth - size - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - size - MARGIN);
  return {
    x: Math.min(Math.max(x, MARGIN), maxX),
    y: Math.min(Math.max(y, MARGIN), maxY),
  };
}

function onPointerDown(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const btn = btnRef.value;
  if (!btn) return;
  try {
    btn.setPointerCapture(e.pointerId);
  } catch {
    // Sin captura el arrastre igual funciona mientras el puntero no salga.
  }
  pointerId = e.pointerId;
  startPointer = { x: e.clientX, y: e.clientY };
  const rect = btn.getBoundingClientRect();
  startPos = { x: rect.left, y: rect.top };
  moved = false;
  dragging.value = true;
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== pointerId) return;
  const dx = e.clientX - startPointer.x;
  const dy = e.clientY - startPointer.y;
  if (!moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) moved = true;
  if (moved) {
    pos.value = clampPos(startPos.x + dx, startPos.y + dy);
  }
}

function onPointerUp(e: PointerEvent) {
  if (e.pointerId !== pointerId) return;
  dragging.value = false;
  pointerId = null;
  if (moved) {
    // Fue un arrastre: el click que sigue no debe abrir el escáner.
    suppressClick = true;
    window.setTimeout(() => {
      suppressClick = false;
    }, 150);
    if (pos.value) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pos.value));
      } catch {
        // Sin persistencia el botón igual funciona en la sesión.
      }
    }
  }
  moved = false;
}

function onClick() {
  if (suppressClick) return;
  emit('tap');
}

function onResize() {
  if (pos.value) {
    pos.value = clampPos(pos.value.x, pos.value.y);
  }
}

onMounted(() => {
  if (pos.value) pos.value = clampPos(pos.value.x, pos.value.y);
  window.addEventListener('resize', onResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', onResize);
});
</script>

<style scoped>
/* Flotante tipo AssistiveTouch: cristal sobre el primario, translúcido
   en reposo y sólido al tocarlo/arrastrarlo. */
.fsb {
  position: fixed;
  right: 16px;
  bottom: calc(var(--sb-dock-clearance, 84px) + 16px);
  z-index: 1200;
  width: 58px;
  height: 58px;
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
    inset 0 1px 0 rgb(255 255 255 / 0.35),
    inset 0 -2px 6px rgb(0 0 0 / 0.18),
    0 14px 34px rgb(0 0 0 / 0.38);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  opacity: 0.8;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  cursor: grab;
  transition:
    transform 0.16s ease,
    opacity 0.2s ease,
    box-shadow 0.2s ease;
  animation: fsb-in 0.25s ease-out;
}

.fsb :deep(.v-icon) {
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.35));
}

.fsb:hover {
  opacity: 1;
}

.fsb:active {
  opacity: 1;
  transform: scale(0.94);
}

.fsb--dragging {
  cursor: grabbing;
  opacity: 1;
  transform: scale(1.12);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.4),
    inset 0 -2px 6px rgb(0 0 0 / 0.2),
    0 22px 44px rgb(0 0 0 / 0.45);
}

.fsb--dragging:active {
  transform: scale(1.12);
}

@keyframes fsb-in {
  from {
    transform: scale(0.6);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 0.8;
  }
}

@media (prefers-reduced-motion: reduce) {
  .fsb {
    animation: none;
    transition: none;
  }
}

/* Desktop: el acceso al escáner es el botón outlined del panel Agenda. */
@media (min-width: 960px) {
  .fsb {
    display: none;
  }
}
</style>
