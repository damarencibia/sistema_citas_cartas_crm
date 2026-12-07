<template>
  <div class="closure">
    <div
      v-if="loading"
      class="closure__loading"
      role="status"
      aria-live="polite"
    >
      <v-progress-circular indeterminate size="24" width="2" />
      <span>Preparando el cierre…</span>
    </div>

    <div v-else-if="!employeeId" class="closure__empty-state">
      <span class="closure__empty-icon" aria-hidden="true">
        <v-icon size="26">mdi-account-search-outline</v-icon>
      </span>
      <h2 class="closure__empty-title">Elige un empleado</h2>
      <p class="closure__empty-copy">
        Selecciona un empleado para revisar y cerrar su día.
      </p>
    </div>

    <template v-else>
      <header class="closure__rail">
        <div class="closure__rail-main">
          <span class="closure__kicker">Atención del día</span>
          <div class="closure__count">
            <span class="closure__count-main">{{ summary.attended }}</span>
            <span class="closure__count-sep">/</span>
            <span class="closure__count-total">{{ summary.total }}</span>
            <span class="closure__count-label">programadas</span>
          </div>
          <p class="closure__rail-meta">
            {{ summary.totalAttended }} atendidos en total
            <template v-if="summary.pending > 0"> · {{ summary.pending }} por marcar</template>
            <template v-if="summary.extras > 0"> · {{ summary.extras }} extras</template>
          </p>
        </div>

        <div class="closure__rail-side">
          <span class="closure__seal" :class="`closure__seal--${statusTone}`">
            <span class="closure__seal-dot" aria-hidden="true" />
            {{ statusLabel }}
          </span>
          <span class="closure__rail-revenue">{{ formatCurrencyTotals(totalRevenueByCurrency) }}</span>
        </div>

        <div v-if="summary.total > 0" class="closure__progress">
          <div class="closure__progress-track" aria-hidden="true">
            <div
              class="closure__progress-fill"
              :class="{ 'closure__progress-fill--done': progressPct === 100 }"
              :style="{ width: `${progressPct}%` }"
            />
          </div>
          <span class="closure__progress-label">{{ progressPct }}%</span>
        </div>
      </header>

      <nav class="closure__steps" aria-label="Pasos del cierre">
        <button
          v-for="(step, index) in steps"
          :key="step.key"
          type="button"
          class="closure__step"
          :class="{ 'closure__step--active': activeTab === step.key }"
          :aria-current="activeTab === step.key ? 'step' : undefined"
          :disabled="step.disabled"
          @click="goToStep(step.key, step.disabled)"
        >
          <span class="closure__step-index">0{{ index + 1 }}</span>
          <span class="closure__step-label">{{ step.label }}</span>
          <span v-if="step.count !== null" class="closure__step-count">{{ step.count }}</span>
        </button>
      </nav>

      <div class="closure__scroll">
        <div class="closure__panel">
          <ClosureScheduledStep
            v-if="activeTab === 'scheduled'"
            :bookings="bookings"
            :filter="filter"
            :summary="summary"
            :closed="closed"
            :is-future-date="isFutureDate"
            :flashed-id="flashedId"
            @update:filter="filter = $event"
            @mark-attended="markAttended"
            @mark-no-show="markNoShow"
            @mark-all-attended="markAllAttended"
            @cancel-selection="cancelSelection"
          />

          <ClosureExtrasStep
            v-else-if="activeTab === 'extras'"
            :extras="extras"
            :service-options="serviceOptions"
            :employee-id="employeeId"
            :tenant-id="tenantId"
            :date="date"
            :closed="closed"
            :is-future-date="isFutureDate"
            @remove-extra="removeExtra"
            @changed="loadExtras"
            @busy="saving = $event"
          />

          <ClosureSummaryStep
            v-else
            :summary="summary"
            :revenue-scheduled-by-currency="revenueScheduledByCurrency"
            :revenue-extras-by-currency="revenueExtrasByCurrency"
            :total-revenue-by-currency="totalRevenueByCurrency"
            :service-breakdown="serviceBreakdown"
          />
        </div>
      </div>

      <ClosureActionBar
        :summary="summary"
        :total-revenue-by-currency="totalRevenueByCurrency"
        :date="date"
        :closed="closed"
        :is-future-date="isFutureDate"
        :can-close="canClose"
        :confirming-close="confirmingClose"
        :confirming-reopen="confirmingReopen"
        :saving="saving"
        @request-close="confirmingClose = true"
        @cancel-close="confirmingClose = false"
        @confirm-close="confirmClose"
        @request-reopen="confirmingReopen = true"
        @cancel-reopen="confirmingReopen = false"
        @confirm-reopen="reopenDay"
        @review-pending="reviewPending"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { dailyClosureRepository } from '../repositories/daily-closure.repository';
import { dailyExtrasRepository } from '../repositories/daily-extras.repository';
import { useEmployeeStore } from '../stores/employee.store';
import { useBookingStore } from '../stores/booking.store';
import { useAuthStore } from '@/shared/stores/auth.store';
import { formatCurrencyTotals } from '@/shared/utils/format';
import type { Booking, DailyExtra } from '../types/booking.types';
import type { ServiceCurrency } from '../types/service.types';
import ClosureScheduledStep from './closure/ClosureScheduledStep.vue';
import ClosureExtrasStep from './closure/ClosureExtrasStep.vue';
import ClosureSummaryStep from './closure/ClosureSummaryStep.vue';
import ClosureActionBar from './closure/ClosureActionBar.vue';
import type { ClosureFilter, ClosureStep, CurrencyTotals } from './closure/types';

const props = withDefaults(
  defineProps<{
    employeeId: string | null;
    date: string;
    tenantId: string;
    visible?: boolean;
    /** Opción temporal activada desde el panel: destraba el cierre en fechas futuras */
    allowFutureClose?: boolean;
  }>(),
  { allowFutureClose: false },
);

const emit = defineEmits<{
  markAttended: [booking: Booking];
  markNoShow: [booking: Booking];
  cancelSelection: [booking: Booking];
  markAllAttended: [bookings: Booking[]];
  removeExtra: [extra: DailyExtra];
  closureChanged: [closed: boolean];
  closeDialog: [];
}>();

const bookingStore = useBookingStore();
const employeeStore = useEmployeeStore();
const authStore = useAuthStore();

const loading = ref(true);
const saving = ref(false);
const extras = ref<DailyExtra[]>([]);
const filter = ref<ClosureFilter>('all');
const closed = ref(false);
const confirmingClose = ref(false);
const confirmingReopen = ref(false);
const activeTab = ref<ClosureStep>('scheduled');
const flashedId = ref<string | null>(null);
let flashTimer: number | undefined;

const bookings = computed(() => {
  if (!props.employeeId) return [];
  return bookingStore.bookings.filter(
    (booking) => booking.employee_id === props.employeeId && booking.date === props.date,
  );
});

const summary = computed(() => {
  const total = bookings.value.length;
  const attended = bookings.value.filter((booking) => booking.status === 'completed').length;
  const noShows = bookings.value.filter((booking) => booking.status === 'no_show').length;
  return {
    total,
    attended,
    noShows,
    pending: total - attended - noShows,
    extras: extras.value.length,
    totalAttended: attended + extras.value.length,
  };
});

const canClose = computed(() => summary.value.pending === 0);

// Con la opción temporal activada, la fecha futura se opera como un día más
// (pasos habilitados y confirmClose permitido); sin ella, todo queda bloqueado.
const isFutureDate = computed(
  () => props.date > new Date().toISOString().slice(0, 10) && !props.allowFutureClose,
);

const progressPct = computed(() =>
  summary.value.total > 0
    ? Math.round((summary.value.attended / summary.value.total) * 100)
    : 0,
);

const statusLabel = computed(() => {
  if (closed.value) return 'Cierre registrado';
  if (isFutureDate.value) return 'Día futuro';
  if (canClose.value) return 'Listo para cerrar';
  return 'En curso';
});

const statusTone = computed(() => {
  if (closed.value) return 'closed';
  if (isFutureDate.value) return 'future';
  if (canClose.value) return 'ready';
  return 'open';
});

const steps = computed(() => [
  {
    key: 'scheduled' as const,
    label: 'Programadas',
    count: summary.value.total,
    disabled: false,
  },
  {
    key: 'extras' as const,
    label: 'Extras',
    count: summary.value.extras,
    disabled: isFutureDate.value,
  },
  {
    key: 'summary' as const,
    label: 'Resumen',
    count: null,
    disabled: isFutureDate.value,
  },
]);

function addToTotals(totals: CurrencyTotals, currency: ServiceCurrency, price: number) {
  totals[currency] = (totals[currency] ?? 0) + price;
}

const revenueScheduledByCurrency = computed<CurrencyTotals>(() => {
  const totals: CurrencyTotals = {};
  for (const booking of bookings.value) {
    if (booking.status !== 'completed' || !booking.service) continue;
    addToTotals(totals, booking.service.currency ?? 'CUP', booking.service.price ?? 0);
  }
  return totals;
});

const revenueExtrasByCurrency = computed<CurrencyTotals>(() => {
  const totals: CurrencyTotals = {};
  for (const extra of extras.value) {
    if (!extra.service) continue;
    addToTotals(totals, extra.service.currency ?? 'CUP', extra.service.price ?? 0);
  }
  return totals;
});

const totalRevenueByCurrency = computed<CurrencyTotals>(() => {
  const totals: CurrencyTotals = { ...revenueScheduledByCurrency.value };
  for (const [currency, cents] of Object.entries(revenueExtrasByCurrency.value)) {
    addToTotals(totals, currency as ServiceCurrency, cents ?? 0);
  }
  return totals;
});

const serviceBreakdown = computed(() => {
  const map = new Map<
    string,
    { name: string; count: number; unitPrice: number; amount: number; currency: ServiceCurrency }
  >();

  function addRow(name: string, price: number, currency: ServiceCurrency) {
    const key = `${name}::${currency}`;
    const row = map.get(key) ?? { name, count: 0, unitPrice: price, amount: 0, currency };
    row.count += 1;
    row.amount += price;
    map.set(key, row);
  }

  for (const booking of bookings.value) {
    if (booking.status !== 'completed') continue;
    addRow(
      booking.service?.name || 'Servicio',
      booking.service?.price ?? 0,
      booking.service?.currency ?? 'CUP',
    );
  }

  for (const extra of extras.value) {
    addRow(
      extra.service?.name || 'Extra',
      extra.service?.price ?? 0,
      extra.service?.currency ?? 'CUP',
    );
  }

  return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
});

const serviceOptions = computed(() =>
  employeeStore.employeeServices.map((service) => ({
    value: service.id,
    text: `${service.name} (${service.duration_minutes}m)`,
    price: service.price ?? 0,
    currency: service.currency ?? 'CUP',
  })),
);

function goToStep(step: ClosureStep, disabled: boolean) {
  if (disabled) return;
  activeTab.value = step;
}

function flashRow(id: string) {
  flashedId.value = id;
  window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    flashedId.value = null;
  }, 450);
}

function markAttended(booking: Booking) {
  flashRow(booking.id);
  emit('markAttended', booking);
}

function markNoShow(booking: Booking) {
  flashRow(booking.id);
  emit('markNoShow', booking);
}

function markAllAttended(bookings: Booking[]) {
  emit('markAllAttended', bookings);
}

function cancelSelection(booking: Booking) {
  emit('cancelSelection', booking);
}

function removeExtra(extra: DailyExtra) {
  emit('removeExtra', extra);
}

function reviewPending() {
  activeTab.value = 'scheduled';
  filter.value = 'pending';
}

async function confirmClose() {
  if (!props.employeeId || isFutureDate.value) return;
  saving.value = true;
  try {
    await dailyClosureRepository.close(props.tenantId, {
      employee_id: props.employeeId,
      date: props.date,
      closed_by: authStore.user?.id ?? null,
      total_bookings: summary.value.total,
      attended: summary.value.attended,
      no_shows: summary.value.noShows,
      extras: summary.value.extras,
      total_attended: summary.value.totalAttended,
    });
    closed.value = true;
    confirmingClose.value = false;
    activeTab.value = 'summary';
    emit('closureChanged', true);
    emit('closeDialog');
  } catch {
    closed.value = false;
  } finally {
    saving.value = false;
  }
}

async function reopenDay() {
  if (!props.employeeId) return;
  saving.value = true;
  try {
    await dailyClosureRepository.reopen(props.employeeId, props.date);
    closed.value = false;
    confirmingReopen.value = false;
    activeTab.value = 'scheduled';
    emit('closureChanged', false);
  } catch {
    /* El estado se conserva si la reapertura falla. */
  } finally {
    saving.value = false;
  }
}

async function loadClosure() {
  if (!props.employeeId || !props.date) {
    closed.value = false;
    return;
  }
  try {
    const closure = await dailyClosureRepository.getByEmployeeAndDate(
      props.employeeId,
      props.date,
    );
    closed.value = !!closure;
  } catch {
    closed.value = false;
  }
}

async function loadExtras() {
  if (!props.employeeId || !props.date) {
    extras.value = [];
    return;
  }
  try {
    extras.value = await dailyExtrasRepository.getByEmployeeAndDate(
      props.employeeId,
      props.date,
    );
  } catch {
    extras.value = [];
  }
}

async function resetForDate() {
  filter.value = 'all';
  confirmingClose.value = false;
  confirmingReopen.value = false;
  flashedId.value = null;

  if (!props.employeeId || !props.date) {
    extras.value = [];
    closed.value = false;
    loading.value = false;
    activeTab.value = 'scheduled';
    return;
  }

  loading.value = true;
  try {
    await Promise.all([loadClosure(), loadExtras()]);
    activeTab.value = closed.value ? 'summary' : 'scheduled';
    employeeStore.fetchEmployeeServices(props.employeeId);
  } finally {
    loading.value = false;
  }
}

watch(() => [props.employeeId, props.date], resetForDate, { immediate: true });

watch(
  () => props.visible,
  (visible) => {
    if (visible) resetForDate();
  },
);

onUnmounted(() => window.clearTimeout(flashTimer));

defineExpose({ loadExtras });
</script>

<style scoped>
.closure {
  --closure-line: rgb(var(--v-theme-on-surface), 0.12);
  --closure-line-strong: rgb(var(--v-theme-on-surface), 0.22);
  --closure-muted: rgb(var(--v-theme-on-surface), 0.55);
  --closure-soft: rgb(var(--v-theme-on-surface), 0.7);
  --closure-ink: rgb(var(--v-theme-on-surface), 0.9);
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}

.closure__loading,
.closure__empty-state {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px 24px;
  text-align: center;
}

.closure__loading {
  flex-direction: row;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--closure-muted);
}

.closure__empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  margin-bottom: 4px;
  border: 1px solid var(--closure-line);
  border-radius: 50%;
  color: var(--closure-muted);
}

.closure__empty-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.closure__empty-copy {
  max-width: 36ch;
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--closure-muted);
}

.closure__rail {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px 20px;
  padding: 17px 24px 15px;
  border-bottom: 1px solid var(--closure-line);
}

.closure__rail-main {
  min-width: 0;
}

.closure__kicker {
  display: block;
  margin-bottom: 5px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--closure-muted);
}

.closure__count {
  display: flex;
  align-items: baseline;
  gap: 5px;
  line-height: 1;
}

.closure__count-main {
  font-size: 34px;
  font-weight: 700;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--closure-ink);
}

.closure__count-sep {
  font-size: 20px;
  font-weight: 300;
  color: rgb(var(--v-theme-on-surface), 0.3);
}

.closure__count-total {
  font-size: 18px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--closure-soft);
}

.closure__count-label {
  margin-left: 2px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--closure-muted);
}

.closure__rail-meta {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.4;
  color: var(--closure-muted);
}

.closure__rail-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  text-align: right;
}

.closure__seal {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  padding: 0 8px;
  border: 1px solid var(--closure-line);
  border-radius: 4px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--closure-soft);
  white-space: nowrap;
}

.closure__seal-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgb(var(--v-theme-on-surface), 0.34);
}

.closure__seal--closed {
  border-color: rgb(var(--v-theme-success), 0.3);
  color: rgb(var(--v-theme-success));
}

.closure__seal--closed .closure__seal-dot {
  background: rgb(var(--v-theme-success));
}

.closure__seal--ready .closure__seal-dot {
  background: rgb(var(--v-theme-on-surface), 0.7);
}

.closure__seal--open .closure__seal-dot {
  background: rgb(var(--v-theme-warning));
}

.closure__rail-revenue {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--closure-soft);
}

.closure__progress {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 10px;
}

.closure__progress-track {
  flex: 1 1 auto;
  height: 2px;
  overflow: hidden;
  background: var(--closure-line);
}

.closure__progress-fill {
  width: 0;
  height: 100%;
  background: rgb(var(--v-theme-on-surface), 0.55);
  transition: width 260ms ease;
}

.closure__progress-fill--done {
  background: rgb(var(--v-theme-success));
}

.closure__progress-label {
  flex-shrink: 0;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  font-variant-numeric: tabular-nums;
  color: var(--closure-muted);
}

.closure__steps {
  flex-shrink: 0;
  display: flex;
  align-items: stretch;
  gap: 26px;
  padding: 0 24px;
  overflow-x: auto;
  border-bottom: 1px solid var(--closure-line);
  scrollbar-width: none;
}

.closure__steps::-webkit-scrollbar {
  display: none;
}

.closure__step {
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 50px;
  margin-bottom: -1px;
  border-bottom: 2px solid transparent;
  color: var(--closure-muted);
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.12s ease, border-color 0.12s ease;
}

.closure__step:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.closure__step--active {
  border-bottom-color: rgb(var(--v-theme-on-surface), 0.85);
  color: var(--closure-ink);
}

.closure__step:disabled {
  opacity: 0.32;
  cursor: not-allowed;
}

.closure__step-index {
  font-size: 9px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  color: rgb(var(--v-theme-on-surface), 0.3);
}

.closure__step--active .closure__step-index {
  color: var(--closure-soft);
}

.closure__step-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.closure__step-count {
  min-width: 18px;
  padding: 1px 4px;
  border: 1px solid var(--closure-line);
  border-radius: 3px;
  font-size: 9px;
  font-weight: 600;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--closure-muted);
}

.closure__scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.closure__scroll::-webkit-scrollbar {
  display: none;
}

.closure__panel {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 22px 24px 30px;
}

@media (pointer: coarse) {
  .closure__step {
    min-height: 52px;
  }
}

@media (min-width: 1240px) {
  .closure__rail,
  .closure__steps {
    padding-inline: calc((100vw - 1120px) / 2);
  }
}

@media (max-width: 700px) {
  .closure__rail {
    padding: 15px 18px 13px;
  }

  .closure__steps {
    gap: 16px;
    padding: 0 18px;
  }

  .closure__panel {
    padding: 20px 18px 26px;
  }

  .closure__count-main {
    font-size: 30px;
  }
}

@media (max-width: 520px) {
  .closure__steps {
    gap: 8px;
  }

  .closure__step {
    gap: 5px;
    padding-inline: 4px;
  }

  .closure__step-index {
    display: none;
  }

  .closure__step-label {
    font-size: 9px;
    letter-spacing: 0.09em;
  }

  .closure__rail-side {
    gap: 2px;
  }

  .closure__rail-revenue {
    font-size: 11px;
  }
}

@media (max-width: 390px) {
  .closure__rail {
    grid-template-columns: minmax(0, 1fr);
  }

  .closure__rail-side {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

@media (prefers-reduced-motion: reduce) {
  .closure__progress-fill,
  .closure__step {
    transition: none;
  }
}
</style>
