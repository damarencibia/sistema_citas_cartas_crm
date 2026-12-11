<template>
  <div class="stats">
    <header class="stats__head">
      <div class="stats__heading">
        <p class="stats__kicker">{{ scopeKicker }}</p>
        <h1 class="stats__title">Estadísticas</h1>
        <p class="stats__meta">
          {{ periodInfo.label }}
          <span class="stats__meta-sep" aria-hidden="true">·</span>
          {{ scopeMeta }}
        </p>
      </div>

      <div class="stats__controls">
        <div v-if="isAdminScope" class="stats__employee">
          <v-menu v-model="employeeMenuOpen" :offset="[0, 6]" location="bottom start">
            <template #activator="{ props: activatorProps }">
              <button
                v-bind="activatorProps"
                type="button"
                class="stats-emp"
                :class="{ 'stats-emp--open': employeeMenuOpen }"
                :aria-label="`Filtrar por empleado: ${selectedEmployeeName ?? 'Todo el negocio'}`"
                :aria-expanded="employeeMenuOpen"
                aria-haspopup="listbox"
              >
                <span class="stats-emp__avatar" aria-hidden="true">
                  <v-icon v-if="!selectedEmployee" size="16">mdi-account-group-outline</v-icon>
                  <span v-else class="stats-emp__initials">{{ employeeInitials(selectedEmployee) }}</span>
                  <i
                    v-if="selectedEmployee"
                    class="stats-emp__dot"
                    :style="{ backgroundColor: selectedEmployee.color }"
                  />
                </span>
                <span class="stats-emp__copy">
                  <span class="stats-emp__label">Empleado</span>
                  <span class="stats-emp__value">{{ selectedEmployeeName ?? 'Todo el negocio' }}</span>
                </span>
                <v-icon class="stats-emp__chevron" size="17" aria-hidden="true">mdi-chevron-down</v-icon>
              </button>
            </template>

            <v-sheet class="stats-emp-menu" rounded="xl">
              <button
                type="button"
                class="stats-emp-menu__item"
                :class="{ 'stats-emp-menu__item--active': selectedEmployeeId === 'all' }"
                role="option"
                :aria-selected="selectedEmployeeId === 'all'"
                @click="selectEmployee('all')"
              >
                <span class="stats-emp-menu__avatar" aria-hidden="true">
                  <v-icon size="16">mdi-account-group-outline</v-icon>
                </span>
                <span class="stats-emp-menu__text">
                  <span class="stats-emp-menu__name">Todo el negocio</span>
                  <span class="stats-emp-menu__meta">Actividad de todos</span>
                </span>
                <v-icon v-if="selectedEmployeeId === 'all'" size="16" aria-hidden="true">mdi-check</v-icon>
              </button>

              <div v-if="employeeStore.activeEmployees.length" class="stats-emp-menu__divider" />

              <button
                v-for="employee in employeeStore.activeEmployees"
                :key="employee.id"
                type="button"
                class="stats-emp-menu__item"
                :class="{ 'stats-emp-menu__item--active': selectedEmployeeId === employee.id }"
                role="option"
                :aria-selected="selectedEmployeeId === employee.id"
                @click="selectEmployee(employee.id)"
              >
                <span class="stats-emp-menu__avatar" aria-hidden="true">
                  <span class="stats-emp__initials">{{ employeeInitials(employee) }}</span>
                  <i
                    class="stats-emp__dot"
                    :style="{ backgroundColor: employee.color }"
                    aria-hidden="true"
                  />
                </span>
                <span class="stats-emp-menu__text">
                  <span class="stats-emp-menu__name">
                    {{ `${employee.first_name ?? ''} ${employee.last_name ?? ''}`.trim() || 'Empleado' }}
                  </span>
                  <span class="stats-emp-menu__meta">{{ employee.role ?? 'Empleado' }}</span>
                </span>
                <v-icon v-if="selectedEmployeeId === employee.id" size="16" aria-hidden="true">mdi-check</v-icon>
              </button>

              <p v-if="!employeeStore.activeEmployees.length" class="stats-emp-menu__empty">
                No hay empleados activos
              </p>
            </v-sheet>
          </v-menu>
        </div>

        <div class="stats-seg" role="tablist" aria-label="Periodo">
          <button
            v-for="p in periods"
            :key="p.key"
            type="button"
            role="tab"
            class="stats-seg__btn"
            :class="{ 'stats-seg__btn--active': period === p.key }"
            :aria-selected="period === p.key"
            @click="setPeriod(p.key)"
          >
            {{ p.label }}
          </button>
        </div>
      </div>
    </header>

    <div class="stats__toolbar">
      <div class="stats__nav" aria-label="Navegar periodo">
        <button
          type="button"
          class="stats__nav-btn"
          aria-label="Periodo anterior"
          @click="shiftPeriod(-1)"
        >
          <v-icon size="18" aria-hidden="true">mdi-chevron-left</v-icon>
        </button>
        <span class="stats__nav-label">{{ periodInfo.label }}</span>
        <button
          type="button"
          class="stats__nav-btn"
          aria-label="Periodo siguiente"
          :disabled="!canGoNext"
          @click="shiftPeriod(1)"
        >
          <v-icon size="18" aria-hidden="true">mdi-chevron-right</v-icon>
        </button>
        <button type="button" class="stats__today" @click="goToToday">Hoy</button>
      </div>

      <span v-if="!loading" class="stats__compared">
        <v-icon size="13" aria-hidden="true">mdi-compare-horizontal</v-icon>
        vs {{ periodInfo.previousLabel }}
      </span>

      <v-progress-linear
        v-if="loading"
        indeterminate
        height="2"
        color="primary"
        rounded
        class="stats__progress"
      />
    </div>

    <v-alert
      v-if="loadError"
      type="warning"
      variant="tonal"
      density="comfortable"
      class="mb-4"
      closable
    >
      <div class="d-flex align-center flex-wrap ga-2">
        <span>No se pudieron cargar las estadísticas.</span>
        <v-btn
          size="x-small"
          variant="tonal"
          color="primary"
          @click="load"
        >
          Reintentar
        </v-btn>
      </div>
    </v-alert>

    <EmptyState
      v-if="!isAdminScope && ready && !loading && !myEmployeeId"
      title="Sin perfil de trabajador"
      description="No hay un perfil de empleado vinculado a tu cuenta. Contacta a un administrador."
      icon="mdi-account-badge-outline"
    />

    <EmptyState
      v-else-if="ready && !loading && aggregate.total === 0 && !loadError"
      title="Sin datos en el periodo"
      description="No hay citas registradas para los filtros seleccionados. Prueba con otro periodo o empleado."
      icon="mdi-chart-box-outline"
    />

    <template v-else-if="!loadError">
      <!-- ═══ KPIs ═══ -->
      <section class="stats-kpis" aria-label="Indicadores clave">
        <article
          v-for="kpi in kpis"
          :key="kpi.key"
          class="stats-kpi"
          :class="{ 'stats-kpi--loading': loading }"
        >
          <div class="stats-kpi__top">
            <span
              class="stats-kpi__icon"
              :style="{
                backgroundColor: `rgba(var(--v-theme-${kpi.color}), 0.1)`,
                color: `rgb(var(--v-theme-${kpi.color}))`,
              }"
              aria-hidden="true"
            >
              <v-icon size="17">{{ kpi.icon }}</v-icon>
            </span>

            <span
              v-if="kpi.delta !== undefined && kpi.delta !== null"
              class="stats-kpi__delta"
              :class="{
                'stats-kpi__delta--down': kpi.delta < 0,
                'stats-kpi__delta--flat': kpi.delta === 0,
              }"
              :title="`vs ${periodInfo.previousLabel}`"
            >
              <v-icon size="12" aria-hidden="true">
                {{
                  kpi.delta > 0 ? 'mdi-arrow-top-right' : kpi.delta < 0 ? 'mdi-arrow-bottom-right' : 'mdi-minus'
                }}
              </v-icon>
              {{ kpi.delta > 0 ? '+' : '' }}{{ kpi.delta }}%
            </span>
          </div>

          <div class="stats-kpi__value">{{ kpi.value }}</div>
          <div class="stats-kpi__label">{{ kpi.label }}</div>
          <div class="stats-kpi__hint">{{ kpi.hint }}</div>

          <div v-if="kpi.progress !== undefined" class="stats-meter">
            <span
              class="stats-meter__fill"
              :style="{
                width: `${kpi.progress}%`,
                backgroundColor: `rgb(var(--v-theme-${kpi.color}))`,
              }"
            />
          </div>
        </article>
      </section>

      <!-- ═══ Cuadrícula ═══ -->
      <div class="stats-grid">
        <!-- Tendencia -->
        <section class="stats-card stats-grid__wide">
          <div class="stats-card__head">
            <div>
              <h2 class="stats-card__title">Actividad {{ trendLabel }}</h2>
              <p class="stats-card__hint">{{ trendHint }}</p>
            </div>
            <div class="stats-legend" aria-hidden="true">
              <span v-for="seg in trendLegend" :key="seg.key" class="stats-legend__item">
                <i :style="{ backgroundColor: `rgb(var(--v-theme-${seg.color}))` }" />
                {{ seg.label }}
              </span>
            </div>
          </div>

          <div class="stats-chart" :class="`stats-chart--${period}`">
            <div
              v-for="bucket in aggregate.series"
              :key="bucket.key"
              class="stats-chart__col"
              :title="chartTitle(bucket)"
            >
              <span class="stats-chart__count">{{ bucket.total > 0 ? bucket.total : '' }}</span>
              <div class="stats-chart__bars">
                <span
                  v-for="seg in trendSegments(bucket)"
                  :key="seg.key"
                  class="stats-chart__seg"
                  :style="{
                    height: `${seg.pct}%`,
                    backgroundColor: `rgb(var(--v-theme-${seg.color}))`,
                  }"
                />
              </div>
              <span class="stats-chart__label">{{ bucket.label }}</span>
            </div>
          </div>
        </section>

        <!-- Estado -->
        <section class="stats-card stats-grid__side">
          <div class="stats-card__head">
            <h2 class="stats-card__title">Estado de las citas</h2>
          </div>

          <div class="stats-stack" aria-hidden="true">
            <span
              v-for="seg in statusSegments"
              :key="seg.key"
              class="stats-stack__seg"
              :style="{ width: `${seg.pct}%`, backgroundColor: `rgb(var(--v-theme-${seg.color}))` }"
            />
          </div>

          <ul class="stats-list">
            <li v-for="seg in statusSegments" :key="seg.key" class="stats-list__item">
              <span
                class="stats-list__dot"
                :style="{ backgroundColor: `rgb(var(--v-theme-${seg.color}))` }"
                aria-hidden="true"
              />
              <span class="stats-list__label">{{ seg.label }}</span>
              <span class="stats-list__value">{{ seg.count }}</span>
              <span class="stats-list__pct">{{ seg.pctLabel }}</span>
            </li>
          </ul>

          <div class="stats-card__foot">
            <span>Tasa de asistencia</span>
            <strong>{{ formatPct(aggregate.attendanceRate) }}</strong>
          </div>
        </section>

        <!-- Horas pico -->
        <section class="stats-card stats-grid__half">
          <div class="stats-card__head">
            <div>
              <h2 class="stats-card__title">Horas de mayor demanda</h2>
              <p class="stats-card__hint">{{ peakHint }}</p>
            </div>
          </div>

          <div class="stats-hours">
            <div
              v-for="hour in aggregate.peakHours"
              :key="hour.key"
              class="stats-hours__col"
              :title="`${hour.fullLabel} · ${hour.count} citas`"
            >
              <div
                class="stats-hours__bar"
                :class="{ 'stats-hours__bar--peak': hour.count > 0 && hour.count === hourMax }"
                :style="{ height: `${hourPct(hour.count)}%` }"
              />
              <span class="stats-hours__label">{{ hour.label }}</span>
            </div>
          </div>
        </section>

        <!-- Días de la semana -->
        <section class="stats-card stats-grid__half">
          <div class="stats-card__head">
            <div>
              <h2 class="stats-card__title">Distribución semanal</h2>
              <p class="stats-card__hint">Citas por día de la semana</p>
            </div>
          </div>

          <div class="stats-week">
            <div
              v-for="day in aggregate.weekdays"
              :key="day.key"
              class="stats-week__col"
              :title="`${day.fullLabel} · ${day.count}`"
            >
              <span class="stats-week__value">{{ day.count > 0 ? day.count : '' }}</span>
              <div class="stats-week__track">
                <span
                  class="stats-week__fill"
                  :class="{ 'stats-week__fill--peak': day.count > 0 && day.count === weekdayMax }"
                  :style="{ height: `${weekdayPct(day.count)}%` }"
                />
              </div>
              <span class="stats-week__label">{{ day.label }}</span>
            </div>
          </div>
        </section>

        <!-- Servicios -->
        <section class="stats-card stats-grid__wide">
          <div class="stats-card__head">
            <div>
              <h2 class="stats-card__title">Servicios más solicitados</h2>
              <p class="stats-card__hint">Ranking por citas registradas en el periodo</p>
            </div>
          </div>

          <div class="stats-tablewrap">
            <table class="stats-table">
              <thead>
                <tr>
                  <th>Servicio</th>
                  <th class="num">Citas</th>
                  <th class="num">Completadas</th>
                  <th class="num">No show</th>
                  <th class="num">Ingresos</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="service in topServices" :key="service.key">
                  <td class="stats-table__name">
                    <span
                      class="stats-dot"
                      :style="{ backgroundColor: service.color ?? `rgb(var(--v-theme-primary))` }"
                      aria-hidden="true"
                    />
                    <span class="stats-table__truncate" :title="service.name">{{ service.name }}</span>
                  </td>
                  <td class="num">{{ service.bookings }}</td>
                  <td class="num">{{ service.completed }}</td>
                  <td class="num">{{ service.noShow }}</td>
                  <td class="num">{{ formatCurrencyTotals(service.revenueByCurrency) }}</td>
                </tr>
                <tr v-if="!topServices.length">
                  <td colspan="5" class="stats-table__empty">Sin datos en el periodo</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Origen -->
        <section class="stats-card stats-grid__side">
          <div class="stats-card__head">
            <div>
              <h2 class="stats-card__title">Canal de reserva</h2>
              <p class="stats-card__hint">Cómo llegan las citas</p>
            </div>
          </div>

          <ul class="stats-list stats-list--spaced">
            <li v-for="source in sourceRows" :key="source.key" class="stats-list__item">
              <span class="stats-list__label">{{ source.label }}</span>
              <span class="stats-list__value">{{ source.count }}</span>
              <span class="stats-list__pct">{{ source.pctLabel }}</span>
            </li>
            <li v-if="!sourceRows.length" class="stats-table__empty">Sin datos en el periodo</li>
          </ul>
        </section>

        <!-- Empleados (admin scope, todo el equipo) -->
        <section v-if="showEmployeeRanking" class="stats-card stats-grid__full">
          <div class="stats-card__head">
            <div>
              <h2 class="stats-card__title">Rendimiento por empleado</h2>
              <p class="stats-card__hint">Actividad individual del periodo ordenada por citas completadas</p>
            </div>
          </div>

          <div class="stats-tablewrap">
            <table class="stats-table">
              <thead>
                <tr>
                  <th>Empleado</th>
                  <th class="num">Citas</th>
                  <th class="num">Completadas</th>
                  <th class="num">No show</th>
                  <th class="num">Asistencia</th>
                  <th class="num">Ingresos</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="employee in employeeRows" :key="employee.key">
                  <td class="stats-table__name">
                    <span
                      class="stats-dot"
                      :style="{ backgroundColor: employee.color ?? `rgb(var(--v-theme-primary))` }"
                      aria-hidden="true"
                    />
                    <span class="stats-table__truncate" :title="employee.name">{{ employee.name }}</span>
                  </td>
                  <td class="num">{{ employee.bookings }}</td>
                  <td class="num">{{ employee.completed }}</td>
                  <td class="num">{{ employee.noShow }}</td>
                  <td class="num">{{ formatPct(employee.attendanceRate) }}</td>
                  <td class="num">{{ formatCurrencyTotals(employee.revenueByCurrency) }}</td>
                </tr>
                <tr v-if="!employeeRows.length">
                  <td colspan="6" class="stats-table__empty">Sin datos en el periodo</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import EmptyState from '@/shared/components/EmptyState.vue';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import { useNotification } from '@/shared/composables/useNotification';
import { formatCurrencyTotals } from '@/shared/utils/format';
import { useEmployeeStore } from '../stores/employee.store';
import { bookingRepository } from '../repositories/booking.repository';
import { useOwnEmployee } from '../composables/useOwnEmployee';
import type { Booking } from '../types/booking.types';
import {
  canGoToNextPeriod,
  computeStats,
  formatPct,
  getPeriodInfo,
  percentDelta,
  shiftPeriodAnchor,
  TREND_SEGMENTS,
  STATUS_SEGMENTS,
} from '../utils/statistics';
import type { StatsPeriod, TrendBucket, TrendSegmentKey } from '../utils/statistics';

const workspaceStore = useWorkspaceStore();
const employeeStore = useEmployeeStore();
const notification = useNotification();
const { ownEmployeeId, resolveOwnEmployeeId } = useOwnEmployee();

const period = ref<StatsPeriod>('month');
const anchor = ref(new Date());
const loading = ref(true);
const ready = ref(false);
const loadError = ref(false);

const bookings = ref<Booking[]>([]);
const previousBookings = ref<Booking[]>([]);

const periods = [
  { key: 'day', label: 'Diaria' },
  { key: 'week', label: 'Semanal' },
  { key: 'month', label: 'Mensual' },
  { key: 'year', label: 'Anual' },
] as const;

const periodInfo = computed(() => getPeriodInfo(period.value, anchor.value));
const myEmployeeId = computed(() => ownEmployeeId.value);

const isAdminScope = computed(() => !workspaceStore.isWorkMode);

const selectedEmployeeId = ref<string>('all');
const employeeMenuOpen = ref(false);

const selectedEmployee = computed(() => {
  if (selectedEmployeeId.value === 'all') return null;
  return employeeStore.activeEmployees.find((e) => e.id === selectedEmployeeId.value) ?? null;
});

const selectedEmployeeName = computed(() => {
  const employee = selectedEmployee.value;
  if (!employee) return null;
  return `${employee.first_name ?? ''} ${employee.last_name ?? ''}`.trim() || null;
});

function employeeInitials(employee: { first_name?: string | null; last_name?: string | null }): string {
  const first = employee.first_name?.trim().charAt(0) ?? '';
  const last = employee.last_name?.trim().charAt(0) ?? '';
  return `${first}${last}`.toUpperCase() || 'E';
}

function selectEmployee(employeeId: string) {
  selectedEmployeeId.value = employeeId;
  employeeMenuOpen.value = false;
}

const scopeKicker = computed(() => (isAdminScope.value ? 'Actividad del negocio' : 'Tu actividad'));
const scopeMeta = computed(() => {
  if (!isAdminScope.value) return 'Rendimiento personal';
  if (selectedEmployeeId.value !== 'all' && selectedEmployeeName.value) return selectedEmployeeName.value;
  return 'Todo el equipo';
});

const aggregate = computed(() =>
  computeStats(bookings.value, period.value, periodInfo.value.from, periodInfo.value.to),
);

const previousAggregate = computed(() =>
  computeStats(
    previousBookings.value,
    period.value,
    periodInfo.value.previous.from,
    periodInfo.value.previous.to,
  ),
);

const periodLabels = computed(() => {
  switch (period.value) {
    case 'day':
      return { trend: 'por hora', hint: 'Citas registradas por hora' };
    case 'week':
      return { trend: 'por día', hint: 'Citas registradas por día' };
    case 'month':
      return { trend: 'por día', hint: 'Citas registradas por día' };
    case 'year':
      return { trend: 'por mes', hint: 'Citas registradas por mes' };
    default:
      return { trend: 'por día', hint: 'Citas registradas por día' };
  }
});
const trendLabel = computed(() => periodLabels.value.trend);
const trendHint = computed(() => `${periodLabels.value.hint} en ${periodInfo.value.label}`);

const trendLegend = TREND_SEGMENTS;

const kpis = computed(() => {
  const a = aggregate.value;
  const prev = previousAggregate.value;

  const completedDelta = percentDelta(a.completed, prev.completed);
  const customersDelta = percentDelta(a.uniqueCustomers, prev.uniqueCustomers);

  const revenue = formatCurrencyTotals(a.revenueByCurrency);
  const averageTicket = formatCurrencyTotals(a.averageTicketByCurrency);

  return [
    {
      key: 'completed',
      label: 'Citas completadas',
      value: String(a.completed),
      hint: `${a.total} citas en el periodo`,
      icon: 'mdi-calendar-check-outline',
      color: 'success',
      delta: completedDelta,
    },
    {
      key: 'revenue',
      label: 'Ingresos',
      value: revenue,
      hint: `Ticket medio: ${averageTicket}`,
      icon: 'mdi-cash-multiple',
      color: 'primary',
    },
    {
      key: 'attendance',
      label: 'Tasa de asistencia',
      value: formatPct(a.attendanceRate),
      hint: `${a.completed} atendidas de ${a.completed + a.noShow}`,
      icon: 'mdi-account-check-outline',
      color: 'info',
      progress: a.attendanceRate !== null ? Math.round(a.attendanceRate * 100) : 0,
    },
    {
      key: 'no-show',
      label: 'No asistieron',
      value: String(a.noShow),
      hint: `${formatPct(a.noShowRate)} de las citas`,
      icon: 'mdi-account-cancel-outline',
      color: 'warning',
    },
    {
      key: 'cancelled',
      label: 'Canceladas',
      value: String(a.cancelled),
      hint: `${formatPct(a.cancellationRate)} del total`,
      icon: 'mdi-calendar-remove-outline',
      color: 'error',
    },
    {
      key: 'customers',
      label: 'Clientes atendidos',
      value: String(a.uniqueCustomers),
      hint: 'Personas distintas atendidas',
      icon: 'mdi-account-group-outline',
      color: 'secondary',
      delta: customersDelta,
    },
  ];
});

const chartMax = computed(() => Math.max(1, ...aggregate.value.series.map((b) => b.total)));

function trendSegments(bucket: TrendBucket) {
  const values: Array<{ key: TrendSegmentKey; color: string; value: number }> = [
    { key: 'completed', color: 'success', value: bucket.completed },
    { key: 'confirmed', color: 'primary', value: bucket.confirmed },
    { key: 'pending', color: 'info', value: bucket.pending },
    { key: 'noShow', color: 'warning', value: bucket.noShow },
    { key: 'cancelled', color: 'error', value: bucket.cancelled },
  ];
  return values
    .filter((seg) => seg.value > 0)
    .map((seg) => ({ ...seg, pct: (seg.value / chartMax.value) * 100 }));
}

function chartTitle(bucket: TrendBucket): string {
  if (bucket.total === 0) return `${bucket.fullLabel} · sin citas`;
  const parts = [
    `${bucket.total} ${bucket.total === 1 ? 'cita' : 'citas'}`,
    `${bucket.completed} completadas`,
  ];
  if (bucket.noShow) parts.push(`${bucket.noShow} no show`);
  if (bucket.cancelled) parts.push(`${bucket.cancelled} canceladas`);
  return `${bucket.fullLabel} · ${parts.join(' · ')}`;
}

const statusSegments = computed(() => {
  const a = aggregate.value;
  const total = a.total;
  return STATUS_SEGMENTS.map((seg) => {
    const count = seg.pick(a);
    const ratio = total > 0 ? count / total : null;
    const pct = total > 0 ? (count / total) * 100 : 0;
    return {
      key: seg.key,
      label: seg.label,
      color: seg.color,
      count,
      pct,
      pctLabel: formatPct(ratio),
    };
  });
});

const hourMax = computed(() => Math.max(1, ...aggregate.value.peakHours.map((h) => h.count)));
function hourPct(count: number): number {
  return (count / hourMax.value) * 100;
}

const peakHint = computed(() => {
  const peak = aggregate.value.peakHour;
  if (!peak) return 'Aún no hay citas registradas en el periodo';
  const hour = Number(peak.key);
  const nextHour = String((hour + 1) % 24).padStart(2, '0');
  return `Pico a las ${peak.key}:00–${nextHour}:00 con ${peak.count} citas`;
});

const weekdayMax = computed(() => Math.max(1, ...aggregate.value.weekdays.map((d) => d.count)));
function weekdayPct(count: number): number {
  return (count / weekdayMax.value) * 100;
}

const sourceTotal = computed(() => aggregate.value.sources.reduce((sum, s) => sum + s.count, 0));
const sourceRows = computed(() =>
  aggregate.value.sources.map((s) => ({
    ...s,
    pct: sourceTotal.value > 0 ? s.count / sourceTotal.value : 0,
    pctLabel: formatPct(sourceTotal.value > 0 ? s.count / sourceTotal.value : null),
  })),
);

const topServices = computed(() => aggregate.value.topServices.slice(0, 6));

const showEmployeeRanking = computed(() => isAdminScope.value && selectedEmployeeId.value === 'all');
const employeeRows = computed(() => aggregate.value.employeeStats.slice(0, 8));

const canGoNext = computed(() => canGoToNextPeriod(period.value, anchor.value));

function setPeriod(p: StatsPeriod) {
  period.value = p;
}

function shiftPeriod(direction: -1 | 1) {
  anchor.value = shiftPeriodAnchor(period.value, anchor.value, direction);
}

function goToToday() {
  anchor.value = new Date();
}

let requestSeq = 0;

function currentEmployeeFilter(): string | null {
  if (!isAdminScope.value) return myEmployeeId.value;
  if (selectedEmployeeId.value === 'all') return null;
  return selectedEmployeeId.value;
}

async function load() {
  const seq = ++requestSeq;
  loadError.value = false;

  const employeeFilter = currentEmployeeFilter();

  // Empleado sin perfil vinculado: nada que mostrar.
  if (!isAdminScope.value && !employeeFilter) {
    bookings.value = [];
    previousBookings.value = [];
    loading.value = false;
    ready.value = true;
    return;
  }

  const range = periodInfo.value;
  loading.value = true;

  try {
    const [current, previous] = await Promise.all([
      bookingRepository.getByFilters({
        date_from: range.from,
        date_to: range.to,
        employee_id: employeeFilter,
        includeCancelled: true,
      }),
      bookingRepository.getByFilters({
        date_from: range.previous.from,
        date_to: range.previous.to,
        employee_id: employeeFilter,
        includeCancelled: true,
      }),
    ]);

    if (seq !== requestSeq) return;
    bookings.value = current;
    previousBookings.value = previous;
  } catch {
    if (seq !== requestSeq) return;
    loadError.value = true;
    bookings.value = [];
    previousBookings.value = [];
    notification.error('No se pudieron cargar las estadísticas');
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
      ready.value = true;
    }
  }
}

watch([period, anchor, selectedEmployeeId], () => {
  void load();
});

watch(isAdminScope, async (admin) => {
  selectedEmployeeId.value = 'all';
  if (admin) {
    await employeeStore.fetchEmployeesWithRoles().catch(() => undefined);
  } else {
    await resolveOwnEmployeeId().catch(() => undefined);
  }
  void load();
});

onMounted(async () => {
  if (isAdminScope.value) {
    await employeeStore.fetchEmployeesWithRoles().catch(() => undefined);
  } else {
    await resolveOwnEmployeeId().catch(() => undefined);
  }
  await load();
});
</script>

<style scoped>
/* ═══════ Lenguaje visual compartido con Agenda (agenda__card / panel Agenda) ═══════ */
.stats {
  min-width: 0;
  display: flex;
  flex-direction: column;
  color: var(--text-primary);
}

.stats__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: nowrap;
  margin-bottom: 12px;
}

.stats__heading {
  flex: 1 1 auto;
  min-width: 0;
}

.stats__kicker {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.stats__title {
  margin: 2px 0 0;
  font-size: 26px;
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.2;
  color: var(--text-primary);
}

.stats__meta {
  margin: 4px 0 0;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 13px;
  color: var(--text-muted);
}

.stats__meta-sep {
  color: var(--text-faint);
}

.stats__controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
  flex-wrap: nowrap;
}

.stats__employee {
  flex: 0 0 248px;
  min-width: 0;
}

/* Selector de empleado */
.stats-emp {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  width: 248px;
  min-width: 0;
  max-width: 248px;
  height: 42px;
  padding: 4px 10px 4px 5px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.13);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: var(--text-primary);
  cursor: pointer;
  text-align: left;
  box-shadow: inset 0 1px 0 rgb(var(--v-theme-on-surface), 0.03);
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.stats-emp:hover {
  border-color: rgb(var(--v-theme-primary), 0.32);
  background: rgb(var(--v-theme-on-surface), 0.025);
}

.stats-emp:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.stats-emp--open {
  border-color: rgb(var(--v-theme-primary), 0.48);
  box-shadow: 0 0 0 3px rgb(var(--v-theme-primary), 0.08);
}

.stats-emp--open .stats-emp__chevron {
  transform: rotate(180deg);
}

.stats-emp__avatar,
.stats-emp-menu__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: rgb(var(--v-theme-primary), 0.09);
  color: rgb(var(--v-theme-primary));
}

.stats-emp__avatar .stats-emp__dot,
.stats-emp-menu__avatar .stats-emp__dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 8px;
  height: 8px;
  border: 1.5px solid rgb(var(--v-theme-surface));
  border-radius: 999px;
  background: rgb(var(--v-theme-primary));
}

.stats-emp__initials {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.stats-emp__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 1px;
  flex: 1 1 auto;
  min-width: 0;
}

.stats-emp__label {
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.07em;
  line-height: 1.1;
  text-transform: uppercase;
  color: var(--text-muted);
}

.stats-emp__value {
  display: block;
  width: 100%;
  max-width: 172px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--text-primary);
}

.stats-emp__chevron {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--text-muted);
  transition: transform 0.15s ease;
}

.stats-emp-menu {
  width: 284px;
  max-width: calc(100vw - 24px);
  padding: 6px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 16px 42px rgb(0 0 0 / 0.14);
}

.stats-emp-menu__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--text-primary);
  cursor: pointer;
  text-align: left;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.stats-emp-menu__item:hover {
  background: rgb(var(--v-theme-on-surface), 0.05);
}

.stats-emp-menu__item--active {
  background: rgb(var(--v-theme-primary), 0.08);
}

.stats-emp-menu__item--active .stats-emp-menu__name {
  color: rgb(var(--v-theme-primary));
}

.stats-emp-menu__avatar {
  width: 32px;
  height: 32px;
  background: rgb(var(--v-theme-primary), 0.1);
}

.stats-emp-menu__text {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1px;
  flex: 1 1 auto;
  min-width: 0;
}

.stats-emp-menu__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
}

.stats-emp-menu__meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10px;
  line-height: 1.2;
  color: var(--text-muted);
}

.stats-emp-menu__divider {
  height: 1px;
  margin: 4px 8px;
  background: rgb(var(--v-theme-on-surface), 0.08);
}

.stats-emp-menu__empty {
  margin: 0;
  padding: 14px 10px;
  font-size: 12px;
  color: var(--text-muted);
  text-align: center;
}

/* Segmented control (estilo pills de Agenda) */
.stats-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
  height: 42px;
  padding: 3px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.stats-seg__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  height: 34px;
  padding: 0 12px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-muted);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.stats-seg__btn:hover {
  color: var(--text-primary);
  background: rgb(var(--v-theme-on-surface), 0.05);
}

.stats-seg__btn--active {
  color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.1);
}

/* Barra de periodo */
.stats__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
  padding: 8px 10px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.stats__nav {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.stats__nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  background: rgb(var(--v-theme-background));
  color: var(--text-primary);
  cursor: pointer;
}

.stats__nav-btn:hover:not(:disabled) {
  background: rgb(var(--v-theme-on-surface), 0.06);
}

.stats__nav-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.stats__nav-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: min(320px, 50vw);
}

.stats__today {
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  background: transparent;
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-muted);
  cursor: pointer;
}

.stats__today:hover {
  color: var(--text-primary);
  background: rgb(var(--v-theme-on-surface), 0.06);
}

.stats__compared {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
}

.stats__progress {
  flex-basis: 100%;
  margin-top: 2px;
}

/* KPIs */
.stats-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.stats-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 14px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  transition: opacity 0.15s ease;
}

.stats-kpi--loading {
  opacity: 0.72;
}

.stats-kpi__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}

.stats-kpi__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  flex-shrink: 0;
}

.stats-kpi__delta {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  font-weight: 600;
  color: rgb(var(--v-theme-success));
  font-variant-numeric: tabular-nums;
}

.stats-kpi__delta--down {
  color: rgb(var(--v-theme-error));
}

.stats-kpi__delta--flat {
  color: var(--text-muted);
}

.stats-kpi__value {
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
  overflow-wrap: anywhere;
}

.stats-kpi__label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
}

.stats-kpi__hint {
  font-size: 11px;
  color: var(--text-faint);
  line-height: 1.4;
  margin-top: 2px;
}

.stats-meter {
  margin-top: 8px;
  height: 6px;
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.08);
  overflow: hidden;
}

.stats-meter__fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.3s ease;
}

/* Grid */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 12px;
}

.stats-grid__wide {
  grid-column: span 8;
}

.stats-grid__side {
  grid-column: span 4;
}

.stats-grid__half {
  grid-column: span 6;
}

.stats-grid__full {
  grid-column: span 12;
}

.stats-card {
  min-width: 0;
  padding: 16px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.stats-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.stats-card__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--text-primary);
}

.stats-card__hint {
  margin: 3px 0 0;
  font-size: 11px;
  color: var(--text-muted);
}

.stats-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgb(var(--v-theme-on-surface), 0.08);
  font-size: 12px;
  color: var(--text-muted);
}

.stats-card__foot strong {
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

/* Leyenda */
.stats-legend {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 11px;
  color: var(--text-muted);
}

.stats-legend__item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.stats-legend__item i {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  display: inline-block;
}

/* Gráfico de tendencia */
.stats-chart {
  display: flex;
  align-items: flex-end;
  gap: clamp(3px, 0.8vw, 10px);
  height: 190px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  padding-top: 8px;
  padding-bottom: 2px;
}

.stats-chart__col {
  flex: 1 1 0;
  min-width: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  height: 100%;
  min-width: 18px;
}

.stats-chart--day .stats-chart__col {
  min-width: 24px;
}

.stats-chart--month .stats-chart__col {
  min-width: 16px;
}

.stats-chart__count {
  font-size: 9px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
  height: 12px;
  line-height: 12px;
}

.stats-chart__bars {
  width: 100%;
  max-width: 34px;
  height: 148px;
  display: flex;
  flex-direction: column-reverse;
  border-radius: 4px;
  overflow: hidden;
  background: rgb(var(--v-theme-on-surface), 0.04);
}

.stats-chart__seg {
  width: 100%;
  transition: height 0.3s ease;
}

.stats-chart__label {
  font-size: 10px;
  color: var(--text-muted);
  white-space: nowrap;
  min-height: 12px;
  line-height: 12px;
}

/* Lista */
.stats-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stats-list__item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 4px;
  font-size: 12px;
  border-radius: 8px;
}

.stats-list__item:hover {
  background: rgb(var(--v-theme-on-surface), 0.04);
}

.stats-list__dot {
  width: 8px;
  height: 8px;
  border-radius: 3px;
  flex-shrink: 0;
}

.stats-list__label {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-list__value {
  font-weight: 600;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.stats-list__pct {
  font-size: 11px;
  color: var(--text-muted);
  min-width: 36px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.stats-list--spaced {
  gap: 4px;
}

/* Barra apilada */
.stats-stack {
  display: flex;
  height: 10px;
  border-radius: 999px;
  overflow: hidden;
  background: rgb(var(--v-theme-on-surface), 0.06);
}

.stats-stack__seg {
  height: 100%;
  transition: width 0.3s ease;
}

/* Horas pico */
.stats-hours {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 130px;
  padding-top: 8px;
}

.stats-hours__col {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
  gap: 4px;
}

.stats-hours__bar {
  width: 100%;
  max-width: 18px;
  border-radius: 3px 3px 0 0;
  background: rgb(var(--v-theme-on-surface), 0.14);
  min-height: 2px;
  transition: height 0.3s ease;
}

.stats-hours__bar--peak {
  background: rgb(var(--v-theme-primary));
}

.stats-hours__label {
  font-size: 9px;
  color: var(--text-faint);
  line-height: 12px;
  height: 12px;
}

/* Semana */
.stats-week {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
  height: 130px;
  padding-top: 14px;
}

.stats-week__col {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
  gap: 4px;
  position: relative;
}

.stats-week__value {
  position: absolute;
  top: -14px;
  font-size: 10px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.stats-week__track {
  width: 60%;
  max-width: 34px;
  height: 100px;
  display: flex;
  align-items: flex-end;
  border-radius: 4px;
  overflow: hidden;
  background: rgb(var(--v-theme-on-surface), 0.04);
}

.stats-week__fill {
  width: 100%;
  border-radius: 4px 4px 0 0;
  background: rgb(var(--v-theme-on-surface), 0.14);
  transition: height 0.3s ease;
}

.stats-week__fill--peak {
  background: rgb(var(--v-theme-primary));
}

.stats-week__label {
  font-size: 11px;
  color: var(--text-muted);
}

/* Tablas */
.stats-tablewrap {
  overflow-x: auto;
}

.stats-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.stats-table th {
  text-align: left;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-faint);
  padding: 6px 8px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  white-space: nowrap;
}

.stats-table td {
  padding: 8px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.07);
  color: var(--text-primary);
  vertical-align: middle;
}

.stats-table tr:last-child td {
  border-bottom: 0;
}

.stats-table tr:hover td {
  background: rgb(var(--v-theme-on-surface), 0.03);
}

.stats-table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.stats-table th.num {
  text-align: right;
}

.stats-table__name {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 140px;
}

.stats-table__truncate {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 240px;
}

.stats-table__empty {
  text-align: center;
  color: var(--text-muted);
  padding: 16px 8px;
  list-style: none;
}

.stats-dot {
  width: 9px;
  height: 9px;
  border-radius: 3px;
  flex-shrink: 0;
}

/* Responsive */
@media (max-width: 1100px) {
  .stats-grid__wide,
  .stats-grid__side,
  .stats-grid__half {
    grid-column: span 12;
  }
}

@media (max-width: 900px) {
  .stats__head {
    flex-wrap: wrap;
  }

  .stats__heading {
    flex: 1 1 100%;
  }

  .stats__controls {
    width: 100%;
    flex-wrap: nowrap;
  }
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .stats-grid__wide,
  .stats-grid__side,
  .stats-grid__half,
  .stats-grid__full {
    grid-column: span 1;
  }

  .stats-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stats__nav-label {
    max-width: 40vw;
  }
}

@media (max-width: 560px) {
  /* Empleado y periodo siempre en la misma fila, compactos */
  .stats__controls {
    width: 100%;
    gap: 8px;
    flex-wrap: nowrap;
  }

  .stats__employee {
    flex: 1 1 0;
    min-width: 0;
  }

  .stats-emp {
    width: 100%;
    max-width: none;
    min-width: 0;
    gap: 6px;
    padding-right: 7px;
  }

  .stats-emp__avatar {
    width: 26px;
    height: 26px;
    border-radius: 8px;
  }

  .stats-emp__value {
    max-width: none;
  }

  .stats-seg {
    flex: 1 1 auto;
    width: auto;
    justify-content: space-between;
  }

  .stats-seg__btn {
    flex: 1 1 0;
    padding: 0 6px;
    font-size: 11px;
  }
}

@media (max-width: 480px) {
  .stats-kpis {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
