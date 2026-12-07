<template>
  <div class="schedule-step">
    <v-alert
      v-if="!employees.length"
      type="warning"
      variant="tonal"
      class="mb-4"
      icon="mdi-account-off-outline"
    >
      Este servicio todavía no tiene especialistas disponibles.
      <v-btn
        variant="text"
        size="small"
        color="primary"
        class="ml-1"
        @click="emit('changeService')"
      >
        Elegir otro servicio
      </v-btn>
    </v-alert>

    <template v-else>
      <section class="schedule-block" aria-labelledby="who-label">
        <h3 id="who-label" class="schedule-label">¿Con quién?</h3>
        <div class="who" role="group" aria-label="Especialista">
          <button
            v-if="employees.length > 1"
            type="button"
            class="who__chip"
            :class="{ 'is-active': !scope }"
            :aria-pressed="!scope"
            @click="emit('update:scope', null)"
          >
            <span class="who__avatar who__avatar--any">
              <v-icon size="16">mdi-account-switch-outline</v-icon>
            </span>
            Cualquiera
          </button>
          <button
            v-for="employee in employees"
            :key="employee.id"
            type="button"
            class="who__chip"
            :class="{ 'is-active': scope === employee.id }"
            :aria-pressed="scope === employee.id"
            @click="emit('update:scope', employee.id)"
          >
            <span class="who__avatar" :style="{ backgroundColor: employee.color }">
              {{ initials(employee) }}
            </span>
            {{ employee.first_name }}
          </button>
        </div>
      </section>

      <section class="schedule-block" aria-labelledby="day-label">
        <div class="schedule-block__head">
          <h3 id="day-label" class="schedule-label">Elige el día</h3>
          <span v-if="autoAdvanced" class="schedule-hint">
            Te mostramos el próximo día con horarios
          </span>
        </div>

        <div class="day-strip" role="listbox" aria-label="Próximos 14 días">
          <button
            v-for="date in dates"
            :key="date"
            type="button"
            role="option"
            class="day"
            :class="{
              'is-selected': date === selectedDate,
              'is-empty': dayState(date) === 'empty',
              'is-loading': dayState(date) === 'loading',
            }"
            :aria-selected="date === selectedDate"
            :title="formatLongDate(date)"
            @click="emit('update:selectedDate', date)"
          >
            <span class="day__weekday">{{ isToday(date) ? 'Hoy' : formatWeekdayShort(date) }}</span>
            <span class="day__number">{{ dayOfMonth(date) }}</span>
            <span class="day__month">{{ formatMonthShort(date) }}</span>
            <span class="day__state">{{ dayChipLabel(date) }}</span>
          </button>
        </div>
      </section>

      <section class="schedule-block" aria-labelledby="time-label">
        <div class="schedule-block__head">
          <h3 id="time-label" class="schedule-label">
            {{ selectedDateLabel }}
          </h3>
          <span v-if="availableCount" class="schedule-hint">
            {{ availableCount }} {{ availableCount === 1 ? 'horario' : 'horarios' }}
          </span>
        </div>

        <v-alert
          v-if="dayError"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-3"
          icon="mdi-alert-circle-outline"
        >
          {{ dayError }}
          <v-btn
            variant="text"
            size="small"
            class="ml-1"
            @click="emit('retry')"
          >
            Reintentar
          </v-btn>
        </v-alert>

        <div v-if="isDayLoading" class="slots-loading" aria-hidden="true">
          <span v-for="i in 8" :key="i" class="slot-skeleton" />
        </div>

        <template v-else-if="availableCount">
          <div
            v-for="period in periods"
            :key="period.key"
            class="period"
          >
            <span class="period__label">{{ period.label }}</span>
            <div class="period__slots">
              <button
                v-for="slot in period.slots"
                :key="`${slot.start_time}-${slot.employee_id}`"
                type="button"
                class="slot"
                :class="{ 'is-selected': isSelected(slot) }"
                :aria-pressed="isSelected(slot)"
                @click="emit('selectTime', formatTime(slot.start_time))"
              >
                {{ formatTime(slot.start_time) }}
              </button>
            </div>
          </div>

          <div v-if="windows.length" class="windows">
            <span class="period__label">Horario flexible</span>
            <div
              v-for="window in windows"
              :key="windowKey(window)"
              class="window"
            >
              <p class="window__range">
                <v-icon size="15">mdi-clock-outline</v-icon>
                Disponible de {{ formatTime(window.start_time) }} a
                {{ formatTime(window.end_time) }}
              </p>
              <div class="window__controls">
                <v-text-field
                  v-model="windowTimes[windowKey(window)]"
                  type="time"
                  label="Elige tu hora"
                  density="compact"
                  variant="outlined"
                  hide-details
                  :min="formatTime(window.start_time)"
                  :max="maxWindowStart(window)"
                />
                <v-btn
                  color="primary"
                  variant="tonal"
                  size="small"
                  @click="chooseWindow(window)"
                >
                  Elegir
                </v-btn>
              </div>
            </div>
            <p v-if="windowError" class="window__error">{{ windowError }}</p>
          </div>

          <div v-if="selectedTime && !waitlistMode" class="chosen">
            <v-icon size="18" color="primary">mdi-check-circle</v-icon>
            <span>
              Elegiste <strong>{{ formatTime(selectedTime) }}</strong>
              <template v-if="assignedEmployee"> con {{ assignedEmployee.first_name }}</template>
            </span>
          </div>
          <p v-else-if="!waitlistMode" class="schedule-nudge">
            Elige una hora para continuar.
          </p>

          <button
            type="button"
            class="waitlist-link"
            @click="emit('openWaitlist')"
          >
            <v-icon size="15">mdi-clock-alert-outline</v-icon>
            ¿Ningún horario te sirve? Avísame si se libera
          </button>
        </template>

        <div v-else-if="!dayError" class="empty-day">
          <template v-if="occupiedLoading">
            <v-progress-circular indeterminate size="24" color="primary" />
            <p>Comprobando horarios…</p>
          </template>
          <template v-else-if="occupied.length">
            <v-icon size="34" color="medium-emphasis">mdi-calendar-remove-outline</v-icon>
            <h4>Este día está completo</h4>
            <p>Puedes anotarte en la lista de espera y te avisamos si se libera un horario.</p>
            <v-btn
              v-if="!waitlistMode"
              variant="tonal"
              color="primary"
              @click="emit('openWaitlist')"
            >
              Avísame si se libera
            </v-btn>
          </template>
          <template v-else>
            <v-icon size="34" color="medium-emphasis">mdi-calendar-off-outline</v-icon>
            <h4>No hay horarios este día</h4>
            <p>Prueba con otra fecha de la lista o busca el siguiente día disponible.</p>
            <div class="empty-day__actions">
              <v-btn variant="tonal" color="primary" @click="emit('selectNext')">
                Ver el siguiente día con horarios
              </v-btn>
              <v-btn
                v-if="scope"
                variant="text"
                color="primary"
                size="small"
                @click="emit('update:scope', null)"
              >
                Ver con cualquier especialista
              </v-btn>
            </div>
          </template>
        </div>

        <v-expand-transition>
          <div v-if="waitlistMode" class="waitlist">
            <div class="waitlist__head">
              <div>
                <h4>Lista de espera</h4>
                <p>
                  Elige hasta 3 horarios ocupados de este día. Te avisaremos si alguno se
                  libera.
                </p>
              </div>
              <v-btn
                icon="mdi-close"
                variant="text"
                size="small"
                aria-label="Cerrar lista de espera"
                @click="emit('closeWaitlist')"
              />
            </div>

            <div v-if="occupiedLoading" class="waitlist__loading">
              <v-progress-circular indeterminate size="20" color="primary" />
              <span>Cargando horarios ocupados…</span>
            </div>
            <p v-else-if="!occupied.length" class="waitlist__empty">
              No hay horarios ocupados que mostrar para este día.
            </p>
            <div v-else class="waitlist__chips">
              <button
                v-for="slot in occupied"
                :key="slot.start_time"
                type="button"
                class="waitlist-chip"
                :class="{ 'is-selected': waitlistTimes.includes(slot.start_time) }"
                :aria-pressed="waitlistTimes.includes(slot.start_time)"
                @click="toggleWaitlistTime(slot.start_time)"
              >
                {{ formatTime(slot.start_time) }}
              </button>
            </div>
            <p class="waitlist__hint">
              {{ waitlistTimes.length }} de 3 seleccionados
            </p>
          </div>
        </v-expand-transition>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Employee } from '../../types/employee.types';
import type { Service } from '../../types/service.types';
import type {
  BookableSlot,
  DayAvailability,
  OccupiedSlot,
} from '../../composables/useBookingAvailability';
import {
  dayOfMonth,
  formatLongDate,
  formatMonthShort,
  formatTime,
  formatWeekdayShort,
  minutesToTime,
  timeToMinutes,
  toLocalIso,
} from '../../utils/booking-date';

const props = defineProps<{
  service: Service;
  employees: Employee[];
  scope: string | null;
  dates: string[];
  days: Record<string, DayAvailability>;
  selectedDate: string;
  selectedTime: string;
  waitlistMode: boolean;
  waitlistTimes: string[];
  occupied: OccupiedSlot[];
  occupiedLoading: boolean;
  autoAdvanced: boolean;
}>();

const emit = defineEmits<{
  'update:scope': [value: string | null];
  'update:selectedDate': [value: string];
  selectTime: [value: string];
  'update:waitlistTimes': [value: string[]];
  openWaitlist: [];
  closeWaitlist: [];
  selectNext: [];
  changeService: [];
  retry: [];
}>();

const today = toLocalIso();
const windowTimes = ref<Record<string, string>>({});
const windowError = ref('');

const selectedDay = computed(() => props.days[props.selectedDate]);
const isDayLoading = computed(() => !selectedDay.value || selectedDay.value.loading);
const dayError = computed(() => selectedDay.value?.error ?? '');
const slots = computed<BookableSlot[]>(() => selectedDay.value?.slots ?? []);
const availableCount = computed(() => slots.value.length);

const fixedSlots = computed(() => slots.value.filter((slot) => slot.slot_type !== 'window'));
const windows = computed(() => slots.value.filter((slot) => slot.slot_type === 'window'));

const periods = computed(() => {
  const definitions = [
    { key: 'morning', label: 'Mañana', from: 0, to: 12 * 60 },
    { key: 'afternoon', label: 'Tarde', from: 12 * 60, to: 18 * 60 },
    { key: 'evening', label: 'Noche', from: 18 * 60, to: 24 * 60 },
  ];
  return definitions
    .map((definition) => ({
      ...definition,
      slots: fixedSlots.value.filter((slot) => {
        const minutes = timeToMinutes(slot.start_time);
        return minutes >= definition.from && minutes < definition.to;
      }),
    }))
    .filter((period) => period.slots.length > 0);
});

const selectedDateLabel = computed(() => formatLongDate(props.selectedDate));

const selectedSlot = computed<BookableSlot | null>(() => {
  if (!props.selectedTime) return null;
  return (
    slots.value.find((slot) =>
      slot.slot_type === 'window'
        ? fitsWindow(props.selectedTime, slot)
        : formatTime(slot.start_time) === formatTime(props.selectedTime),
    ) ?? null
  );
});

const assignedEmployee = computed<Employee | null>(() => {
  if (props.scope) {
    return props.employees.find((employee) => employee.id === props.scope) ?? null;
  }
  const employeeId = selectedSlot.value?.employee_id;
  return employeeId
    ? props.employees.find((employee) => employee.id === employeeId) ?? null
    : null;
});

function dayState(date: string): 'loading' | 'empty' | 'available' {
  const day = props.days[date];
  if (!day || day.loading) return 'loading';
  return day.slots.length ? 'available' : 'empty';
}

function dayChipLabel(date: string): string {
  const day = props.days[date];
  if (!day || day.loading) return '…';
  if (!day.slots.length) return 'Sin cupo';
  if (day.slots.some((slot) => slot.slot_type === 'window')) return 'Disponible';
  if (!props.scope && props.employees.length > 1) return 'Disponible';
  return `${day.slots.length} ${day.slots.length === 1 ? 'hueco' : 'huecos'}`;
}

function isToday(date: string): boolean {
  return date === today;
}

function initials(employee: Employee): string {
  return `${(employee.first_name || '')[0] ?? ''}${(employee.last_name || '')[0] ?? ''}`;
}

function isSelected(slot: BookableSlot): boolean {
  return formatTime(slot.start_time) === formatTime(props.selectedTime);
}

function windowKey(slot: BookableSlot): string {
  return `${slot.start_time}-${slot.end_time}-${slot.employee_id}`;
}

function fitsWindow(time: string, window: BookableSlot): boolean {
  const start = timeToMinutes(window.start_time);
  const end = timeToMinutes(window.end_time);
  const value = timeToMinutes(time);
  return value >= start && value + props.service.duration_minutes <= end;
}

function maxWindowStart(window: BookableSlot): string {
  return minutesToTime(timeToMinutes(window.end_time) - props.service.duration_minutes);
}

function chooseWindow(window: BookableSlot): void {
  const value = windowTimes.value[windowKey(window)] ?? '';
  if (!value) {
    windowError.value = 'Indica una hora para continuar.';
    return;
  }
  if (!fitsWindow(value, window)) {
    windowError.value = `Elige una hora entre ${formatTime(window.start_time)} y ${maxWindowStart(window)}.`;
    return;
  }
  windowError.value = '';
  emit('selectTime', value);
}

function toggleWaitlistTime(time: string): void {
  const next = props.waitlistTimes.includes(time)
    ? props.waitlistTimes.filter((item) => item !== time)
    : [...props.waitlistTimes, time].slice(0, 3);
  emit('update:waitlistTimes', next);
}
</script>

<style scoped>
.schedule-block {
  margin-bottom: 26px;
}

.schedule-block:last-child {
  margin-bottom: 0;
}

.schedule-block__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.schedule-label {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
  margin: 0 0 10px;
  color: rgb(var(--v-theme-on-surface));
}

.schedule-block__head .schedule-label {
  margin-bottom: 0;
}

.schedule-hint {
  font-size: 11.5px;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.who {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: thin;
}

.who__chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  padding: 6px 12px 6px 6px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface), 0.78);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    color 0.16s ease;
}

.who__chip:hover {
  border-color: rgb(var(--v-theme-primary), 0.45);
}

.who__chip.is-active {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.06);
  color: rgb(var(--v-theme-on-surface));
}

.who__chip:focus-visible,
.day:focus-visible,
.slot:focus-visible,
.waitlist-chip:focus-visible,
.waitlist-link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.who__avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  flex-shrink: 0;
}

.who__avatar--any {
  background: rgb(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-primary));
}

.day-strip {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 0 6px;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
}

.day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  flex: 0 0 66px;
  padding: 9px 4px 7px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
  scroll-snap-align: start;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;
}

.day:hover {
  border-color: rgb(var(--v-theme-primary), 0.45);
}

.day.is-selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.06);
}

.day.is-empty {
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.day__weekday {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: capitalize;
}

.day__number {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.day__month {
  font-size: 10px;
  text-transform: capitalize;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.day__state {
  margin-top: 3px;
  font-size: 9.5px;
  font-weight: 600;
  white-space: nowrap;
  color: rgb(var(--v-theme-primary));
}

.day.is-empty .day__state,
.day.is-loading .day__state {
  color: rgb(var(--v-theme-on-surface), 0.45);
}

.day.is-selected .day__state {
  color: rgb(var(--v-theme-primary));
}

.period {
  margin-bottom: 14px;
}

.period__label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.48);
  margin-bottom: 7px;
}

.period__slots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
  gap: 7px;
}

.slot {
  min-height: 42px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;
}

.slot:hover {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primary));
}

.slot.is-selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}

.slots-loading {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
  gap: 7px;
}

.slot-skeleton {
  height: 42px;
  border-radius: 10px;
  background: rgb(var(--v-theme-surface-variant));
  animation: slot-pulse 1.4s ease-in-out infinite;
}

@keyframes slot-pulse {
  0%,
  100% {
    opacity: 0.55;
  }

  50% {
    opacity: 1;
  }
}

.windows {
  margin: 6px 0 14px;
}

.window {
  border: 1px solid rgb(var(--v-border));
  border-radius: 12px;
  padding: 10px 12px;
  margin-bottom: 8px;
}

.window__range {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0 0 8px;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.62);
}

.window__controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.window__controls :deep(.v-field) {
  max-width: 160px;
}

.window__error {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgb(var(--v-theme-error));
}

.chosen {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-top: 4px;
  padding: 7px 12px;
  border-radius: 999px;
  background: rgb(var(--v-theme-primary), 0.08);
  color: rgb(var(--v-theme-on-surface));
  font-size: 12.5px;
}

.schedule-nudge {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.waitlist-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 12px;
  padding: 0;
  border: none;
  background: transparent;
  color: rgb(var(--v-theme-primary));
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.waitlist-link:hover {
  text-decoration: underline;
}

.empty-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
  padding: 30px 16px;
  border: 1px dashed rgb(var(--v-border));
  border-radius: 14px;
  background: rgb(var(--v-theme-surface-variant), 0.25);
}

.empty-day h4 {
  margin: 2px 0 0;
  font-size: 15px;
  font-weight: 700;
}

.empty-day p {
  margin: 0;
  max-width: 40ch;
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.empty-day__actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin-top: 10px;
}

.waitlist {
  margin-top: 16px;
  padding: 14px;
  border: 1px solid rgb(var(--v-theme-primary), 0.25);
  border-radius: 14px;
  background: rgb(var(--v-theme-primary), 0.04);
}

.waitlist__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.waitlist__head h4 {
  margin: 0 0 3px;
  font-size: 14px;
  font-weight: 700;
}

.waitlist__head p {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.62);
  max-width: 52ch;
}

.waitlist__loading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.waitlist__empty {
  margin: 10px 0 0;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.waitlist__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 12px;
}

.waitlist-chip {
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 9px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.waitlist-chip.is-selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}

.waitlist__hint {
  margin: 8px 0 0;
  font-size: 11px;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

@media (max-width: 600px) {
  .period__slots,
  .slots-loading {
    grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .slot-skeleton {
    animation: none;
  }

  .who__chip,
  .day,
  .slot {
    transition: none;
  }
}
</style>
