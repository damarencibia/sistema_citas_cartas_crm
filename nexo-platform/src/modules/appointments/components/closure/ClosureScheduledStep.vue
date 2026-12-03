<template>
  <section class="cs" aria-labelledby="closure-scheduled-title">
    <header class="cs__head">
      <div class="cs__heading">
        <span id="closure-scheduled-title" class="cs__kicker">Programadas</span>
        <p class="cs__copy">
          Marca cada cita para cuadrar la atención del día.
        </p>
      </div>
      <button
        v-if="pendingBookings.length > 0"
        type="button"
        class="cs__bulk"
        :disabled="closed || isFutureDate"
        @click="emit('markAllAttended', pendingBookings)"
      >
        <v-icon size="16" aria-hidden="true">mdi-check-all</v-icon>
        Marcar todas · {{ pendingBookings.length }}
      </button>
    </header>

    <div class="cs__filters" role="group" aria-label="Filtrar citas del día">
      <button
        v-for="option in filterOptions"
        :key="option.value"
        type="button"
        class="cs__filter"
        :class="{ 'cs__filter--active': filter === option.value }"
        :aria-pressed="filter === option.value"
        @click="emit('update:filter', option.value)"
      >
        {{ option.label }}
        <span class="cs__filter-count">{{ option.count }}</span>
      </button>
    </div>

    <div v-if="filteredBookings.length === 0" class="cs__empty">
      <v-icon size="26" aria-hidden="true">mdi-calendar-blank-outline</v-icon>
      <p>{{ emptyCopy }}</p>
    </div>

    <div v-else class="cs__rows">
      <article
        v-for="booking in filteredBookings"
        :key="booking.id"
        class="cs__row"
        :class="{
          'cs__row--flash': flashedId === booking.id,
          'cs__row--cancelled': booking.status === 'cancelled',
        }"
      >
        <span class="cs__time">{{ formatTime(booking.start_time) }}</span>

        <div class="cs__main">
          <span class="cs__name">{{ booking.customer_name || 'Sin nombre' }}</span>
          <span class="cs__service">{{ booking.service?.name || 'Servicio' }}</span>
        </div>

        <div class="cs__actions">
          <div v-if="canMark(booking)" class="cs__mark-group">
            <button
              type="button"
              class="cs__mark cs__mark--yes"
              :disabled="closed || isFutureDate"
              :aria-label="`Marcar a ${booking.customer_name || 'este cliente'} como asistió`"
              @click="emit('markAttended', booking)"
            >
              <v-icon size="15" aria-hidden="true">mdi-check</v-icon>
              <span>Asistió</span>
            </button>
            <button
              type="button"
              class="cs__mark cs__mark--no"
              :disabled="closed || isFutureDate"
              :aria-label="`Marcar a ${booking.customer_name || 'este cliente'} como no asistió`"
              @click="emit('markNoShow', booking)"
            >
              <v-icon size="15" aria-hidden="true">mdi-close</v-icon>
              <span>No asistió</span>
            </button>
          </div>

          <v-menu
            v-else-if="booking.status === 'completed' || booking.status === 'no_show'"
            location="bottom end"
          >
            <template #activator="{ props: menuProps }">
              <button
                v-bind="menuProps"
                type="button"
                class="cs__status"
                :class="`cs__status--${statusTone(booking)}`"
                :disabled="closed || isFutureDate"
              >
                <span class="cs__status-dot" aria-hidden="true" />
                {{ statusLabel(booking) }}
                <v-icon size="14" aria-hidden="true">mdi-chevron-down</v-icon>
              </button>
            </template>

            <v-list density="compact" class="cs__menu">
              <v-list-item
                v-if="booking.status === 'completed'"
                @click="emit('markNoShow', booking)"
              >
                <v-list-item-title class="text-caption">
                  Marcar no asistió
                </v-list-item-title>
              </v-list-item>
              <v-list-item v-else @click="emit('markAttended', booking)">
                <v-list-item-title class="text-caption">
                  Marcar asistió
                </v-list-item-title>
              </v-list-item>
              <v-list-item @click="emit('cancelSelection', booking)">
                <v-list-item-title class="text-caption">
                  Volver a pendiente
                </v-list-item-title>
              </v-list-item>
            </v-list>
          </v-menu>

          <span
            v-else
            class="cs__status cs__status--muted"
            :aria-label="`Estado: ${statusLabel(booking)}`"
          >
            <span class="cs__status-dot" aria-hidden="true" />
            {{ statusLabel(booking) }}
          </span>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Booking } from '../../types/booking.types';
import type { ClosureFilter, ClosureSummary } from './types';

const props = defineProps<{
  bookings: Booking[];
  filter: ClosureFilter;
  summary: ClosureSummary;
  closed: boolean;
  isFutureDate: boolean;
  flashedId: string | null;
}>();

const emit = defineEmits<{
  'update:filter': [value: ClosureFilter];
  markAttended: [booking: Booking];
  markNoShow: [booking: Booking];
  cancelSelection: [booking: Booking];
  markAllAttended: [bookings: Booking[]];
}>();

const isPending = (booking: Booking) =>
  booking.status === 'confirmed' || booking.status === 'in_progress';

const canMark = (booking: Booking) => isPending(booking);

const pendingBookings = computed(() => props.bookings.filter(isPending));

const filterOptions = computed(() => [
  { value: 'all' as const, label: 'Todas', count: props.bookings.length },
  { value: 'pending' as const, label: 'Pendientes', count: props.summary.pending },
  { value: 'attended' as const, label: 'Asistieron', count: props.summary.attended },
  { value: 'no_show' as const, label: 'No asistieron', count: props.summary.noShows },
]);

const filteredBookings = computed(() => {
  switch (props.filter) {
    case 'pending':
      return props.bookings.filter(isPending);
    case 'attended':
      return props.bookings.filter((booking) => booking.status === 'completed');
    case 'no_show':
      return props.bookings.filter((booking) => booking.status === 'no_show');
    default:
      return props.bookings;
  }
});

const emptyCopy = computed(() => {
  switch (props.filter) {
    case 'pending':
      return 'No quedan citas pendientes. Todo está marcado.';
    case 'attended':
      return 'Aún no hay asistencias marcadas.';
    case 'no_show':
      return 'Nadie faltó en esta vista.';
    default:
      return 'Sin citas programadas para este día.';
  }
});

function formatTime(time: string): string {
  return time?.slice(0, 5) || '';
}

function statusTone(booking: Booking): string {
  switch (booking.status) {
    case 'completed':
      return 'success';
    case 'no_show':
      return 'error';
    case 'cancelled':
      return 'muted';
    default:
      return 'pending';
  }
}

function statusLabel(booking: Booking): string {
  switch (booking.status) {
    case 'completed':
      return 'Asistió';
    case 'no_show':
      return 'No asistió';
    case 'cancelled':
      return 'Cancelada';
    case 'in_progress':
      return 'En curso';
    case 'pending_approval':
      return 'Por aprobar';
    default:
      return 'Pendiente';
  }
}
</script>

<style scoped>
.cs {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.cs__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.cs__heading {
  min-width: 0;
}

.cs__kicker {
  display: block;
  margin-bottom: 5px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.cs__copy {
  max-width: 46ch;
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.68));
}

.cs__bulk {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  border-radius: 6px;
  background: transparent;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.72));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.12s ease, border-color 0.12s ease;
}

.cs__bulk:not(:disabled):active {
  background: rgb(var(--v-theme-on-surface), 0.07);
}

.cs__bulk:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.cs__filters {
  display: flex;
  align-items: center;
  gap: 22px;
  overflow-x: auto;
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  scrollbar-width: none;
}

.cs__filters::-webkit-scrollbar {
  display: none;
}

.cs__filter {
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 42px;
  margin-bottom: -1px;
  border-bottom: 2px solid transparent;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.52));
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.12s ease, border-color 0.12s ease;
}

.cs__filter:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.cs__filter--active {
  border-bottom-color: rgb(var(--v-theme-on-surface), 0.85);
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
}

.cs__filter-count {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-on-surface), 0.38);
}

.cs__filter--active .cs__filter-count {
  color: rgb(var(--v-theme-on-surface), 0.62);
}

.cs__rows {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.cs__row {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  min-height: 64px;
  padding: 9px 2px;
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  transition: background-color 0.35s ease;
}

.cs__row--cancelled {
  opacity: 0.55;
}

.cs__row--flash {
  background: rgb(var(--v-theme-on-surface), 0.055);
}

.cs__time {
  align-self: start;
  padding-top: 3px;
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
}

.cs__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cs__name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
}

.cs__service {
  overflow: hidden;
  font-size: 11px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.cs__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.cs__mark-group {
  display: flex;
  gap: 6px;
}

.cs__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.14));
  border-radius: 6px;
  background: transparent;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.72));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;
}

.cs__mark--yes:not(:disabled):active {
  border-color: rgb(var(--v-theme-success), 0.45);
  background: rgb(var(--v-theme-success), 0.1);
  color: rgb(var(--v-theme-success));
}

.cs__mark--no:not(:disabled):active {
  border-color: rgb(var(--v-theme-error), 0.4);
  background: rgb(var(--v-theme-error), 0.08);
  color: rgb(var(--v-theme-error));
}

.cs__mark:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.cs__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 38px;
  padding: 0 9px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.68));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
}

.cs__status:disabled {
  cursor: default;
}

.cs__status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgb(var(--v-theme-on-surface), 0.35);
}

.cs__status--success .cs__status-dot {
  background: rgb(var(--v-theme-success));
}

.cs__status--error .cs__status-dot {
  background: rgb(var(--v-theme-error));
}

.cs__status--pending .cs__status-dot {
  background: rgb(var(--v-theme-warning));
}

.cs__status--muted .cs__status-dot {
  background: rgb(var(--v-theme-on-surface), 0.28);
}

.cs__menu {
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.cs__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 16px;
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  text-align: center;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.5));
}

.cs__empty p {
  max-width: 38ch;
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
}

@media (pointer: coarse) {
  .cs__bulk,
  .cs__mark,
  .cs__status {
    min-height: 44px;
  }
}

@media (max-width: 620px) {
  .cs__head {
    flex-direction: column;
    align-items: stretch;
  }

  .cs__bulk {
    align-self: flex-start;
  }

  .cs__row {
    grid-template-columns: 50px minmax(0, 1fr);
    align-items: start;
    gap: 10px;
    padding: 12px 0;
  }

  .cs__actions {
    grid-column: 2;
    justify-content: flex-start;
  }

  .cs__mark {
    padding: 0 9px;
  }
}

@media (max-width: 390px) {
  .cs__mark-group {
    width: 100%;
  }

  .cs__mark {
    flex: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cs__row,
  .cs__bulk,
  .cs__mark,
  .cs__filter {
    transition: none;
  }
}
</style>
