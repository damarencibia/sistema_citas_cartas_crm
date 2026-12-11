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
        <h2 class="awp__title">{{ dayLong }}</h2>
        <div class="awp__meta">
          {{ totals.total }} {{ totals.total === 1 ? 'reserva' : 'reservas' }} ·
          {{ totals.attended }} {{ totals.attended === 1 ? 'atendida' : 'atendidas' }} ·
          {{ formatCurrencyTotals(totals.totalRevenueByCurrency) }}
          <template v-if="dayExtras.length"> · +{{ dayExtras.length }} sin cita</template>
        </div>
        <div class="awp__seals">
          <span class="awp__seal" :class="`awp__seal--${statusTone}`">
            <v-icon v-if="day.isClosed" size="12" aria-hidden="true">mdi-check</v-icon>
            <span v-else class="awp__seal-dot" aria-hidden="true" />
            {{ statusLabel }}
          </span>
        </div>
        <div v-if="totals.total > 0" class="awp__progress">
          <div class="awp__progress-track" aria-hidden="true">
            <div
              class="awp__progress-fill"
              :class="{ 'awp__progress-fill--done': progressPct === 100 }"
              :style="{ width: `${progressPct}%` }"
            />
          </div>
          <span class="awp__progress-label">{{ progressPct }}%</span>
        </div>
      </div>

      <div class="awp__tabs" role="tablist" aria-label="Vistas del día">
        <button
          type="button"
          role="tab"
          class="awp__tab"
          :class="{ 'awp__tab--active': activeTab === 'day' }"
          :aria-selected="activeTab === 'day'"
          @click="activeTab = 'day'"
        >
          Día
          <span v-if="pendingBookings.length" class="awp__tab-count">{{ pendingBookings.length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="awp__tab"
          :class="{ 'awp__tab--active': activeTab === 'closure' }"
          :aria-selected="activeTab === 'closure'"
          @click="activeTab = 'closure'"
        >
          Cierre
        </button>
      </div>

      <div ref="bodyRef" class="awp__body">
        <template v-if="activeTab === 'day'">
          <div class="awp__filters" role="group" aria-label="Filtrar citas del día">
            <button
              v-for="option in filterOptions"
              :key="option.value"
              type="button"
              class="awp__filter"
              :class="{ 'awp__filter--active': filter === option.value }"
              :aria-pressed="filter === option.value"
              @click="filter = option.value"
            >
              {{ option.label }}
              <span class="awp__filter-count">{{ option.count }}</span>
            </button>
          </div>

          <button
            v-if="pendingBookings.length && !day.isClosed && !isFutureLocked && canClose"
            type="button"
            class="awp__bulk"
            @click="emit('mark-all-attended', pendingBookings)"
          >
            <v-icon size="15" aria-hidden="true">mdi-check-all</v-icon>
            Marcar todas · {{ pendingBookings.length }}
          </button>

          <div class="awp__list">
            <AgendaDayCard
              v-for="item in filteredDayItems"
              :key="`${item.kind}-${item.id}`"
              :kind="item.kind"
              :booking="item.booking"
              :extra="item.extra"
              :waitlist-count="item.booking ? (waitlistCounts[item.booking.id] ?? 0) : 0"
              :pending-offer="item.booking ? (pendingOffers[item.booking.id] ?? null) : null"
              :locked="cardsLocked"
              @open="emit('open-booking', $event)"
              @close-booking="emit('close-booking', $event)"
              @no-show-booking="emit('no-show-booking', $event)"
              @unmark-booking="emit('unmark-booking', $event)"
              @remove-extra="emit('remove-extra', $event)"
            />

            <p v-if="filteredDayItems.length === 0" class="awp__empty">{{ emptyCopy }}</p>
          </div>

          <PanelExtrasComposer
            v-if="canClose && !day.isClosed && (!day.isFuture || allowFutureClose)"
            :employee-id="employeeId"
            :tenant-id="tenantId"
            :date="day.date"
            @changed="emit('extras-changed')"
          />
        </template>

        <template v-else>
          <section class="awp__summary" aria-label="Resumen del cierre">
            <div class="awp__summary-total">
              <span class="awp__summary-kicker">Total del día</span>
              <div v-if="totalEntries.length > 1" class="awp__summary-total-grouped">
                <span v-for="[currency, cents] in totalEntries" :key="currency">
                  {{ formatCurrency(cents, currency) }}
                </span>
              </div>
              <div v-else class="awp__summary-total-value">{{ singleTotalLabel }}</div>
              <p class="awp__summary-meta">
                {{ totals.totalAttended }} atendidos · {{ totals.total }} programadas
                <template v-if="totals.extras > 0"> · {{ totals.extras }} extras</template>
              </p>
            </div>

            <div class="awp__kpis">
              <div v-for="kpi in kpis" :key="kpi.label" class="awp__kpi">
                <span class="awp__kpi-value">{{ kpi.value }}</span>
                <span class="awp__kpi-label">{{ kpi.label }}</span>
              </div>
            </div>

            <div class="awp__ledger">
              <div class="awp__ledger-row">
                <span>Ingresos por programadas</span>
                <strong>{{ formatCurrencyTotals(totals.revenueScheduledByCurrency) }}</strong>
              </div>
              <div class="awp__ledger-row">
                <span>Ingresos por extras</span>
                <strong>{{ formatCurrencyTotals(totals.revenueExtrasByCurrency) }}</strong>
              </div>
            </div>

            <div class="awp__services">
              <div class="awp__services-head">
                <span class="awp__summary-kicker">Servicios realizados</span>
                <span class="awp__services-count">{{ totals.serviceBreakdown.length }}</span>
              </div>
              <div v-if="totals.serviceBreakdown.length === 0" class="awp__services-empty">
                <v-icon size="22" aria-hidden="true">mdi-scissors-cutting</v-icon>
                <p>Sin servicios registrados. Marca asistencias para verlos aquí.</p>
              </div>
              <div v-else class="awp__service-rows">
                <div
                  v-for="row in totals.serviceBreakdown"
                  :key="`${row.name}-${row.currency}`"
                  class="awp__service-row"
                >
                  <span class="awp__service-name">
                    {{ row.name }}
                    <span class="awp__service-detail">
                      {{ row.count }} × {{ formatCurrency(row.unitPrice, row.currency) }}
                    </span>
                  </span>
                  <strong class="awp__service-amount">
                    {{ formatCurrency(row.amount, row.currency) }}
                  </strong>
                </div>
              </div>
            </div>

            <div v-if="showFutureToggle" class="awp__future">
              <div class="awp__future-text">
                <span class="awp__future-label">Permitir cierre anticipado</span>
                <span class="awp__future-hint">Hoy (antes de las {{ closureCutoffLabel }}) y días futuros · solo esta sesión</span>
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

            <p v-if="!day.isClosed && day.isFuture && !allowFutureClose" class="awp__hint">
              El cierre aplica solo a hoy o días anteriores.
            </p>
            <p
              v-else-if="
                !day.isClosed &&
                  day.date === todayIso &&
                  nowMinutes < closureCutoffMinutes &&
                  !allowFutureClose
              "
              class="awp__hint"
            >
              El cierre del día se habilita a partir de las {{ closureCutoffLabel }}.
            </p>
          </section>
        </template>
      </div>

      <div class="awp__footer">
        <div v-if="confirmingClosePanel" class="awp__confirm">
          <p class="awp__confirm-text">
            ¿Cerrar el día? {{ totals.total }} programadas · {{ totals.totalAttended }} atendidos ·
            {{ formatCurrencyTotals(totals.totalRevenueByCurrency) }}
          </p>
          <div class="awp__confirm-row">
            <button type="button" class="awp__cta" @click="confirmClosePanelAction">
              Confirmar cierre
            </button>
            <button type="button" class="awp__secondary" @click="confirmingClosePanel = false">
              Cancelar
            </button>
          </div>
        </div>

        <div v-else-if="confirmingReopen" class="awp__confirm">
          <p class="awp__confirm-text">¿Reabrir el cierre para hacer ajustes?</p>
          <div class="awp__confirm-row">
            <button type="button" class="awp__cta" @click="confirmReopenPanelAction">
              Reabrir
            </button>
            <button type="button" class="awp__secondary" @click="confirmingReopen = false">
              Cancelar
            </button>
          </div>
        </div>

        <p v-if="day.isClosed" class="awp__footer-note">
          Cierre registrado · {{ totals.totalAttended }} atendidos
        </p>

        <div class="awp__actions-row">
          <button
            v-if="variant === 'dialog'"
            type="button"
            class="awp__scan"
            aria-label="Escanear QR del cliente"
            title="Escanear QR del cliente"
            @click="emit('scan-qr')"
          >
            <v-icon size="20" aria-hidden="true">mdi-qrcode-scan</v-icon>
          </button>
          <button
            v-else
            type="button"
            class="awp__scan awp__scan--code"
            aria-label="Cerrar cita con código"
            title="Cerrar cita con código"
            @click="emit('scan-qr')"
          >
            <v-icon size="18" aria-hidden="true">mdi-keyboard-outline</v-icon>
            <span>Código</span>
          </button>

          <button
            v-if="primaryAction.kind === 'reopen'"
            type="button"
            class="awp__secondary"
            @click="onPrimaryAction"
          >
            {{ primaryAction.label }}
          </button>
          <button
            v-else
            type="button"
            class="awp__cta"
            :disabled="primaryAction.disabled"
            :title="closeButtonHint || undefined"
            :aria-description="closeButtonHint || undefined"
            @click="onPrimaryAction"
          >
            <v-icon v-if="primaryAction.kind === 'close'" size="18" aria-hidden="true">
              mdi-check-decagram-outline
            </v-icon>
            <v-icon v-else-if="primaryAction.kind === 'review'" size="18" aria-hidden="true">
              mdi-clipboard-clock-outline
            </v-icon>
            {{ primaryAction.label }}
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { format as fmt } from 'date-fns';
import { es } from 'date-fns/locale';
import type {
  Booking,
  BlockedSlot,
  DailyExtra,
  WaitlistOfferIndicator,
} from '../types/booking.types';
import type { ServiceCurrency } from '../types/service.types';
import type { ClosureFilter } from './closure/types';
import AgendaDayCard from './AgendaDayCard.vue';
import PanelExtrasComposer from './PanelExtrasComposer.vue';
import { computeClosureTotals } from '../utils/closureTotals';
import {
  CLOSURE_FALLBACK_MINUTES,
  localDateIso,
  minutesToLabel,
} from '../utils/closureSchedule';
import { formatCurrency, formatCurrencyTotals } from '@/shared/utils/format';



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
    /** Extras sin cita del empleado/día seleccionado (los filtra AgendaView). */
    extras?: DailyExtra[];
    employeeId?: string | null;
    tenantId?: string;
    /** Conteo de lista de espera por id de cita. */
    waitlistCounts?: Record<string, number>;
    /** Minutos desde las 00:00 desde los que puede cerrarse el día (por horario del día). */
    closureCutoffMinutes?: number;
    /** Oferta pendiente de confirmación por id de cita. */
    pendingOffers?: Record<string, WaitlistOfferIndicator>;
    /** Citas canceladas del día con oferta de waitlist vigente (para mostrarlas en el tab Día). */
    cancelledBookingsWithOffers?: Booking[];
    variant?: 'panel' | 'dialog';
  }>(),
  {
    closedDates: () => [],
    blockedSlots: () => [],
    employeeNames: () => ({}),
    employeeName: '',
    canClose: false,
    allowFutureClose: false,
    extras: () => [],
    employeeId: null,
    tenantId: '',
    waitlistCounts: () => ({}),
    pendingOffers: () => ({}),
    closureCutoffMinutes: CLOSURE_FALLBACK_MINUTES,
    cancelledBookingsWithOffers: () => [],
    variant: 'panel',
  },
);

const emit = defineEmits<{
  'open-booking': [booking: Booking];
  'open-block': [block: BlockedSlot];
  'scan-qr': [];
  'close-day': [];
  'reopen-closure': [];
  'close-booking': [booking: Booking];
  'no-show-booking': [booking: Booking];
  'unmark-booking': [booking: Booking];
  'remove-extra': [extra: DailyExtra];
  'extras-changed': [];
  'mark-all-attended': [bookings: Booking[]];
  'update:allowFutureClose': [value: boolean];
  close: [];
}>();

const now = ref(new Date());
const todayIso = computed(() => localDateIso(now.value));
const nowMinutes = computed(() => now.value.getHours() * 60 + now.value.getMinutes());
const closureCutoffMinutes = computed(() => props.closureCutoffMinutes ?? CLOSURE_FALLBACK_MINUTES);
const closureCutoffLabel = computed(() => minutesToLabel(closureCutoffMinutes.value));

let clockTimer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  clockTimer = setInterval(() => {
    now.value = new Date();
  }, 30_000);
});

onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer);
});

const brandLabel = computed(() =>
  props.employeeName ? `Agenda de ${props.employeeName}` : 'Agenda',
);

const closedSet = computed(() => new Set(props.closedDates));

const dayExtras = computed(() =>
  props.selectedDate ? props.extras.filter((extra) => extra.date === props.selectedDate) : [],
);

const day = computed(() => {
  const date = props.selectedDate;
  if (!date) return null;

  const list = props.bookings.filter((b) => b.date === date);
  const hasExtras = dayExtras.value.length > 0;
  const isClosed = closedSet.value.has(date);
  const today = todayIso.value;
  const isPast = date < today;
  const isFuture = date > today;
  let pendingClosure = false;
  if (date === today) {
    // Sin la opción: cierre a partir de la hora real de fin de horario.
    // Con la opción activada, hoy también se puede cerrar antes (incluso sin actividad).
    pendingClosure =
      !isClosed &&
      (nowMinutes.value >= closureCutoffMinutes.value || props.allowFutureClose) &&
      (list.length > 0 || hasExtras || props.allowFutureClose);
  } else if (isPast) {
    pendingClosure = !isClosed && (list.length > 0 || hasExtras);
  } else if (isFuture && props.allowFutureClose) {
    // Opción temporal activada en el panel: el futuro se puede cerrar igual
    // que un día pasado, incluso sin actividad (pre-cierre de un día vacío).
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
  const fromMonth = props.bookings.filter((b) => b.date === date);
  const fromCancelled = (props.cancelledBookingsWithOffers ?? []).filter(
    (b) => b.date === date,
  );

  // `cancelledBookingsWithOffers` sólo complementa canceladas ausentes;
  // nunca debe renderizar una segunda tarjeta para el mismo `Booking`.
  const byId = new Map<string, Booking>();
  for (const booking of fromMonth) byId.set(booking.id, booking);
  for (const booking of fromCancelled) {
    if (!byId.has(booking.id)) byId.set(booking.id, booking);
  }

  return [...byId.values()].sort(
    (a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? ''),
  );
});

interface DayItem {
  kind: 'booking' | 'extra';
  id: string;
  time: string;
  booking: Booking | null;
  extra: DailyExtra | null;
}

function extraTimeOf(extra: DailyExtra): string {
  const d = new Date(extra.created_at);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Lista unificada del día: citas y extras intercalados por hora. */
const dayItems = computed<DayItem[]>(() => {
  const items: DayItem[] = selectedBookings.value.map((booking) => ({
    kind: 'booking',
    id: booking.id,
    time: booking.start_time?.slice(0, 5) ?? '99:99',
    booking,
    extra: null,
  }));
  for (const extra of dayExtras.value) {
    items.push({ kind: 'extra', id: extra.id, time: extraTimeOf(extra), booking: null, extra });
  }
  return items.sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
});

const totals = computed(() => computeClosureTotals(selectedBookings.value, dayExtras.value));

const totalEntries = computed(
  () => Object.entries(totals.value.totalRevenueByCurrency) as [ServiceCurrency, number][],
);

const singleTotalLabel = computed(() => {
  const [currency, cents] = totalEntries.value[0] ?? ['CUP', 0];
  return formatCurrency(cents, currency);
});

const cardsLocked = computed(
  () => !!day.value?.isClosed || (!!day.value?.isFuture && !props.allowFutureClose),
);

const confirmingClosePanel = ref(false);
const confirmingReopen = ref(false);
const filter = ref<ClosureFilter>('all');
const activeTab = ref<'day' | 'closure'>(day.value?.isClosed ? 'closure' : 'day');
const bodyRef = ref<HTMLElement | null>(null);

watch(activeTab, () => {
  void nextTick(() => {
    const el = bodyRef.value;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: 0 });
  });
});

const kpis = computed(() => [
  { label: 'Programadas', value: totals.value.total },
  { label: 'Pendientes', value: totals.value.pending },
  { label: 'Asistieron', value: totals.value.attended },
  { label: 'No asistieron', value: totals.value.noShows },
  { label: 'Extras', value: totals.value.extras },
  { label: 'Atendidos', value: totals.value.totalAttended },
]);

const progressPct = computed(() =>
  totals.value.total > 0
    ? Math.round((totals.value.attended / totals.value.total) * 100)
    : 0,
);

const isPendingBooking = (booking: Booking) =>
  booking.status === 'confirmed' || booking.status === 'in_progress';

const pendingBookings = computed(() => selectedBookings.value.filter(isPendingBooking));

const filterOptions = computed(() => [
  {
    value: 'all' as const,
    label: 'Todas',
    count: selectedBookings.value.length + dayExtras.value.length,
  },
  { value: 'pending' as const, label: 'Pendientes', count: pendingBookings.value.length },
  {
    value: 'attended' as const,
    label: 'Asistieron',
    count: totals.value.attended + dayExtras.value.length,
  },
  { value: 'no_show' as const, label: 'No asistieron', count: totals.value.noShows },
]);

const filteredDayItems = computed<DayItem[]>(() => {
  switch (filter.value) {
    case 'pending':
      return dayItems.value.filter(
        (item) => item.kind === 'booking' && !!item.booking && isPendingBooking(item.booking),
      );
    case 'attended':
      return dayItems.value.filter(
        (item) => item.kind === 'extra' || item.booking?.status === 'completed',
      );
    case 'no_show':
      return dayItems.value.filter(
        (item) => item.kind === 'booking' && item.booking?.status === 'no_show',
      );
    default:
      return dayItems.value;
  }
});

const emptyCopy = computed(() => {
  switch (filter.value) {
    case 'pending':
      return 'No quedan citas pendientes. Todo está marcado.';
    case 'attended':
      return 'Aún no hay asistencias marcadas.';
    case 'no_show':
      return 'Nadie faltó en esta vista.';
    default:
      return 'Sin reservas para este día.';
  }
});

const isFutureLocked = computed(() => !!day.value?.isFuture && !props.allowFutureClose);

const showFutureToggle = computed(() => {
  const d = day.value;
  if (!d || d.isClosed) return false;
  return d.isFuture || (d.date === todayIso.value && nowMinutes.value < closureCutoffMinutes.value);
});

const statusLabel = computed(() => {
  if (day.value?.isClosed) return 'Cierre registrado';
  if (isFutureLocked.value) return 'Día futuro';
  if (!day.value?.pendingClosure) {
    return totals.value.total === 0 ? 'Día sin reservas' : 'En curso';
  }
  if (totals.value.pending === 0) return 'Listo para cerrar';
  return 'En curso';
});

const statusTone = computed(() => {
  if (day.value?.isClosed) return 'closed';
  if (isFutureLocked.value) return 'future';
  if (day.value?.pendingClosure && totals.value.pending === 0) return 'ready';
  return 'open';
});

type PrimaryActionKind = 'close' | 'review' | 'reopen' | 'wait';

const primaryAction = computed<{
  kind: PrimaryActionKind;
  label: string;
  disabled: boolean;
}>(() => {
  if (day.value?.isClosed) {
    return { kind: 'reopen', label: 'Reabrir cierre', disabled: false };
  }
  if (isFutureLocked.value) {
    return { kind: 'wait', label: 'Día futuro', disabled: true };
  }
  if (!props.canClose) {
    return { kind: 'wait', label: 'Elegí un empleado', disabled: true };
  }
  if (!day.value?.pendingClosure) {
    if (day.value?.date === todayIso.value && nowMinutes.value < closureCutoffMinutes.value) {
      return {
        kind: 'wait',
        label: `Cierre a partir de las ${closureCutoffLabel.value}`,
        disabled: true,
      };
    }
    return { kind: 'wait', label: 'Sin cierre pendiente', disabled: true };
  }
  if (totals.value.pending > 0) {
    return {
      kind: 'review',
      label: `Revisar pendientes · ${totals.value.pending}`,
      disabled: false,
    };
  }
  return { kind: 'close', label: 'Cerrar día', disabled: false };
});

const closeButtonHint = computed(() => {
  if (primaryAction.value.kind === 'reopen') return '';
  return `Puedes cerrar el día a partir de las ${closureCutoffLabel.value}.`;
});

function onPrimaryAction() {
  if (primaryAction.value.disabled) return;
  switch (primaryAction.value.kind) {
    case 'reopen':
      activeTab.value = 'closure';
      confirmingReopen.value = true;
      break;
    case 'review':
      activeTab.value = 'day';
      filter.value = 'pending';
      break;
    case 'close':
      activeTab.value = 'closure';
      confirmingClosePanel.value = true;
      break;
    default:
      break;
  }
}

watch(
  () => [props.selectedDate, props.employeeId],
  () => {
    confirmingClosePanel.value = false;
    confirmingReopen.value = false;
    filter.value = 'all';
    activeTab.value = day.value?.isClosed ? 'closure' : 'day';
  },
);

watch(
  () => day.value?.isClosed,
  (closed) => {
    confirmingClosePanel.value = false;
    confirmingReopen.value = false;
    activeTab.value = closed ? 'closure' : 'day';
  },
);

function confirmClosePanelAction() {
  confirmingClosePanel.value = false;
  emit('close-day');
}

function confirmReopenPanelAction() {
  confirmingReopen.value = false;
  emit('reopen-closure');
}
</script>

<style scoped>
.awp {
  --panel-hairline: rgb(var(--v-theme-on-surface), 0.14);
  --panel-soft: rgb(var(--v-theme-on-surface), 0.64);
  --panel-faint: rgb(var(--v-theme-on-surface), 0.42);
  --panel-hover: rgb(var(--v-theme-on-surface), 0.07);
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}

.v-theme--dark .awp {
  --panel-faint: rgb(var(--v-theme-on-surface), 0.44);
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
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.awp__head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 20px;
  border-bottom: 0;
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
  padding-top: 14px;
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
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    filter 0.15s ease;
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
  border-radius: 999px;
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

/* ═══ Balance tras el cierre ═══ */
.awp__balance {
  border: 1px solid var(--panel-hairline);
  border-radius: 16px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  padding: 14px 16px;
  margin-bottom: 12px;
}

.awp__balance-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.awp__balance-kicker {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--panel-faint);
}

.awp__balance-total {
  font-size: 17px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.awp__balance-rows {
  margin: 10px 0 0;
  padding: 4px 0 0;
  border-top: 1px solid var(--panel-hairline);
}

.awp__balance-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 7px 0;
  font-size: 11.5px;
}

.awp__balance-row + .awp__balance-row {
  border-top: 1px solid rgb(var(--v-theme-on-surface), 0.08);
}

.awp__balance-row dt {
  color: var(--panel-soft);
}

.awp__balance-row dd {
  margin: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

/* ═══ Confirmaciones inline (cerrar / reabrir) ═══ */
.awp__confirm {
  border: 1px dashed rgb(var(--v-theme-warning), 0.55);
  border-radius: 14px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.awp__confirm-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--panel-soft);
}

.awp__confirm-row {
  display: flex;
  gap: 8px;
}

.awp__confirm-row .awp__cta,
.awp__confirm-row .awp__secondary {
  width: auto;
  flex: 1 1 auto;
  min-width: 0;
}

.awp__reopen {
  width: 100%;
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
  padding: 20px 22px 24px;
}

.awp--panel .awp__brand {
  height: 34px;
  padding-left: 0;
  margin-bottom: 8px;
  border-bottom: 0;
}

.awp--panel .awp__brand-label {
  font-size: 10.5px;
  line-height: 1.5;
  letter-spacing: 0.16em;
  color: var(--panel-soft);
}

.awp--panel .awp__head {
  gap: 4px;
  padding: 0 0 14px;
}

.awp--panel .awp__eyebrow {
  font-size: 9.5px;
  line-height: 1.5;
  letter-spacing: 0.14em;
}

.awp--panel .awp__title {
  font-size: 17.5px;
  line-height: 1.3;
  letter-spacing: -0.01em;
}

.awp--panel .awp__meta {
  margin-top: 0;
  font-size: 11.5px;
  line-height: 1.45;
}

.awp--panel .awp__seals {
  gap: 6px;
  padding-top: 6px;
}

.awp--panel .awp__seal {
  min-height: 20px;
}

.awp--panel .awp__list {
  padding: 12px 0 6px;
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
  gap: 12px;
  padding-top: 14px;
}

.awp--panel .awp__scan--code {
  gap: 7px;
  padding: 0 16px;
  font-size: 10.5px;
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

/* ═══ Pestañas Día / Cierre ═══ */
.awp__tabs {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
  padding: 4px;
  margin-bottom: 6px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
}

.awp__tab {
  flex: 1 1 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--panel-soft);
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.awp__tab--active {
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
}

.awp__tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.12);
  font-size: 9px;
  line-height: 1;
  letter-spacing: 0;
}

.awp__tab--active .awp__tab-count {
  background: rgb(var(--v-theme-surface), 0.22);
  color: rgb(var(--v-theme-surface));
}

/* ═══ Cuerpo desplazable ═══ */
.awp__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
  margin: 0 -4px;
  padding: 0 4px;
}

.awp__body::-webkit-scrollbar {
  display: none;
}

.awp__body .awp__list {
  flex: none;
  overflow: visible;
  padding: 4px 0 0;
}

/* ═══ Progreso ═══ */
.awp__progress {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 2px;
}

.awp__progress-track {
  flex: 1 1 auto;
  height: 3px;
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.12);
  overflow: hidden;
}

.awp__progress-fill {
  height: 100%;
  border-radius: inherit;
  background: rgb(var(--v-theme-on-surface), 0.55);
  transition: width 0.25s ease;
}

.awp__progress-fill--done {
  background: rgb(var(--v-theme-success));
}

.awp__progress-label {
  flex: 0 0 auto;
  font-size: 9.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--panel-soft);
}

/* ═══ Sellos de estado ═══ */
.awp__seal--ready {
  border-color: rgb(var(--v-theme-success), 0.4);
  color: rgb(var(--v-theme-success));
}

.awp__seal--ready .awp__seal-dot {
  background: rgb(var(--v-theme-success));
}

.awp__seal--future {
  border-style: dashed;
}

.awp__seal--open .awp__seal-dot {
  background: rgb(var(--v-theme-info));
}

/* ═══ Filtros del día ═══ */
.awp__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 2px 0 8px;
}

.awp__filter {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 0 8px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  background: transparent;
  color: var(--panel-soft);
  font: inherit;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
}

.awp__filter--active {
  border-color: rgb(var(--v-theme-on-surface), 0.8);
  background: rgb(var(--v-theme-on-surface), 0.08);
  color: currentColor;
}

.awp__filter-count {
  font-variant-numeric: tabular-nums;
  opacity: 0.6;
}

.awp__bulk {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 38px;
  margin-bottom: 4px;
  border: 1px dashed var(--panel-hairline);
  border-radius: 10px;
  background: transparent;
  color: var(--panel-soft);
  font: inherit;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}

.awp__bulk:active {
  background: var(--panel-hover);
}

@media (max-width: 699px) {
  .awp__tab {
    min-height: 38px;
    font-size: 10px;
  }

  .awp__filter {
    min-height: 32px;
    padding-inline: 10px;
    font-size: 10px;
  }

  .awp__bulk {
    min-height: 42px;
  }
}

@media (max-width: 699px) and (pointer: coarse) {
  .awp__tab,
  .awp__filter,
  .awp__bulk {
    min-height: 44px;
  }
}

/* ═══ Resumen del cierre ═══ */
.awp__summary {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 4px 0 8px;
}

.awp__summary-kicker {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--panel-faint);
}

.awp__summary-total-value {
  margin-top: 4px;
  font-size: 28px;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

.awp__summary-total-grouped {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin-top: 4px;
  font-size: 22px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

.awp__summary-meta {
  margin: 6px 0 0;
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--panel-soft);
}

.awp__kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  border: 1px solid var(--panel-hairline);
  border-radius: 12px;
  overflow: hidden;
  background: var(--panel-hairline);
}

.awp__kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 9px 10px;
  background: rgb(var(--v-theme-surface));
}

.awp__kpi-value {
  font-size: 16px;
  font-weight: 800;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.awp__kpi-label {
  font-size: 8.5px;
  line-height: 1.3;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--panel-faint);
}

.awp__ledger {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
  border-top: 1px dashed var(--panel-hairline);
  border-bottom: 1px dashed var(--panel-hairline);
}

.awp__ledger-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 14px;
  font-size: 11px;
  line-height: 1.4;
  color: var(--panel-soft);
}

.awp__ledger-row strong {
  font-variant-numeric: tabular-nums;
  color: currentColor;
}

.awp__services {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.awp__services-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.awp__services-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  font-size: 9px;
  font-weight: 700;
  color: var(--panel-soft);
}

.awp__services-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 18px 10px;
  border: 1px dashed var(--panel-hairline);
  border-radius: 12px;
  text-align: center;
  color: var(--panel-faint);
}

.awp__services-empty p {
  max-width: 220px;
  margin: 0;
  font-size: 10.5px;
  line-height: 1.5;
}

.awp__service-rows {
  display: flex;
  flex-direction: column;
  max-height: 230px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.awp__service-rows::-webkit-scrollbar {
  display: none;
}

.awp__service-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.08);
  font-size: 11px;
}

.awp__service-row:last-child {
  border-bottom: 0;
}

.awp__service-name {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  color: currentColor;
}

.awp__service-detail {
  font-size: 9.5px;
  color: var(--panel-faint);
}

.awp__service-amount {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}

/* ═══ Footer fijo ═══ */
.awp__footer {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--panel-hairline);
}

.awp__footer-note {
  margin: 0;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--panel-soft);
}

.awp__cta:disabled {
  opacity: 0.35;
  cursor: not-allowed;
  transform: none;
  filter: none;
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
