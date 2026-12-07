<template>
  <aside class="awp" :class="`awp--${variant}`" :aria-label="brandLabel">
    <div class="awp__brand">
      <span class="awp__brand-label" :title="brandLabel">{{ brandLabel }}</span>
      <button
        v-if="variant === 'dialog'"
        type="button"
        class="awp__close"
        aria-label="Cerrar panel del día"
        @click="emit('close')"
      >
        <v-icon size="20" aria-hidden="true">mdi-close</v-icon>
      </button>
    </div>

    <template v-if="day">
      <div class="awp__head">
        <span class="awp__eyebrow">Día seleccionado</span>
        <h2 class="awp__title">{{ dayLong }}</h2>
        <div class="awp__meta">
          {{ day.total }} {{ day.total === 1 ? 'reserva' : 'reservas' }} · {{ day.attended }}
          {{ day.attended === 1 ? 'atendida' : 'atendidas' }}
        </div>
        <div class="awp__seals">
          <span v-if="day.isClosed" class="awp__seal awp__seal--closed">
            <v-icon size="12" aria-hidden="true">mdi-check</v-icon>
            Cierre registrado
          </span>
          <span v-else-if="day.pendingClosure" class="awp__seal awp__seal--pending">
            <span class="awp__seal-dot" aria-hidden="true" />
            Pendiente de cierre
          </span>
          <span v-else-if="day.isFuture" class="awp__seal">Día futuro</span>
        </div>
      </div>

      <div class="awp__list">
        <button
          v-for="booking in selectedBookings"
          :key="booking.id"
          type="button"
          class="awp__booking"
          :class="{ 'awp__booking--cancelled': booking.status === 'cancelled' }"
          @click="emit('open-booking', booking)"
        >
          <span class="awp__booking-time">{{ timeOf(booking) }}</span>
          <span class="awp__booking-main">
            <span class="awp__booking-name">{{ booking.customer_name || 'Cliente' }}</span>
            <span class="awp__booking-meta">
              {{ booking.service?.name || 'Servicio' }}
              <template v-if="employeeOf(booking)"> · {{ employeeOf(booking) }}</template>
            </span>
          </span>
          <span class="awp__chip">
            <span class="awp__dot" :class="`awp__dot--${toneOf(booking)}`" aria-hidden="true" />
            {{ labelOf(booking) }}
          </span>
        </button>

        <p v-if="selectedBookings.length === 0" class="awp__empty">Sin reservas para este día.</p>

        <div v-if="blockedSlots && blockedSlots.length > 0" class="awp__blocks">
          <span class="awp__eyebrow">Horarios bloqueados</span>
          <div v-for="block in blockedSlots" :key="block.id" class="awp__block">
            <v-icon size="14" class="awp__block-icon" aria-hidden="true">mdi-lock-outline</v-icon>
            <span class="awp__block-time">
              {{ block.start_time?.slice(0, 5) }}–{{ block.end_time?.slice(0, 5) }}
            </span>
            <span class="awp__block-reason">{{ block.reason || 'Bloqueo manual' }}</span>
            <button
              type="button"
              class="awp__block-release"
              :aria-label="`Liberar bloqueo de ${block.start_time?.slice(0, 5)}`"
              @click="emit('open-block', block)"
            >
              Liberar
            </button>
          </div>
        </div>
      </div>

      <div class="awp__actions">
        <div class="awp__actions-row">
          <button
            type="button"
            class="awp__scan"
            aria-label="Escanear QR del cliente"
            title="Escanear QR del cliente"
            @click="emit('scan-qr')"
          >
            <v-icon size="20" aria-hidden="true">mdi-qrcode-scan</v-icon>
          </button>
          <button
            v-if="day.pendingClosure && canClose"
            type="button"
            class="awp__cta"
            @click="emit('open-closure')"
          >
            <lord-icon
              class="awp__cta-icon"
              src="/animations/clipboard-text-reveal.json"
              state="in-reveal"
              trigger="loop(1500)"
              speed="1.5"
              loading="lazy"
              current-color
              @ready="onIconReady"
            />
            <span>Cerrar el día</span>
          </button>
          <button
            v-else-if="day.isClosed"
            type="button"
            class="awp__secondary"
            @click="emit('open-closure')"
          >
            Ver el cierre
          </button>
        </div>

        <div class="awp__future">
          <div class="awp__future-text">
            <span class="awp__future-label">Permitir cierre anticipado</span>
            <span class="awp__future-hint">Hoy (antes de las 19 h) y días futuros · solo esta sesión</span>
          </div>
          <button
            type="button"
            role="switch"
            :aria-checked="allowFutureClose"
            aria-label="Permitir cierre anticipado (hoy y días futuros)"
            class="awp__switch"
            :class="{ 'awp__switch--on': allowFutureClose }"
            @click="emit('update:allowFutureClose', !allowFutureClose)"
          >
            <span class="awp__switch-knob" />
          </button>
        </div>

        <p v-if="day.pendingClosure && !canClose" class="awp__hint">
          Seleccioná un empleado para operar el cierre.
        </p>
      </div>
    </template>

    <div v-else class="awp__empty-state">
      <v-icon size="36" aria-hidden="true">mdi-calendar-month-outline</v-icon>
      <p class="awp__empty">Elegí un día del calendario para ver sus reservas.</p>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { format as fmt } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Booking, BlockedSlot } from '../types/booking.types';

const CLOSURE_CUTOFF_HOUR = 19;

const props = withDefaults(
  defineProps<{
    selectedDate: string | null;
    /** Reservas del mes visible; el panel filtra por el día seleccionado */
    bookings: Booking[];
    closedDates?: string[];
    blockedSlots?: BlockedSlot[];
    employeeNames?: Record<string, string>;
    /** Nombre del empleado cuya agenda se está mostrando */
    employeeName?: string;
    /** Hay empleado seleccionado: se puede operar el cierre */
    canClose?: boolean;
    /** Opción temporal (interruptor): permite ofrecer el cierre en días futuros */
    allowFutureClose?: boolean;
    variant?: 'panel' | 'dialog';
  }>(),
  {
    closedDates: () => [],
    blockedSlots: () => [],
    employeeNames: () => ({}),
    employeeName: '',
    canClose: false,
    allowFutureClose: false,
    variant: 'panel',
  },
);

const emit = defineEmits<{
  'open-booking': [booking: Booking];
  'open-block': [block: BlockedSlot];
  'open-closure': [];
  'scan-qr': [];
  'update:allowFutureClose': [value: boolean];
  close: [];
}>();

const todayIso = new Date().toISOString().split('T')[0];
const nowHour = new Date().getHours();

const brandLabel = computed(() =>
  props.employeeName ? `Agenda de ${props.employeeName}` : 'Agenda',
);

const closedSet = computed(() => new Set(props.closedDates));

const day = computed(() => {
  const date = props.selectedDate;
  if (!date) return null;

  const list = props.bookings.filter((b) => b.date === date);
  const isClosed = closedSet.value.has(date);
  const isPast = date < todayIso;
  const isFuture = date > todayIso;
  let pendingClosure = false;
  if (date === todayIso) {
    // Sin la opción: cierre desde las 19 h y con reservas. Con la opción
    // activada, hoy también se puede cerrar antes (incluso sin reservas).
    pendingClosure =
      !isClosed &&
      (nowHour >= CLOSURE_CUTOFF_HOUR || props.allowFutureClose) &&
      (list.length > 0 || props.allowFutureClose);
  } else if (isPast) {
    pendingClosure = !isClosed && list.length > 0;
  } else if (isFuture && props.allowFutureClose) {
    // Opción temporal activada en el panel: el futuro se puede cerrar igual
    // que un día pasado, incluso sin reservas (pre-cierre de un día vacío).
    pendingClosure = !isClosed;
  }

  return {
    date,
    isClosed,
    isPast,
    isFuture,
    pendingClosure,
    total: list.length,
    attended: list.filter((b) => b.status === 'completed').length,
  };
});

const dayLong = computed(() => {
  if (!props.selectedDate) return '';
  const label = fmt(new Date(`${props.selectedDate}T12:00:00`), "EEEE d 'de' MMMM", { locale: es });
  return label.charAt(0).toUpperCase() + label.slice(1);
});

const selectedBookings = computed(() => {
  const date = props.selectedDate;
  if (!date) return [];
  return props.bookings
    .filter((b) => b.date === date)
    .sort((a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? ''));
});

function timeOf(booking: Booking) {
  return booking.start_time?.slice(0, 5) ?? '—';
}

function employeeOf(booking: Booking) {
  return booking.employee_id ? props.employeeNames[booking.employee_id] : null;
}

const STATUS_TONE: Record<string, string> = {
  confirmed: 'success',
  in_progress: 'info',
  completed: 'neutral',
  no_show: 'error',
  cancelled: 'error',
  pending_approval: 'warning',
};

const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmada',
  in_progress: 'En curso',
  completed: 'Atendida',
  no_show: 'No asistió',
  cancelled: 'Cancelada',
  pending_approval: 'Por aprobar',
};

function toneOf(booking: Booking) {
  return STATUS_TONE[booking.status ?? ''] ?? 'neutral';
}

function labelOf(booking: Booking) {
  return STATUS_LABEL[booking.status ?? ''] ?? booking.status ?? '';
}

// ─── Lordicon del CTA de cierre ─────────────────────────────
let ensureLordiconOnce: Promise<void> | null = null;
function ensureLordicon(): Promise<void> {
  ensureLordiconOnce ??= import('@lordicon/element').then((m) => m.defineElement());
  return ensureLordiconOnce;
}

onMounted(() => {
  void ensureLordicon();
});

/** Con movimiento reducido el loop deja el icono en el frame 0: fijarlo al final */
function onIconReady(event: Event) {
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const icon = event.currentTarget as (HTMLElement & { seek?: (target: string) => void }) | null;
  try {
    icon?.seek?.('end');
  } catch {
    /* noop */
  }
}
</script>

<style scoped>
.awp {
  --panel-hairline: rgb(var(--v-theme-surface), 0.14);
  --panel-soft: rgb(var(--v-theme-surface), 0.64);
  --panel-faint: rgb(var(--v-theme-surface), 0.42);
  --panel-hover: rgb(var(--v-theme-surface), 0.07);
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
}

.v-theme--dark .awp {
  --panel-hairline: rgb(var(--v-theme-on-surface), 0.14);
  --panel-soft: rgb(var(--v-theme-on-surface), 0.64);
  --panel-faint: rgb(var(--v-theme-on-surface), 0.44);
  --panel-hover: rgb(var(--v-theme-on-surface), 0.07);
  background: rgb(var(--v-theme-surface-variant));
  color: rgb(var(--v-theme-on-surface));
}

.awp--panel {
  padding: 16px 24px 24px;
}

.awp--dialog {
  padding: calc(8px + env(safe-area-inset-top, 0px)) 20px
    calc(18px + env(safe-area-inset-bottom, 0px));
}

/* ═══ Cabecera ═══ */
.awp__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 52px;
  border-bottom: 1px solid var(--panel-hairline);
  margin-bottom: 20px;
}

.awp--dialog .awp__brand {
  padding-left: 0;
}

.awp__brand-label {
  min-width: 0;
  overflow: hidden;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
  color: var(--panel-faint);
}

.awp__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  margin-left: auto;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--panel-soft);
  cursor: pointer;
}

.awp__close:active {
  background: var(--panel-hover);
}

.awp__close:focus-visible {
  outline: 2px solid rgb(var(--v-theme-surface), 0.7);
  outline-offset: 2px;
}

.awp__head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--panel-hairline);
}

.awp__eyebrow {
  font-size: 9px;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--panel-faint);
}

.awp__title {
  margin: 0;
  font-size: 17px;
  line-height: 1.35;
  font-weight: 700;
  color: currentColor;
}

.awp__meta {
  font-size: 11px;
  line-height: 1.6;
  font-variant-numeric: tabular-nums;
  color: var(--panel-soft);
}

.awp__seals {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 10px;
}

.awp__seal {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 22px;
  padding: 2px 8px;
  border: 1px solid var(--panel-hairline);
  border-radius: 4px;
  font-size: 9px;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--panel-soft);
}

.awp__seal--closed {
  color: currentColor;
}

.awp__seal--closed :deep(.v-icon) {
  color: rgb(var(--v-theme-success));
}

.awp__seal--pending {
  border-style: dashed;
  border-color: rgb(var(--v-theme-warning), 0.55);
  color: var(--panel-soft);
}

.awp__seal-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgb(var(--v-theme-warning));
}

/* ═══ Lista ═══ */
.awp__list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
  padding: 8px 0;
}

.awp__list::-webkit-scrollbar {
  display: none;
}

.awp__booking {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  min-height: 44px;
  padding: 12px 4px;
  border: 0;
  border-bottom: 1px solid var(--panel-hairline);
  border-radius: 6px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.awp__booking:last-of-type {
  border-bottom: 0;
}

.awp__booking:active {
  background: var(--panel-hover);
}

.awp__booking--cancelled {
  opacity: 0.5;
}

.awp__booking-time {
  flex-shrink: 0;
  padding-top: 1px;
  font-size: 11px;
  line-height: 1.4;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: currentColor;
}

.awp__booking-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.awp__booking-name {
  font-size: 12px;
  line-height: 1.45;
  font-weight: 600;
  color: currentColor;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.awp__booking-meta {
  font-size: 10px;
  line-height: 1.5;
  color: var(--panel-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.awp__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  padding: 1px 6px;
  border: 1px solid var(--panel-hairline);
  font-size: 8.5px;
  line-height: 1.6;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--panel-soft);
}

.awp__dot {
  flex-shrink: 0;
  width: 5px;
  height: 5px;
  background: var(--panel-faint);
}

.awp__dot--success {
  background: rgb(var(--v-theme-success));
}
.awp__dot--info {
  background: rgb(var(--v-theme-info));
}
.awp__dot--warning {
  background: rgb(var(--v-theme-warning));
}
.awp__dot--error {
  background: rgb(var(--v-theme-error));
}
.awp__dot--neutral {
  background: var(--panel-faint);
}

.awp__empty {
  margin: 0;
  padding: 22px 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--panel-soft);
}

/* ═══ Bloqueos ═══ */
.awp__blocks {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 0 6px;
  margin-top: 10px;
  border-top: 1px solid var(--panel-hairline);
}

.awp__block {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  font-size: 10px;
  line-height: 1.4;
  color: var(--panel-soft);
}

.awp__block-icon {
  flex-shrink: 0;
  color: var(--panel-faint);
}

.awp__block-time {
  flex-shrink: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: currentColor;
}

.awp__block-reason {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.awp__block-release {
  flex-shrink: 0;
  min-height: 44px;
  padding: 4px 10px;
  border: 1px solid var(--panel-hairline);
  border-radius: 4px;
  background: transparent;
  color: var(--panel-soft);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}

.awp__block-release:active {
  background: var(--panel-hover);
}

/* ═══ Acciones ═══ */
.awp__actions {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 18px;
  border-top: 1px solid var(--panel-hairline);
}

/* Fila de acciones: escaneo QR (outlined) + cierre del día */
.awp__actions-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.awp__actions-row .awp__cta,
.awp__actions-row .awp__secondary {
  width: auto;
  flex: 1 1 auto;
  min-width: 0;
}

.awp__scan {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 0 0 auto;
  min-height: 52px;
  padding: 0 14px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    background-color 0.12s ease,
    transform 0.15s ease;
}

.awp__scan:active {
  background: var(--panel-hover);
  transform: scale(0.985);
}

.awp__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 52px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    filter 0.15s ease;
}

.v-theme--dark .awp__cta {
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
}

.awp__cta:active {
  transform: scale(0.985);
  filter: brightness(0.94);
}

.awp__cta-icon {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
}

.awp__secondary {
  width: 100%;
  min-height: 44px;
  border: 1px solid var(--panel-hairline);
  background: transparent;
  color: currentColor;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}

.awp__secondary:active {
  background: var(--panel-hover);
}

.awp__hint {
  margin: 0;
  font-size: 10px;
  line-height: 1.45;
  color: var(--panel-faint);
}

/* Opción temporal: permitir el cierre en días futuros (solo esta sesión) */
.awp__future {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px dashed var(--panel-hairline);
  border-radius: 14px;
}

.awp__future-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.awp__future-label {
  font-size: 11px;
  font-weight: 700;
  line-height: 1.3;
  color: inherit;
}

.awp__future-hint {
  font-size: 10px;
  line-height: 1.4;
  color: var(--panel-faint);
}

.awp__switch {
  position: relative;
  flex: 0 0 auto;
  width: 46px;
  height: 27px;
  padding: 0;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  background: transparent;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.awp__switch-knob {
  position: absolute;
  top: 50%;
  left: 3px;
  width: 19px;
  height: 19px;
  border-radius: 50%;
  background: rgb(var(--v-theme-on-surface));
  opacity: 0.55;
  transform: translateY(-50%);
  transition:
    transform 0.15s ease,
    opacity 0.15s ease,
    background-color 0.15s ease;
}

.awp__switch--on {
  border-color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-on-surface));
}

.awp__switch--on .awp__switch-knob {
  background: rgb(var(--v-theme-surface));
  opacity: 1;
  transform: translateY(-50%) translateX(19px);
}

.awp__switch:active {
  transform: scale(0.97);
}

.awp__empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex: 1 1 auto;
  padding: 30px 0;
  text-align: center;
  color: var(--panel-soft);
}

.awp__empty-state .awp__empty {
  max-width: 210px;
  padding: 0;
}

/* ═══ Panel desktop: más aire sin tocar la variante dialog ═══ */
.awp--panel {
  padding: 12px 18px 20px;
}

.awp--panel .awp__brand {
  height: 48px;
  padding-left: 0;
  margin-bottom: 18px;
}

.awp--panel .awp__brand-label {
  font-size: 10.5px;
  line-height: 1.5;
  letter-spacing: 0.16em;
  color: var(--panel-soft);
}

.awp--panel .awp__head {
  gap: 6px;
  padding: 2px 0 18px;
}

.awp--panel .awp__eyebrow {
  font-size: 9.5px;
  line-height: 1.5;
  letter-spacing: 0.14em;
}

.awp--panel .awp__title {
  font-size: 18px;
  line-height: 1.4;
  letter-spacing: -0.01em;
}

.awp--panel .awp__meta {
  margin-top: 2px;
  font-size: 11.5px;
  line-height: 1.5;
}

.awp--panel .awp__seals {
  gap: 8px;
  padding-top: 8px;
}

.awp--panel .awp__list {
  padding: 8px 0;
}

.awp--panel .awp__booking {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  grid-template-areas:
    'time name chip'
    'meta meta meta';
  align-items: start;
  column-gap: 12px;
  row-gap: 4px;
  min-height: 48px;
  padding: 12px 8px;
  border-radius: 8px;
}

.awp--panel .awp__booking-main {
  display: contents;
}

.awp--panel .awp__booking-time {
  grid-area: time;
  padding-top: 1px;
  font-size: 11.5px;
  line-height: 1.5;
}

.awp--panel .awp__booking-name {
  grid-area: name;
  min-width: 0;
  font-size: 13px;
  line-height: 1.45;
  font-weight: 600;
}

.awp--panel .awp__booking-meta {
  grid-area: meta;
  min-width: 0;
  font-size: 10.5px;
  line-height: 1.5;
}

.awp--panel .awp__chip {
  grid-area: chip;
  justify-self: center;
  place-self: center;
}

.awp--panel .awp__chip {
  gap: 4px;
  padding: 2px 6px;
  font-size: 8.5px;
  line-height: 1.5;
  letter-spacing: 0.05em;
}

.awp--panel .awp__blocks {
  gap: 10px;
  padding: 14px 0 6px;
  margin-top: 8px;
}

.awp--panel .awp__block {
  gap: 8px;
  min-height: 40px;
  font-size: 10.5px;
  line-height: 1.5;
}

.awp--panel .awp__actions {
  gap: 10px;
  padding-top: 14px;
}

.awp--panel .awp__secondary {
  min-height: 46px;
  font-size: 10.5px;
  letter-spacing: 0.08em;
}

.awp--panel .awp__hint {
  font-size: 10.5px;
  line-height: 1.55;
}

.awp--panel .awp__empty {
  padding: 22px 4px;
  font-size: 12.5px;
  line-height: 1.6;
}

.awp--panel .awp__empty-state {
  gap: 12px;
  padding: 36px 0;
}

@media (max-width: 699px) {
  .awp--panel {
    padding: 8px 16px 16px;
  }

  .awp--dialog {
    padding-right: 16px;
    padding-left: 16px;
  }

  .awp__title {
    font-size: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .awp__booking,
  .awp__cta {
    transition: none;
  }

  .awp__cta:active {
    transform: none;
  }
}
</style>
