<template>
  <div
    ref="rootRef"
    class="adc"
    :class="{
      'adc--dragging': dragging,
      'adc--locked': locked,
      'adc--completed': isCompleted,
      'adc--menu-open': menuOpen,
    }"
    tabindex="0"
    role="button"
    :aria-label="ariaLabel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @click="onClick"
    @keydown="onKeydown"
  >
    <!-- Fondos revelados por el swipe -->
    <div
      class="adc__reveal adc__reveal--primary"
      :style="{ opacity: primaryRevealOpacity }"
      aria-hidden="true"
    >
      <v-icon v-if="kind === 'booking'" size="18">mdi-account-off-outline</v-icon>
      <v-icon v-else size="18">mdi-trash-can-outline</v-icon>
      <span>{{ kind === 'booking' ? 'No asistió' : 'Eliminar' }}</span>
    </div>
    <div
      v-if="kind === 'booking' && canAttend"
      class="adc__reveal adc__reveal--attend"
      :style="{ opacity: attendRevealOpacity }"
      aria-hidden="true"
    >
      <v-icon size="18">mdi-check</v-icon>
      <span>Confirmar</span>
    </div>
    <div
      class="adc__card"
      :class="{ 'adc__card--offer-pending': pendingOffer }"
      :style="{ transform: `translateX(${offsetX}px)` }"
    >
      <div class="adc__row">
        <span class="adc__time">{{ timeLabel }}</span>
        <span class="adc__main">
          <span class="adc__name">{{ displayName }}</span>
          <span class="adc__service">{{ serviceName }}</span>
        </span>

        <span class="adc__marks">
          <span
            v-if="pendingOffer"
            class="adc__offer"
            :title="`Esperando confirmación de ${pendingOffer.customer_name}`"
          >
            <v-icon size="13" aria-hidden="true" color="info">mdi-clock-alert-outline</v-icon>
            <span class="adc__offer-text">Esperando respuesta</span>
          </span>
          <span v-if="waitlistCount > 0" class="adc__waitlist">
            <v-icon size="13" aria-hidden="true">mdi-account-clock-outline</v-icon>
            {{ waitlistCount }}
          </span>
          <span v-if="kind === 'extra'" class="adc__badge-extra">Sin cita</span>
          <span v-if="isCompleted" class="adc__seal" aria-hidden="true">
            <v-icon size="13">mdi-check</v-icon>
          </span>
          <span v-else-if="isNoShow" class="adc__seal adc__seal--noshow" aria-hidden="true">
            <v-icon size="13">mdi-close</v-icon>
          </span>
        </span>
      </div>

      <!-- Drawer interno: al tocar la tarjeta se desliza desde la derecha
           dentro de ella con Confirmar / No asistió / Desmarcar / Ficha. -->
      <div class="adc__drawer" role="menu">
        <p v-if="kind === 'booking' && pendingOffer" class="adc__drawer-offer">
          <v-icon size="14" aria-hidden="true">mdi-clock-alert-outline</v-icon>
          <span class="adc__drawer-offer-text">
            Esperando confirmación de {{ pendingOffer.customer_name }}
          </span>
        </p>
        <div class="adc__drawer-actions">
          <template v-if="kind === 'booking'">
            <button
              v-if="canAttend"
              type="button"
              class="adc__drawer-btn adc__drawer-btn--attend"
              role="menuitem"
              :disabled="attendDisabled"
              :aria-pressed="isCompleted"
              :aria-label="`Confirmar asistencia de ${displayName}`"
              @click.stop="selectAttend"
            >
              <v-icon size="17" aria-hidden="true">mdi-check</v-icon>
              <span>Confirmar</span>
            </button>
            <button
              v-if="canNoShow"
              type="button"
              class="adc__drawer-btn adc__drawer-btn--noshow"
              role="menuitem"
              :disabled="noshowDisabled"
              :aria-pressed="isNoShow"
              :aria-label="`Marcar como no asistido (cierra el turno del día)`"
              @click.stop="selectNoShow"
            >
              <v-icon size="17" aria-hidden="true">mdi-account-off-outline</v-icon>
              <span>No asistió</span>
            </button>
            <button
              v-if="canUnmark"
              type="button"
              class="adc__drawer-btn adc__drawer-btn--unmark"
              role="menuitem"
              :disabled="unmarkDisabled"
              :aria-label="`Desmarcar la cita de ${displayName}`"
              @click.stop="selectUnmark"
            >
              <v-icon size="17" aria-hidden="true">mdi-undo-variant</v-icon>
              <span>Desmarcar</span>
            </button>
            <button
              type="button"
              class="adc__drawer-btn adc__drawer-btn--detail"
              role="menuitem"
              :aria-label="`Ver ficha de ${displayName}`"
              @click.stop="selectDetail"
            >
              <v-icon size="17" aria-hidden="true">mdi-open-in-new</v-icon>
              <span>Ficha</span>
            </button>
          </template>
          <button
            v-else
            type="button"
            class="adc__drawer-btn adc__drawer-btn--remove"
            role="menuitem"
            :disabled="locked"
            :aria-label="`Eliminar extra de ${displayName}`"
            @click.stop="selectRemove"
          >
            <v-icon size="17" aria-hidden="true">mdi-trash-can-outline</v-icon>
            <span>Eliminar</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import type { Booking, DailyExtra, WaitlistOfferIndicator } from '../types/booking.types';

/**
 * Tarjeta de un ítem del día (cita o extra sin reserva).
 * Gestión rápida:
 * - Móvil: swipe ← Confirmar · swipe → No asistió (toque = drawer).
 *   En extras (ya presentes) solo swipe → eliminar.
 * - Toque/clic: drawer interno con Confirmar / No asistió / Desmarcar / Ficha.
 */
const props = withDefaults(
  defineProps<{
    kind: 'booking' | 'extra';
    booking?: Booking | null;
    extra?: DailyExtra | null;
    waitlistCount?: number;
    /** Oferta enviada: se espera que el cliente confirme por el link. */
    pendingOffer?: WaitlistOfferIndicator | null;
    /** Día cerrado o futuro: sin gestos ni acciones rápidas. */
    locked?: boolean;
  }>(),
  { booking: null, extra: null, waitlistCount: 0, pendingOffer: null, locked: false },
);

const emit = defineEmits<{
  open: [booking: Booking];
  closeBooking: [booking: Booking];
  noShowBooking: [booking: Booking];
  unmarkBooking: [booking: Booking];
  removeExtra: [extra: DailyExtra];
}>();

const rootRef = ref<HTMLElement | null>(null);
const offsetX = ref(0);
const dragging = ref(false);

let pointerId: number | null = null;
let startX = 0;
let startY = 0;
let swiping = false;
let decided = false;
let suppressClickUntil = 0;

const isCompleted = computed(
  () => props.kind === 'booking' && props.booking?.status === 'completed',
);
const isNoShow = computed(() => props.kind === 'booking' && props.booking?.status === 'no_show');

/** Marcar asistió: desde pendiente/en curso, o corregir un no-show. */
const canAttend = computed(
  () =>
    props.kind === 'booking' &&
    ['confirmed', 'in_progress', 'no_show'].includes(props.booking?.status ?? ''),
);

/** Marcar no asistió: desde pendiente/en curso, o corregir una asistida. */
const canNoShow = computed(
  () =>
    props.kind === 'booking' &&
    ['confirmed', 'in_progress', 'completed'].includes(props.booking?.status ?? ''),
);

/** Desmarcar: corrige una asistencia, un no-show o reabre una cancelación. */
const canUnmark = computed(
  () =>
    props.kind === 'booking' &&
    ['completed', 'no_show', 'cancelled', 'pending_approval'].includes(
      props.booking?.status ?? '',
    ),
);

const attendDisabled = computed(() => props.locked || isCompleted.value || !canAttend.value);
const noshowDisabled = computed(() => props.locked || isNoShow.value || !canNoShow.value);
const unmarkDisabled = computed(() => props.locked || !canUnmark.value);

const timeLabel = computed(() => {
  if (props.kind === 'extra' && props.extra) {
    const d = new Date(props.extra.created_at);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  return props.booking?.start_time?.slice(0, 5) ?? '—';
});

const displayName = computed(() =>
  props.kind === 'extra'
    ? props.extra?.customer_name || 'Cliente'
    : props.booking?.customer_name || 'Cliente',
);

const serviceName = computed(() =>
  props.kind === 'extra'
    ? props.extra?.service?.name || 'Sin servicio'
    : props.booking?.service?.name || 'Servicio',
);

const ariaLabel = computed(() => {
  let label = `${displayName.value}, ${serviceName.value}, ${timeLabel.value}`;
  if (isCompleted.value) label += ', confirmada';
  if (isNoShow.value) label += ', no asistió';
  if (props.pendingOffer) label += `, esperando confirmación de ${props.pendingOffer.customer_name}`;
  if (props.waitlistCount > 0) label += `, ${props.waitlistCount} en lista de espera`;
  return label;
});

const primaryRevealOpacity = computed(() =>
  offsetX.value > 0 ? Math.min(1, offsetX.value / 80) : 0,
);
const attendRevealOpacity = computed(() =>
  offsetX.value < 0 ? Math.min(1, -offsetX.value / 80) : 0,
);

function cardWidth(): number {
  return rootRef.value?.offsetWidth || 300;
}

/** Swipe a la derecha: marcar no asistido para cierre diario.
   - Cierra el turno del día; no lo ofrece a la cola.
   - Solo para citas (kind='booking'). */
function triggerSwipeRight() {
  if (props.locked) return;
  closeMenu();
  if (props.kind === 'booking' && props.booking && canNoShow.value) {
    emit('noShowBooking', props.booking);
  } else if (props.kind === 'extra' && props.extra) {
    emit('removeExtra', props.extra);
  }
}

/** Swipe a la izquierda: asistió (solo citas; corrige un no-show previo). */
function triggerAttend() {
  if (props.locked) return;
  closeMenu();
  if (props.kind === 'booking' && props.booking && canAttend.value) {
    emit('closeBooking', props.booking);
  }
}

function onPointerDown(e: PointerEvent) {
  if (props.locked) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if ((e.target as HTMLElement | null)?.closest('button')) return;
  const root = rootRef.value;
  if (!root) return;
  try {
    root.setPointerCapture(e.pointerId);
  } catch {
    // Sin captura el gesto igual funciona mientras no salga de la tarjeta.
  }
  pointerId = e.pointerId;
  startX = e.clientX;
  startY = e.clientY;
  swiping = false;
  decided = false;
}

function onPointerMove(e: PointerEvent) {
  if (e.pointerId !== pointerId) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  if (!swiping) {
    if (decided) return;
    if (Math.hypot(dx, dy) < 8) return;
    if (Math.abs(dy) > Math.abs(dx)) {
      // Gana el scroll vertical: no es un swipe horizontal.
      decided = true;
      pointerId = null;
      return;
    }
    swiping = true;
    dragging.value = true;
  }

  const width = cardWidth();
  // ← asistió · → no asistió: una cita ya marcada se puede re-deslizar
  // para cambiar la opción anterior (extras: solo → eliminar).
  const minX = canAttend.value ? -width * 0.55 : 0;
  const maxX = (props.kind === 'extra' || canNoShow.value) && !props.locked ? width * 0.55 : 0;
  offsetX.value = Math.max(minX, Math.min(maxX, dx));
}

function onPointerUp(e: PointerEvent) {
  if (e.pointerId !== pointerId) return;
  pointerId = null;
  dragging.value = false;
  if (swiping) {
    const width = cardWidth();
    const threshold = Math.min(96, width * 0.38);
    if (Math.abs(offsetX.value) > 8) suppressClickUntil = Date.now() + 250;
    if (offsetX.value >= threshold) {
      triggerSwipeRight();
    } else if (offsetX.value <= -threshold) {
      triggerAttend();
    }
  }
  swiping = false;
  decided = false;
  offsetX.value = 0;
}

// ─── Drawer de acciones (toque/clic o Enter/Espacio sobre la tarjeta) ───
const menuOpen = ref(false);

function openMenu() {
  menuOpen.value = true;
}

function closeMenu() {
  menuOpen.value = false;
}

function toggleMenu() {
  if (menuOpen.value) closeMenu();
  else openMenu();
}

function selectAttend() {
  if (attendDisabled.value || !props.booking) return;
  closeMenu();
  emit('closeBooking', props.booking);
}

function selectNoShow() {
  if (noshowDisabled.value || !props.booking) return;
  closeMenu();
  emit('noShowBooking', props.booking);
}

function selectUnmark() {
  if (unmarkDisabled.value || !props.booking) return;
  closeMenu();
  emit('unmarkBooking', props.booking);
}

function selectDetail() {
  closeMenu();
  if (props.booking) emit('open', props.booking);
}

function selectRemove() {
  if (props.locked || !props.extra) return;
  closeMenu();
  emit('removeExtra', props.extra);
}

function onDocPointerDown(e: PointerEvent) {
  const target = e.target as Node;
  if (rootRef.value?.contains(target)) return;
  closeMenu();
}

function onDocKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') closeMenu();
}

function onDocScrollOrResize() {
  closeMenu();
}

watch(menuOpen, (open) => {
  if (open) {
    document.addEventListener('pointerdown', onDocPointerDown, true);
    document.addEventListener('keydown', onDocKeydown, true);
    window.addEventListener('scroll', onDocScrollOrResize, true);
    window.addEventListener('resize', onDocScrollOrResize);
  } else {
    document.removeEventListener('pointerdown', onDocPointerDown, true);
    document.removeEventListener('keydown', onDocKeydown, true);
    window.removeEventListener('scroll', onDocScrollOrResize, true);
    window.removeEventListener('resize', onDocScrollOrResize);
  }
});

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true);
  document.removeEventListener('keydown', onDocKeydown, true);
  window.removeEventListener('scroll', onDocScrollOrResize, true);
  window.removeEventListener('resize', onDocScrollOrResize);
});

function onClick() {
  if (Date.now() < suppressClickUntil) return;
  toggleMenu();
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  toggleMenu();
}
</script>

<style scoped>
.adc {
  position: relative;
  border-radius: 16px;
  margin-bottom: 10px;
  cursor: pointer;
}

.adc:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.65);
  outline-offset: 2px;
}

.adc__reveal {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 16px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fff;
  pointer-events: none;
}

/* Swipe → (revela a la izquierda): no asistió / eliminar. Tonos suaves. */
.adc__reveal--primary {
  justify-content: flex-start;
  background: color-mix(in srgb, rgb(var(--v-theme-error)) 26%, transparent);
  color: rgb(var(--v-theme-error));
}

/* Swipe ← (revela a la derecha): asistió. */
.adc__reveal--attend {
  justify-content: flex-end;
  background: color-mix(in srgb, rgb(var(--v-theme-success)) 26%, transparent);
  color: rgb(var(--v-theme-success));
}

.adc__card {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  min-height: 56px;
  padding: 12px 14px;
  overflow: hidden;
  border: 1px solid var(--panel-hairline);
  border-radius: 16px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  color: inherit;
  will-change: transform;
  touch-action: pan-y;
  transition:
    transform 0.18s ease,
    background-color 0.15s ease;
}

.adc__row {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
}

.adc--dragging .adc__card {
  transition: none;
}

@media (hover: hover) {
  .adc__card:hover {
    background: rgb(var(--v-theme-on-surface), 0.07);
  }
}

.adc--locked {
  cursor: default;
}

.adc--locked .adc__card {
  opacity: 0.62;
}

.adc__time {
  flex-shrink: 0;
  min-width: 46px;
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.adc__main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.adc__name {
  font-size: 13.5px;
  line-height: 1.4;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.adc__service {
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--panel-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.adc--completed .adc__name,
.adc--completed .adc__time {
  color: var(--panel-faint);
}

.adc__marks {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.adc__waitlist {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px dashed rgb(var(--v-theme-warning), 0.55);
  color: rgb(var(--v-theme-warning));
  font-size: 10px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.adc__card--offer-pending {
  border-color: rgb(var(--v-theme-info), 0.5);
  background: rgb(var(--v-theme-info), 0.05);
}

.adc__offer {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid rgb(var(--v-theme-info), 0.5);
  background: rgb(var(--v-theme-info), 0.12);
  color: rgb(var(--v-theme-info));
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}

@media (max-width: 420px) {
  .adc__card {
    padding: 12px;
  }

  .adc__row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 10px;
  }

  .adc__marks {
    grid-column: 1 / -1;
    flex-shrink: 1;
    flex-wrap: wrap;
    justify-content: flex-end;
    min-width: 0;
  }

  .adc__offer {
    max-width: 100%;
    white-space: normal;
  }

  .adc--menu-open .adc__card {
    min-height: 220px;
  }

  .adc__drawer-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .adc__drawer-btn {
    min-height: 42px;
  }
}

.adc__badge-extra {
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px dashed var(--panel-hairline);
  color: var(--panel-soft);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}

.adc__seal {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgb(var(--v-theme-success), 0.12);
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-success), 0.3);
  color: rgb(var(--v-theme-success));
}

.adc__seal--noshow {
  background: rgb(var(--v-theme-error), 0.12);
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-error), 0.3);
  color: rgb(var(--v-theme-error));
}

/* Drawer interno: al tocar la tarjeta se desliza desde la derecha dentro
   de ella con asistió / no asistió / detalle (móvil y desktop). */
.adc__drawer {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px;
  border-radius: 16px;
  border: 1px solid var(--panel-hairline);
  /* Superficie sólida (sin cristal): tono del panel ligeramente elevado,
     para que el drawer se lea como una hoja interna y no como un parche. */
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 8px 20px rgb(0 0 0 / 0.18);
  transform: translateX(calc(100% + 12px));
  visibility: hidden;
  transition:
    transform 0.22s cubic-bezier(0.2, 0.8, 0.25, 1),
    visibility 0s 0.22s;
}

.v-theme--dark .adc__drawer {
  background: color-mix(
    in srgb,
    rgb(var(--v-theme-surface-variant)) 88%,
    rgb(var(--v-theme-on-surface))
  );
}

.adc--menu-open .adc__drawer {
  transform: none;
  visibility: visible;
  transition:
    transform 0.22s cubic-bezier(0.2, 0.8, 0.25, 1),
    visibility 0s;
}

.adc__drawer-actions {
  display: flex;
  flex: 1;
  gap: 4px;
  min-height: 0;
}

.adc__drawer-offer {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  margin: 0;
  padding: 3px 7px;
  border-radius: 7px;
  background: rgb(var(--v-theme-info), 0.14);
  color: rgb(var(--v-theme-info));
  font-size: 10px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
}

.adc__drawer-offer-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.adc__drawer-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 10px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    transform 0.12s ease,
    opacity 0.15s ease;
}

.adc__drawer-btn:active:not(:disabled) {
  transform: scale(0.94);
}

.adc__drawer-btn--attend {
  color: rgb(var(--v-theme-success));
}

.adc__drawer-btn--attend:hover:not(:disabled) {
  background: rgb(var(--v-theme-success), 0.22);
}

.adc__drawer-btn--noshow,
.adc__drawer-btn--remove {
  color: rgb(var(--v-theme-error));
}

.adc__drawer-btn--noshow:hover:not(:disabled),
.adc__drawer-btn--remove:hover:not(:disabled) {
  background: rgb(var(--v-theme-error), 0.22);
}

.adc__drawer-btn--unmark {
  color: rgb(var(--v-theme-warning));
}

.adc__drawer-btn--unmark:hover:not(:disabled) {
  background: rgb(var(--v-theme-warning), 0.2);
}

.adc__drawer-btn--detail {
  color: inherit;
  opacity: 0.9;
}

.adc__drawer-btn--detail:hover:not(:disabled) {
  background: var(--panel-hover);
  opacity: 1;
}

.adc__drawer-btn:disabled {
  cursor: default;
  opacity: 0.5;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .adc__card,
  .adc__drawer,
  .adc__drawer-btn {
    transition: none;
  }

  .adc__drawer-btn:active:not(:disabled) {
    transform: none;
  }
}
</style>
