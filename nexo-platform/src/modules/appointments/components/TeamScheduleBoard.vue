<template>
  <div class="team-board">
    <!-- Navegación: selector de mes + navegación del día + resumen -->
    <div class="tsb-nav">
      <div class="tsb-nav__month">
        <v-btn
          icon
          size="small"
          variant="text"
          aria-label="Mes anterior"
          class="tsb-nav__btn"
          @click="changeMonth(-1)"
        >
          <v-icon>mdi-chevron-left</v-icon>
        </v-btn>

        <v-menu
          v-model="monthMenuOpen"
          :close-on-content-click="false"
          location="bottom start"
          offset="6"
        >
          <template #activator="{ props: menuProps }">
            <button
              v-bind="menuProps"
              type="button"
              class="tsb-nav__month-btn"
              aria-label="Elegir mes"
            >
              <v-icon size="18" aria-hidden="true">mdi-calendar-month-outline</v-icon>
              <span class="text-capitalize">{{ monthLabel }}</span>
              <v-icon size="16" aria-hidden="true">mdi-chevron-down</v-icon>
            </button>
          </template>

          <v-sheet class="tsb-month-picker" rounded="lg">
            <div class="tsb-month-picker__head">
              <v-btn
                icon
                size="small"
                variant="text"
                :disabled="pickerYear <= MIN_YEAR"
                aria-label="Año anterior"
                @click="pickerYear--"
              >
                <v-icon>mdi-chevron-left</v-icon>
              </v-btn>
              <span>{{ pickerYear }}</span>
              <v-btn
                icon
                size="small"
                variant="text"
                :disabled="pickerYear >= MAX_YEAR"
                aria-label="Año siguiente"
                @click="pickerYear++"
              >
                <v-icon>mdi-chevron-right</v-icon>
              </v-btn>
            </div>
            <div class="tsb-month-picker__grid">
              <button
                v-for="(name, i) in MONTH_NAMES"
                :key="name"
                type="button"
                class="tsb-month-picker__month text-capitalize"
                :class="{
                  'tsb-month-picker__month--active':
                    pickerYear === selectedYear && i + 1 === selectedMonth,
                }"
                @click="selectMonth(i + 1)"
              >
                {{ name.slice(0, 3) }}
              </button>
            </div>
          </v-sheet>
        </v-menu>

        <v-btn
          icon
          size="small"
          variant="text"
          aria-label="Mes siguiente"
          class="tsb-nav__btn"
          @click="changeMonth(1)"
        >
          <v-icon>mdi-chevron-right</v-icon>
        </v-btn>
      </div>

      <div class="tsb-nav__day">
        <v-btn
          icon
          size="small"
          variant="text"
          aria-label="Día anterior"
          class="tsb-nav__btn"
          @click="changeDay(-1)"
        >
          <v-icon>mdi-chevron-left</v-icon>
        </v-btn>
        <v-btn
          size="small"
          variant="tonal"
          color="primary"
          rounded="lg"
          class="tsb-nav__today"
          @click="changeDay(0)"
        >
          Hoy
        </v-btn>
        <span class="tsb-nav__date text-capitalize">
          {{ dayLabel }}
        </span>
        <v-btn
          icon
          size="small"
          variant="text"
          aria-label="Día siguiente"
          class="tsb-nav__btn"
          @click="changeDay(1)"
        >
          <v-icon>mdi-chevron-right</v-icon>
        </v-btn>
      </div>

      <div v-if="!loading && columns.length" class="tsb-nav__summary">
        <span class="tsb-stat">
          <span class="tsb-stat__dot" style="background: rgb(var(--v-theme-primary))" />
          {{ totalBookings }} {{ totalBookings === 1 ? 'cita' : 'citas' }}
        </span>
        <span v-if="attendedCount > 0" class="tsb-stat">
          <span class="tsb-stat__dot" style="background: rgb(var(--v-theme-success))" />
          {{ attendedCount }} atendidas
        </span>
        <span v-if="inProgressCount > 0" class="tsb-stat">
          <span class="tsb-stat__dot" style="background: rgb(var(--v-theme-info))" />
          {{ inProgressCount }} en curso
        </span>
      </div>
    </div>

    <div v-if="loading" class="tsb-loading">
      <v-skeleton-loader
        v-for="i in 4"
        :key="i"
        type="article, actions"
        boilerplate
        class="tsb-loading__col"
      />
    </div>

    <EmptyState
      v-else-if="columns.length === 0"
      icon="mdi-account-group-outline"
      title="No hay empleados activos"
      description="Activa empleados desde la sección Empleados para ver sus agendas en esta vista."
    />

    <!-- Grilla diaria: columnas por empleado, bloques por hora -->
    <div v-else class="board-scroll">
      <div class="board-grid" :style="{ '--hour-h': `${hourH}px` }">
        <!-- Franja de horas -->
        <div class="time-gutter">
          <div class="gutter-header" />
          <div
            v-for="hour in hours"
            :key="hour"
            class="gutter-hour text-caption text-medium-emphasis"
          >
            {{ `${String(hour).padStart(2, '0')}:00` }}
          </div>
        </div>

        <!-- Columna por empleado -->
        <div
          v-for="col in columns"
          :key="col.employeeId"
          class="employee-column"
        >
          <div
            class="column-header"
            :style="{ borderTopColor: col.employeeColor || undefined }"
            :title="`Abrir la agenda de ${col.employeeName}`"
            @click="$emit('select-employee', col.employeeId)"
          >
            <span
              class="column-avatar"
              :style="{
                backgroundColor:
                  col.employeeColor || 'rgb(var(--v-theme-primary))',
              }"
              aria-hidden="true"
            >
              {{ initials(col) }}
            </span>
            <span class="column-header-copy">
              <span class="column-name text-truncate">{{ col.employeeName }}</span>
              <span class="column-meta">
                {{ col.bookings.length }}
                {{ col.bookings.length === 1 ? 'cita' : 'citas' }}
              </span>
            </span>
            <v-icon size="16" class="column-open-icon" aria-hidden="true">
              mdi-chevron-right
            </v-icon>
          </div>

          <div class="column-body">
            <div
              v-for="hour in hours.slice(0, hours.length - 1)"
              :key="`line-${col.employeeId}-${hour}`"
              class="hour-line"
              :style="{ top: `${(hour - startHour) * hourH}px` }"
            />
            <div
              v-if="nowTop !== null"
              class="now-line"
              :style="{ top: `${nowTop}px` }"
              aria-hidden="true"
            />
            <div
              v-for="b in col.bookings"
              :key="b.id"
              class="booking-block"
              :class="[
                `booking-block--${b.status}`,
                { 'booking-block--compact': isCompact(b) },
              ]"
              :style="blockStyle(b)"
              :title="`${b.start_time?.slice(0, 5)}–${b.end_time?.slice(0, 5)} · ${b.service?.name ?? ''} · ${b.customer_name ?? ''}`"
              @click="$emit('open-booking', b)"
            >
              <div class="booking-block__title text-caption font-weight-semibold text-truncate">
                {{ b.start_time?.slice(0, 5) }} {{ b.service?.name ?? 'Servicio' }}
              </div>
              <div class="text-caption text-truncate booking-block__customer">
                {{ b.customer_name || 'Cliente' }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import EmptyState from '@/shared/components/EmptyState.vue';
import { bookingRepository } from '../repositories/booking.repository';
import type { Booking } from '../types/booking.types';

interface BoardEmployee {
  id: string;
  first_name: string;
  last_name: string;
  color?: string | null;
}

const props = defineProps<{
  date: string;
  employees: BoardEmployee[];
}>();

const emit = defineEmits<{
  'change-date': [date: string];
  'open-booking': [booking: Booking];
  'select-employee': [employeeId: string];
}>();

const hourH = 56;
const loading = ref(false);
const bookings = ref<Booking[]>([]);

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const DEFAULT_START = 9;
const DEFAULT_END = 20;
/** Rango de años navegables (mismo criterio que el calendario mensual) */
const MIN_YEAR = 2026;
const MAX_YEAR = 2035;

const activeEmployeeIds = computed(() => new Set(props.employees.map((e) => e.id)));

const employeeNameById = computed(() => {
  const map: Record<string, string> = {};
  for (const e of props.employees) {
    map[e.id] = `${e.first_name} ${e.last_name}`;
  }
  return map;
});

const dayBookings = computed(() =>
  bookings.value.filter(
    (b) => b.date === props.date && b.employee_id && activeEmployeeIds.value.has(b.employee_id),
  ),
);

function toMinutes(time?: string | null): number {
  if (!time) return 0;
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

const startHour = computed(() => {
  let min = Number.POSITIVE_INFINITY;
  for (const b of dayBookings.value) {
    min = Math.min(min, Math.floor(toMinutes(b.start_time) / 60));
  }
  if (!Number.isFinite(min)) return DEFAULT_START;
  return Math.max(0, Math.min(min, DEFAULT_START));
});

const endHour = computed(() => {
  let max = 0;
  for (const b of dayBookings.value) {
    max = Math.max(max, Math.ceil(toMinutes(b.end_time) / 60));
  }
  const fallback = startHour.value + 8;
  return Math.min(24, Math.max(max === 0 ? fallback : max, DEFAULT_END));
});

const hours = computed(() => {
  const list: number[] = [];
  for (let h = startHour.value; h <= endHour.value; h++) list.push(h);
  return list;
});

interface Column {
  employeeId: string;
  employeeName: string;
  employeeColor?: string | null;
  bookings: Booking[];
}

const columns = computed<Column[]>(() =>
  props.employees.map((e) => ({
    employeeId: e.id,
    employeeName: employeeNameById.value[e.id] ?? `${e.first_name} ${e.last_name}`,
    employeeColor: e.color,
    bookings: dayBookings.value
      .filter((b) => b.employee_id === e.id)
      .sort((a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? '')),
  })),
);

const totalBookings = computed(() => dayBookings.value.length);
const attendedCount = computed(
  () => dayBookings.value.filter((b) => b.status === 'completed').length,
);
const inProgressCount = computed(
  () => dayBookings.value.filter((b) => b.status === 'in_progress').length,
);

function initials(col: Column): string {
  const employee = props.employees.find((e) => e.id === col.employeeId);
  const value = `${employee?.first_name?.charAt(0) ?? ''}${employee?.last_name?.charAt(0) ?? ''}`;
  return value.toUpperCase() || '?';
}

function blockStyle(b: Booking): Record<string, string> {
  const startMin = toMinutes(b.start_time);
  const endMin = Math.max(startMin + 15, toMinutes(b.end_time));
  const top = ((startMin - startHour.value * 60) / 60) * hourH;
  const height = Math.max(((endMin - startMin) / 60) * hourH - 2, 20);
  const style: Record<string, string> = { top: `${top}px`, height: `${height}px` };

  // Confirmadas/en curso toman el color distintivo del servicio;
  // el resto conserva el tinte de su estado (clases CSS).
  const color = b.service?.color;
  if (color && (b.status === 'confirmed' || b.status === 'in_progress')) {
    style.backgroundColor = `color-mix(in srgb, ${color} 16%, transparent)`;
    style.borderLeftColor = color;
  }
  return style;
}

function isCompact(b: Booking): boolean {
  return toMinutes(b.end_time) - toMinutes(b.start_time) < 45;
}

// ── Fecha / navegación ──────────────────────────────────────────────
function parseDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y || new Date().getFullYear(), (m || 1) - 1, d || 1, 12);
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function emitDate(year: number, month: number, day: number) {
  const maxDay = new Date(year, month, 0).getDate();
  emit(
    'change-date',
    toIsoDate(new Date(year, month - 1, Math.min(Math.max(day, 1), maxDay), 12)),
  );
}

const selectedBase = computed(() => (props.date ? parseDate(props.date) : new Date()));
const selectedYear = computed(() => selectedBase.value.getFullYear());
const selectedMonth = computed(() => selectedBase.value.getMonth() + 1);
const monthLabel = computed(
  () => `${MONTH_NAMES[selectedMonth.value - 1]} ${selectedYear.value}`,
);

const dayLabel = computed(() => {
  if (!props.date) return '';
  return selectedBase.value.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
});

function changeDay(days: number) {
  const base = days === 0 ? new Date() : props.date ? parseDate(props.date) : new Date();
  if (days !== 0) base.setDate(base.getDate() + days);
  emit('change-date', toIsoDate(base));
}

function changeMonth(delta: number) {
  const total = selectedYear.value * 12 + (selectedMonth.value - 1) + delta;
  const year = Math.floor(total / 12);
  if (year < MIN_YEAR || year > MAX_YEAR) return;
  emitDate(year, (total % 12) + 1, selectedBase.value.getDate());
}

// ── Selector de mes ─────────────────────────────────────────────────
const monthMenuOpen = ref(false);
const pickerYear = ref(selectedYear.value);

watch(
  () => props.date,
  () => {
    pickerYear.value = selectedYear.value;
  },
  { immediate: true },
);

watch(monthMenuOpen, (open) => {
  if (open) pickerYear.value = selectedYear.value;
});

function selectMonth(month: number) {
  monthMenuOpen.value = false;
  emitDate(pickerYear.value, month, selectedBase.value.getDate());
}

// ── Línea de «ahora» ────────────────────────────────────────────────
const nowMinutes = ref<number | null>(null);
let nowTimer: ReturnType<typeof setInterval> | undefined;

function updateNow() {
  const now = new Date();
  nowMinutes.value = now.getHours() * 60 + now.getMinutes();
}

const nowTop = computed(() => {
  if (!props.date || props.date !== toIsoDate(new Date()) || nowMinutes.value === null) {
    return null;
  }
  const top = ((nowMinutes.value - startHour.value * 60) / 60) * hourH;
  return top >= 0 ? top : null;
});

async function fetchBookings() {
  if (!props.date) {
    bookings.value = [];
    return;
  }
  loading.value = true;
  try {
    const data = await bookingRepository.getByFilters({
      date_from: props.date,
      date_to: props.date,
    });
    bookings.value = data.filter((b) => b.status !== 'cancelled');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  fetchBookings();
  updateNow();
  nowTimer = setInterval(updateNow, 60000);
});

onUnmounted(() => {
  if (nowTimer) clearInterval(nowTimer);
});

watch(() => props.date, fetchBookings);
</script>

<style scoped>
/* Navegación: mes (izq.), día (centro) y resumen (der.); ceden con wrap */
.tsb-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  min-width: 0;
  margin-bottom: 16px;
}

.tsb-nav__month {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.tsb-nav__month-btn {
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.tsb-nav__month-btn:hover {
  border-color: rgb(var(--v-border-strong));
  background: rgb(var(--v-theme-surface-variant));
}

.tsb-nav__month-btn:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

/* Selector de mes */
.tsb-month-picker {
  width: 264px;
  padding: 12px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.18);
}

.tsb-month-picker__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 14px;
  font-weight: 600;
}

.tsb-month-picker__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.tsb-month-picker__month {
  all: unset;
  box-sizing: border-box;
  padding: 9px 0;
  border-radius: 8px;
  font-size: 13px;
  text-align: center;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.tsb-month-picker__month:hover {
  background: rgb(var(--v-theme-surface-variant));
}

.tsb-month-picker__month:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.tsb-month-picker__month--active {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-weight: 600;
}

.tsb-nav__day {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex: 1 1 280px;
  min-width: 0;
}

.tsb-nav__btn,
.tsb-nav__today {
  flex: 0 0 auto;
  min-width: 44px;
}

.tsb-nav__date {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tsb-nav__summary {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-muted);
}

.tsb-stat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.tsb-stat__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* Carga */
.tsb-loading {
  display: flex;
  gap: 12px;
  overflow: hidden;
  padding-bottom: 8px;
}

.tsb-loading__col {
  flex: 1 1 180px;
  min-width: 180px;
}

/* Grilla */
.board-scroll {
  overflow-x: auto;
  padding-bottom: 8px;
}

.board-grid {
  display: flex;
  min-width: fit-content;
}

.time-gutter {
  width: 56px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}

.gutter-header {
  height: 52px;
  flex-shrink: 0;
}

.gutter-hour {
  height: var(--hour-h);
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding-right: 10px;
  transform: translateY(-8px);
  font-variant-numeric: tabular-nums;
}

.employee-column {
  width: 200px;
  flex-shrink: 0;
  border-left: 1px solid rgb(var(--v-border));
}

.column-header {
  height: 52px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  padding: 0 10px 0 12px;
  border-bottom: 1px solid rgb(var(--v-border));
  border-top: 3px solid rgb(var(--v-theme-primary));
  transition: background-color 0.15s ease;
}

.column-header:hover {
  background-color: color-mix(in srgb, rgb(var(--v-theme-primary)) 8%, transparent);
}

.column-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 50%;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.column-header-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.column-name {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.25;
}

.column-meta {
  font-size: 11px;
  line-height: 1.25;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.column-open-icon {
  flex-shrink: 0;
  color: var(--text-muted);
  opacity: 0;
  transition: opacity 0.15s ease;
}

.column-header:hover .column-open-icon {
  opacity: 0.7;
}

.column-body {
  position: relative;
  height: calc((v-bind(hours.length) - 1) * var(--hour-h));
}

.hour-line {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px dashed rgb(var(--v-border));
}

.now-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  margin-top: -1px;
  background: rgb(var(--v-theme-primary));
  z-index: 2;
  pointer-events: none;
}

.booking-block {
  position: absolute;
  left: 4px;
  right: 4px;
  padding: 3px 7px;
  border-radius: 6px;
  overflow: hidden;
  border-left: 3px solid rgb(var(--v-theme-primary));
  background-color: color-mix(in srgb, rgb(var(--v-theme-primary)) 12%, transparent);
  cursor: pointer;
  transition: filter 0.15s ease;
}

.booking-block:hover {
  filter: brightness(0.96);
}

.booking-block__title {
  line-height: 1.3;
}

.booking-block__customer {
  color: var(--text-muted);
  line-height: 1.3;
}

.booking-block--compact .booking-block__customer {
  display: none;
}

.booking-block--pending_approval {
  border-left-color: rgb(var(--v-theme-warning));
  background-color: color-mix(in srgb, rgb(var(--v-theme-warning)) 14%, transparent);
}

.booking-block--completed {
  border-left-color: rgb(var(--v-theme-success));
  background-color: color-mix(in srgb, rgb(var(--v-theme-success)) 12%, transparent);
}

.booking-block--no_show {
  border-left-color: rgb(var(--v-theme-error));
  background-color: color-mix(in srgb, rgb(var(--v-theme-error)) 10%, transparent);
  text-decoration: line-through;
}

@media (max-width: 900px) {
  .tsb-nav__summary {
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 599px) {
  .tsb-nav {
    gap: 8px;
  }

  .tsb-nav__month {
    flex: 1 1 auto;
    justify-content: space-between;
  }

  .tsb-nav__day {
    flex: 1 1 100%;
    order: 3;
  }

  .tsb-nav__summary {
    order: 2;
    width: auto;
  }

  .tsb-nav__date {
    font-size: 13px;
  }

  .tsb-nav__today {
    min-width: 56px;
    padding: 0 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tsb-nav__month-btn,
  .column-header,
  .column-open-icon,
  .booking-block {
    transition: none;
  }
}
</style>
