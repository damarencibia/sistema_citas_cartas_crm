<template>
  <div class="agenda">
    <div v-if="isOffline || pendingOpsCount > 0" class="agenda__offline" role="status">
      <v-icon size="16" aria-hidden="true">mdi-cloud-off-outline</v-icon>
      <span>
        {{ isOffline ? 'Sin conexión: trabajando con datos locales' : 'Sincronizando cambios…' }}
        <template v-if="pendingOpsCount > 0">
          · {{ pendingOpsCount }}
          {{ pendingOpsCount === 1 ? 'cambio por sincronizar' : 'cambios por sincronizar' }}
        </template>
      </span>
    </div>
    <div class="agenda__body">
      <div class="agenda__main">
        <div class="agenda__context">
          <h1 class="d-sr-only">{{ submoduleTitle }}</h1>

          <template v-if="tabKey === 'reservas' && !workspaceStore.isWorkMode">
            <span class="agenda__mode-switch">
              <BinarySwitch
                :model-value="teamView"
                left-label="Equipo"
                right-label="Individual"
                :switch-label="
                  teamView
                    ? 'Vista Equipo activa. Cambiar a Individual'
                    : 'Vista Individual activa. Cambiar a Equipo'
                "
                @update:model-value="setLayoutMode($event ? 'equipo' : 'individual')"
              />
            </span>

            <AgendaEmployeePicker
              v-model="filters.employee_id"
              :employees="employeeStore.activeEmployees"
              :loading="employeeStore.loading"
              :disabled="teamView"
              class="agenda__employee-picker"
            />
          </template>
        </div>

        <div class="agenda__content">
          <template v-if="tabKey === 'espera'">
            <div class="agenda__scroll">
              <div class="agenda__card agenda__card--waitlist">
                <WaitlistPanel
                  :entries="bookingStore.waitlist"
                  :loading="bookingStore.waitlistLoading"
                  @cancel="onWaitlistCancel"
                />
              </div>
            </div>
          </template>

          <template v-else-if="showTeamBoard">
            <div class="agenda__scroll">
              <div class="agenda__card">
                <TeamScheduleBoard
                  :date="filters.date ?? ''"
                  :employees="employeeStore.activeEmployees"
                  @change-date="onSelectUnifiedDay"
                  @open-booking="openDetail"
                  @select-employee="onTeamSelectEmployee"
                />
              </div>
            </div>
          </template>

          <template v-else>
            <div class="agenda__board">
              <MonthlyAgendaBoard
                :month-anchor="monthAnchor"
                :dates="monthDates"
                :bookings="monthBookings"
                :closed-dates="monthClosedDates"
                :offers-by-date="offersByDate"
                :closure-cutoffs-by-date="closureCutoffsByDate"
                :selected-date="filters.date"
                :loading="monthLoading"
                :refreshing="refreshing"
                @select-date="onSelectUnifiedDay"
                @prev-month="shiftMonth(-1)"
                @next-month="shiftMonth(1)"
                @prev-year="shiftYear(-1)"
                @next-year="shiftYear(1)"
                @today="goToTodayMonth"
                @refresh="refreshAgenda"
              />
            </div>
          </template>
        </div>
      </div>

      <AgendaWorkspacePanel
        v-if="showWorkspacePanel"
        class="agenda__panel"
        :selected-date="filters.date"
        :bookings="monthBookings"
        :closed-dates="monthClosedDates"
        :blocked-slots="dayBlocks"
        :employee-names="employeeNamesById"
        :employee-name="selectedEmployeeName"
        :can-close="!!filters.employee_id"
        :extras="dayExtras"
        :employee-id="filters.employee_id"
        :tenant-id="tenantId"
        :waitlist-counts="waitlistCounts"
        :closure-cutoff-minutes="closureCutoffMinutes"
        :pending-offers="pendingOffersByBooking"
        :cancelled-bookings-with-offers="cancelledBookingsWithOffers"
        :allow-future-close="allowFutureClose"
        @update:allow-future-close="allowFutureClose = $event"
        @open-booking="onPanelBooking"
        @open-block="onReleaseBlock"
        @scan-qr="showQrScanner = true"
        @close-booking="onPanelCloseBooking"
        @no-show-booking="onPanelNoShowBooking"
        @unmark-booking="onUnmarkBooking"
        @remove-extra="onPanelRemoveExtra"
        @extras-changed="loadDayExtras"
        @mark-all-attended="onMarkAllAttended"
        @close-day="onPanelCloseDay"
        @reopen-closure="onPanelReopen"
      />
    </div>

    <!-- Panel del día en móvil: un solo overlay para agenda y detalle -->
    <v-dialog
      :model-value="dayDialogOpen"
      fullscreen
      :scrim="false"
      transition="dialog-bottom-transition"
      class="agenda-day-dialog"
      @update:model-value="onDayDialogUpdate"
    >
      <BookingDetailDialog
        v-if="showDetail"
        :visible="showDetail"
        inline
        :booking="selectedBooking"
        :waitlist-entries="selectedBooking ? (waitlistBySlot[selectedBooking.id] ?? []) : []"
        :tenant-name="tenantStore.tenant?.name"
        :tenant-slug="tenantStore.tenant?.slug"
        :can-offer-waitlist="selectedQueueOptions?.can_offer ?? true"
        :waitlist-min-lead-minutes="selectedQueueOptions?.min_lead_minutes ?? null"
        show-actions
        @close="closeDetail()"
        @cancel-turn="onCancelTurn"
        @mark-attended="onDetailMarkAttended"
        @mark-no-show="onDetailMarkNoShow"
        @waitlist-remove="onWaitlistCancel"
        @waitlist-assign="onWaitlistAssign"
        @offer-slot="onOfferSlot"
        @assign-first="onAssignFirst"
        @approve-offer="onApproveOffer"
        @cancel-offer="onCancelOffer"
        @rotate-offer="onRotateOffer"
        @discard-queue="onDiscardQueue"
        @reopen-booking="onReopenSelected"
      />

      <AgendaWorkspacePanel
        v-else
        variant="dialog"
        :selected-date="filters.date"
        :bookings="monthBookings"
        :closed-dates="monthClosedDates"
        :blocked-slots="dayBlocks"
        :employee-names="employeeNamesById"
        :employee-name="selectedEmployeeName"
        :can-close="!!filters.employee_id"
        :extras="dayExtras"
        :employee-id="filters.employee_id"
        :tenant-id="tenantId"
        :waitlist-counts="waitlistCounts"
        :closure-cutoff-minutes="closureCutoffMinutes"
        :pending-offers="pendingOffersByBooking"
        :cancelled-bookings-with-offers="cancelledBookingsWithOffers"
        :allow-future-close="allowFutureClose"
        @update:allow-future-close="allowFutureClose = $event"
        @open-booking="onPanelBooking"
        @open-block="onReleaseBlock"
        @scan-qr="showQrScanner = true"
        @close-booking="onPanelCloseBooking"
        @no-show-booking="onPanelNoShowBooking"
        @unmark-booking="onUnmarkBooking"
        @remove-extra="onPanelRemoveExtra"
        @extras-changed="loadDayExtras"
        @mark-all-attended="onMarkAllAttended"
        @close-day="onPanelCloseDay"
        @reopen-closure="onPanelReopen"
        @close="dayDialogOpen = false"
      />
    </v-dialog>

    <template v-if="!dayDialogOpen">
      <BookingDetailDialog
        :visible="showDetail"
        :booking="selectedBooking"
        :waitlist-entries="selectedBooking ? (waitlistBySlot[selectedBooking.id] ?? []) : []"
        :tenant-name="tenantStore.tenant?.name"
        :tenant-slug="tenantStore.tenant?.slug"
        :can-offer-waitlist="selectedQueueOptions?.can_offer ?? true"
        :waitlist-min-lead-minutes="selectedQueueOptions?.min_lead_minutes ?? null"
        show-actions
        @close="closeDetail()"
        @cancel-turn="onCancelTurn"
        @mark-attended="onDetailMarkAttended"
        @mark-no-show="onDetailMarkNoShow"
        @waitlist-remove="onWaitlistCancel"
        @waitlist-assign="onWaitlistAssign"
        @offer-slot="onOfferSlot"
        @assign-first="onAssignFirst"
        @approve-offer="onApproveOffer"
        @cancel-offer="onCancelOffer"
        @rotate-offer="onRotateOffer"
        @discard-queue="onDiscardQueue"
        @reopen-booking="onReopenSelected"
      />
    </template>

    <QrCloseDialog v-model="showQrScanner" @closed="onQrClosed" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useNotification } from '@/shared/composables/useNotification';
import { useBookingStore } from '../stores/booking.store';
import { useEmployeeStore } from '../stores/employee.store';
import BookingDetailDialog from '../components/BookingDetailDialog.vue';
import WaitlistPanel from '../components/WaitlistPanel.vue';
import QrCloseDialog from '../components/QrCloseDialog.vue';
import AgendaEmployeePicker from '../components/AgendaEmployeePicker.vue';
import BinarySwitch from '@/shared/components/BinarySwitch.vue';
import MonthlyAgendaBoard from '../components/MonthlyAgendaBoard.vue';
import AgendaWorkspacePanel from '../components/AgendaWorkspacePanel.vue';
import { dailyExtrasRepository } from '../repositories/daily-extras.repository';
import { dailyClosureRepository } from '../repositories/daily-closure.repository';
import { scheduleRepository } from '../repositories/schedule.repository';
import { computeClosureTotals } from '../utils/closureTotals';
import { resolveClosureCutoffMinutes } from '../utils/closureSchedule';
import { waitlistMatchesBookingSlotAndOrigin } from '../utils/waitlistSlotMatching';
import { bookingRepository } from '../repositories/booking.repository';
import { isOffline, pendingOpsCount } from '@/shared/offline/sync';
import { blockedSlotsRepository } from '../repositories/blocked-slots.repository';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useUiStore } from '@/shared/stores/ui.store';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import { useOwnEmployee } from '../composables/useOwnEmployee';
import { useAgendaRealtime } from '../composables/useAgendaRealtime';
import type { HolidayException, Schedule } from '../types/schedule.types';
import type {
  Booking,
  WaitlistEntry,
  WaitlistOfferIndicator,
  DailyExtra,
  BlockedSlot,
  QrCloseResult,
  CancelTurnPayload,
  NoShowOptions,
  WaitlistSlotEventAction,
} from '../types/booking.types';
import TeamScheduleBoard from '../components/TeamScheduleBoard.vue';

const bookingStore = useBookingStore();
const employeeStore = useEmployeeStore();
const tenantStore = useTenantStore();
const authStore = useAuthStore();
const uiStore = useUiStore();
const notification = useNotification();
const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();

const monthAnchor = ref(new Date().toISOString().split('T')[0]);
const monthLoading = ref(false);
/** Sincronización manual (botón refresh): no muestra el esqueleto de la grilla. */
const refreshing = ref(false);
/** Reservas del mes visible (para la grilla y el panel del día) */
const monthBookings = ref<Booking[]>([]);
/** Citas canceladas del día/empleado que aún tienen una oferta de waitlist vigente */
const cancelledBookingsWithOffers = ref<Booking[]>([]);
/** Fechas del mes visible con cierre vigente */
const monthClosedDates = ref<string[]>([]);
/** Horario semanal + excepciones, para calcular la hora de cierre por día. */
const closureSchedules = ref<Schedule[]>([]);
const closureHolidays = ref<HolidayException[]>([]);
const dayBlocks = ref<BlockedSlot[]>([]);
const dayDialogOpen = ref(false);
const showDetail = ref(false);
const showQrScanner = ref(false);
// Apertura del escáner desde el dock móvil (AppSidebar) vía ui.store.
watch(
  () => uiStore.qrScannerOpen,
  (open) => {
    if (open && !showQrScanner.value) showQrScanner.value = true;
  },
);
watch(showQrScanner, (open) => {
  if (!open && uiStore.qrScannerOpen) uiStore.setQrScannerOpen(false);
});
const allowFutureClose = ref(false);
const selectedBooking = ref<Booking | null>(null);
/** Margen/opciones de cola de la cita abierta (se consulta al abrir la ficha). */
const selectedQueueOptions = ref<NoShowOptions | null>(null);
const isEmployeeView = computed(() => authStore.userRole === 'employee');
const { ownEmployeeId: myEmployeeId, resolveOwnEmployeeId } = useOwnEmployee();
const workspaceStore = useWorkspaceStore();
let adminEmployeeId: string | null = null;
const teamView = ref(route.query.vista === 'equipo');
const showTeamBoard = computed(() => !workspaceStore.isWorkMode && teamView.value);
/** Panel de día solo en la vista individual de reservas del mes */
const showWorkspacePanel = computed(() => tabKey.value === 'reservas' && !showTeamBoard.value);

function setLayoutMode(mode: 'equipo' | 'individual') {
  dayDialogOpen.value = false;
  router.replace({
    query: {
      tab: 'reservas',
      ...(mode === 'equipo' ? { vista: 'equipo' } : {}),
    },
  });
}

function onTeamSelectEmployee(employeeId: string) {
  filters.employee_id = employeeId;
  setLayoutMode('individual');
}

const filters = reactive({
  date: new Date().toISOString().split('T')[0] as string | null,
  employee_id: null as string | null,
});

/**
 * El modo Trabajo pertenece siempre al empleado vinculado a la cuenta.
 * Al volver a Admin restauramos la última selección administrativa para
 * no perder el contexto de gestión.
 */
async function syncEmployeeForWorkspaceMode() {
  if (workspaceStore.isWorkMode || isEmployeeView.value) {
    adminEmployeeId = filters.employee_id;
    myEmployeeId.value = await resolveOwnEmployeeId();
    filters.employee_id = myEmployeeId.value;
    return;
  }

  filters.employee_id = employeeStore.activeEmployees.some((e) => e.id === adminEmployeeId)
    ? adminEmployeeId
    : (employeeStore.activeEmployees[0]?.id ?? null);
  adminEmployeeId = filters.employee_id;
}

const tabKey = computed<'reservas' | 'espera'>(() => {
  const t = route.query.tab;
  return t === 'espera' ? 'espera' : 'reservas';
});

const submoduleTitle = computed(() => {
  switch (tabKey.value) {
    case 'espera':
      return 'Espera';
    default:
      return workspaceStore.isWorkMode
        ? 'Mi Agenda'
        : teamView.value
          ? 'Mi Día del Equipo'
          : 'Reservas';
  }
});

const tenantId = computed(() => authStore.tenantId ?? tenantStore.tenant?.id ?? '');

/** Mapa id → nombre para la meta de los bloques de la vista unificada */
const employeeNamesById = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {};
  for (const e of employeeStore.employees) {
    map[e.id] = `${e.first_name} ${e.last_name}`;
  }
  return map;
});

/** Rango de años navegables en la agenda (calendario, picker y tablero de equipo) */
const AGENDA_YEAR_MIN = 2026;
const AGENDA_YEAR_MAX = 2035;

function isWithinAgendaYears(date: Date): boolean {
  const year = date.getFullYear();
  return year >= AGENDA_YEAR_MIN && year <= AGENDA_YEAR_MAX;
}

/** En la vista mensual, elegir un día también mueve el mes visible a su mes */
function onSelectUnifiedDay(day: string) {
  if (!isWithinAgendaYears(new Date(`${day}T12:00:00`))) return;
  filters.date = day;
  monthAnchor.value = day;
  if (smAndDown.value && tabKey.value === 'reservas' && !teamView.value) {
    dayDialogOpen.value = true;
  }
}

const selectedEmployeeName = computed(() => {
  if (!filters.employee_id) return '';
  const emp = employeeStore.employees.find((e) => e.id === filters.employee_id);
  return emp ? `${emp.first_name} ${emp.last_name}` : '';
});

/**
 * Reservas que participan del mapa de cola: agenda, mes y la ficha
 * seleccionada. La ficha cancelada sale de los listados, pero debe
 * seguir mostrando su oferta y su link.
 */
const waitlistBookings = computed<Booking[]>(() => {
  const byId = new Map<string, Booking>();
  for (const b of bookingStore.bookings) byId.set(b.id, b);
  for (const b of monthBookings.value) byId.set(b.id, b);
  for (const b of cancelledBookingsWithOffers.value) byId.set(b.id, b);
  if (selectedBooking.value) byId.set(selectedBooking.value.id, selectedBooking.value);
  return [...byId.values()];
});

/** Oferta `notified` → reserva cancelada de origen (`blocked_slots.booking_id`). */
const offerSourceBookingByWaitlist = computed(() => {
  const byWaitlist = new Map<string, string>();
  for (const block of dayBlocks.value) {
    if (block.source !== 'waitlist_offer') continue;
    if (block.waitlist_id && block.booking_id) {
      byWaitlist.set(block.waitlist_id, block.booking_id);
    }
  }
  return byWaitlist;
});

const waitlistBySlot = computed<Record<string, WaitlistEntry[]>>(() => {
  const map: Record<string, WaitlistEntry[]> = {};
  const now = new Date();
  for (const b of waitlistBookings.value) {
    if (!b.date || !b.start_time) continue;
    const matches = bookingStore.waitlist.filter(
      (e) =>
        (e.status === 'waiting' || e.status === 'notified') &&
        (!e.entry_expires_at || new Date(e.entry_expires_at) > now) &&
        waitlistMatchesBookingSlotAndOrigin(
          e,
          b,
          e.status === 'notified' ? offerSourceBookingByWaitlist.value.get(e.id) : undefined,
        ),
    );
    if (matches.length) map[b.id] = matches;
  }
  return map;
});

/** Extras sin cita del empleado/día seleccionados (para el panel del día). */
const dayExtras = ref<DailyExtra[]>([]);

async function loadDayExtras() {
  if (!filters.employee_id || !filters.date) {
    dayExtras.value = [];
    return;
  }
  try {
    dayExtras.value = await dailyExtrasRepository.getByEmployeeAndDate(
      filters.employee_id,
      filters.date,
    );
  } catch {
    dayExtras.value = [];
  }
}

const waitlistCounts = computed<Record<string, number>>(() =>
  Object.fromEntries(
    Object.entries(waitlistBySlot.value).map(([id, entries]) => [id, entries.length]),
  ),
);

const closureCutoffMinutes = computed(() =>
  resolveClosureCutoffMinutes({
    date: filters.date ?? null,
    employeeId: filters.employee_id ?? null,
    schedules: closureSchedules.value,
    holidays: closureHolidays.value,
  }),
);

const closureCutoffsByDate = computed<Record<string, number>>(() => {
  const map: Record<string, number> = {};
  const employeeId = filters.employee_id ?? null;
  for (const date of monthDates.value) {
    map[date] = resolveClosureCutoffMinutes({
      date,
      employeeId,
      schedules: closureSchedules.value,
      holidays: closureHolidays.value,
    });
  }
  return map;
});

/** Ofertas enviadas y aún vigentes, una por cita (la de expiración más temprana de cada una). */
const pendingOffersByBooking = computed<Record<string, WaitlistOfferIndicator>>(() => {
  const map: Record<string, WaitlistOfferIndicator> = {};
  const now = Date.now();
  for (const [bookingId, entries] of Object.entries(waitlistBySlot.value)) {
    let earliest: WaitlistEntry | null = null;
    let earliestExpires = Infinity;
    for (const entry of entries) {
      if (
        entry.status === 'notified' &&
        !!entry.offer_token &&
        !!entry.offer_expires_at &&
        new Date(entry.offer_expires_at).getTime() > now
      ) {
        const expires = new Date(entry.offer_expires_at).getTime();
        if (expires < earliestExpires) {
          earliestExpires = expires;
          earliest = entry;
        }
      }
    }
    if (earliest) {
      map[bookingId] = {
        waitlist_id: earliest.id,
        customer_name: earliest.customer_name,
        expires_at: earliest.offer_expires_at,
      };
    }
  }
  return map;
});

/** Ofertas de waitlist activas (cliente esperando confirmar), agrupadas por fecha del slot ofrecido. */
const offersByDate = computed<Record<string, WaitlistOfferIndicator[]>>(() => {
  const map: Record<string, WaitlistOfferIndicator[]> = {};
  const now = Date.now();
  for (const [, entries] of Object.entries(waitlistBySlot.value)) {
    for (const entry of entries) {
      if (
        entry.status === 'notified' &&
        !!entry.offer_token &&
        !!entry.offer_expires_at &&
        !!entry.offered_slot_date &&
        new Date(entry.offer_expires_at).getTime() > now
      ) {
        (map[entry.offered_slot_date] ??= []).push({
          waitlist_id: entry.id,
          customer_name: entry.customer_name,
          expires_at: entry.offer_expires_at,
        });
      }
    }
  }
  return map;
});

async function loadDayBlocks() {
  if (!tenantId.value || !filters.employee_id || !filters.date) {
    dayBlocks.value = [];
    return;
  }
  try {
    dayBlocks.value = await blockedSlotsRepository.getByEmployeeAndDate(
      tenantId.value,
      filters.employee_id,
      filters.date,
    );
  } catch {
    dayBlocks.value = [];
  }
}

/** Rango del mes visible: primer y último día */
const monthRange = computed(() => {
  const anchor = new Date(`${monthAnchor.value}T12:00:00`);
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  return [toIsoDate(first), toIsoDate(last)] as const;
});

/** Grilla del mes: semanas completas (lunes primero), 5 o 6 filas */
const monthDates = computed(() => {
  const anchor = new Date(`${monthAnchor.value}T12:00:00`);
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);

  const start = new Date(first);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(last);
  end.setDate(end.getDate() + (6 - ((end.getDay() + 6) % 7)));

  const dates: string[] = [];
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    dates.push(toIsoDate(cursor));
  }
  return dates;
});

/** Reservas del mes visible para la grilla mensual y su panel de día */
async function loadMonthData(silent = false) {
  if (!silent) monthLoading.value = true;
  try {
    const [start, end] = monthRange.value;
    monthBookings.value = await bookingRepository.getByFilters({
      date_from: start,
      date_to: end,
      employee_id: filters.employee_id,
    });
  } finally {
    if (!silent) monthLoading.value = false;
  }
}

/** Citas canceladas del día/empleado que aún tienen una oferta de waitlist vigente.
   Se necesitan porque getByFilters excluye las canceladas, pero el panel de día
   debe mostrar la cita (y su indicador de "esperando confirmación") mientras la
   oferta no se resuelva. */
async function loadCancelledBookingsWithOffers() {
  cancelledBookingsWithOffers.value = [];
  if (!filters.employee_id || !filters.date) return;
  try {
    const cancelled = await bookingRepository.getByFilters({
      date: filters.date,
      employee_id: filters.employee_id,
      includeCancelled: true,
    });
    const now = Date.now();
    cancelledBookingsWithOffers.value = cancelled.filter((b) => {
      if (b.status !== 'cancelled') return false;
      return bookingStore.waitlist.some(
        (e) =>
          e.status === 'notified' &&
          !!e.offer_token &&
          !!e.offer_expires_at &&
          new Date(e.offer_expires_at).getTime() > now &&
          waitlistMatchesBookingSlotAndOrigin(
            e,
            b,
            offerSourceBookingByWaitlist.value.get(e.id),
          ),
      );
    });
  } catch {
    cancelledBookingsWithOffers.value = [];
  }
}

/** Cierres vigentes del mes visible (sello en la grilla y CTA del panel) */
async function loadMonthClosedDates() {
  if (!filters.employee_id) {
    monthClosedDates.value = [];
    return;
  }
  try {
    const [start, end] = monthRange.value;
    const closures = await dailyClosureRepository.getByEmployeeAndRange(
      filters.employee_id,
      start,
      end,
    );
    monthClosedDates.value = closures.map((c) => c.date);
  } catch {
    monthClosedDates.value = [];
  }
}

async function loadClosureSchedule() {
  const employeeId = filters.employee_id ?? null;
  if (!employeeId || !tenantId.value) {
    closureSchedules.value = [];
    closureHolidays.value = [];
    return;
  }

  try {
    const [employeeSchedules, businessSchedules, holidays] = await Promise.all([
      scheduleRepository.getByEmployee(employeeId),
      scheduleRepository.getByEmployee(null),
      scheduleRepository.getHolidays(tenantId.value, employeeId),
    ]);
    const schedulesById = new Map<string, Schedule>();
    for (const schedule of [...businessSchedules, ...employeeSchedules]) {
      schedulesById.set(schedule.id, schedule);
    }
    closureSchedules.value = [...schedulesById.values()];
    closureHolidays.value = holidays;
  } catch {
    closureSchedules.value = [];
    closureHolidays.value = [];
  }
}

function shiftMonth(delta: number) {
  const d = new Date(`${monthAnchor.value}T12:00:00`);
  d.setDate(1);
  d.setMonth(d.getMonth() + delta);
  if (!isWithinAgendaYears(d)) return;
  monthAnchor.value = toIsoDate(d);
}

function shiftYear(delta: number) {
  const d = new Date(`${monthAnchor.value}T12:00:00`);
  d.setDate(1);
  d.setFullYear(d.getFullYear() + delta);
  if (!isWithinAgendaYears(d)) return;
  monthAnchor.value = toIsoDate(d);
}

function goToTodayMonth() {
  const today = new Date().toISOString().split('T')[0];
  if (!isWithinAgendaYears(new Date(`${today}T12:00:00`))) return;
  monthAnchor.value = today;
  filters.date = today;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

watch(
  () => filters.employee_id,
  () => {
    loadMonthData();
    loadMonthClosedDates();
    void loadCancelledBookingsWithOffers();
    void loadClosureSchedule();
  },
  { immediate: true },
);

watch(() => [filters.employee_id, filters.date], loadDayBlocks, { immediate: true });
watch(
  () => filters.date,
  () => {
    void loadCancelledBookingsWithOffers();
  },
);

watch(monthAnchor, () => {
  loadMonthData();
  loadMonthClosedDates();
});

onMounted(async () => {
  // El dock pudo pedir el escáner antes de navegar hasta aquí.
  if (uiStore.qrScannerOpen) showQrScanner.value = true;
  await employeeStore.fetchEmployees();
  await syncEmployeeForWorkspaceMode();
  await loadForTab(tabKey.value);
  await bookingStore.fetchWaitlist();
});

watch(
  () => workspaceStore.isWorkMode,
  async () => {
    await syncEmployeeForWorkspaceMode();
  },
);

watch(
  () => route.query.tab,
  (tab) => {
    dayDialogOpen.value = false;
    loadForTab((tab as string) ?? 'reservas');
  },
);

watch(
  () => route.query.vista,
  (vista) => {
    dayDialogOpen.value = false;
    teamView.value = vista === 'equipo';
  },
);

/** Al cerrar el día se descartan sus subvistas para no dejarlas huérfanas. */
watch(dayDialogOpen, (open) => {
  if (!open) {
    showDetail.value = false;
  }
});

watch(
  filters,
  () => {
    bookingStore.setFilters({
      date: filters.date ?? undefined,
      employee_id: filters.employee_id,
    });
    if (tabKey.value === 'reservas') bookingStore.fetchBookings();
  },
  { deep: true },
);

watch(
  () => uiStore.sidebar,
  (open) => {
    if (open && showDetail.value) {
      closeDetail();
    }
  },
);

async function loadForTab(tab: string) {
  if (tab === 'reservas') {
    await bookingStore.fetchBookings({
      date: filters.date ?? undefined,
      employee_id: filters.employee_id,
    });
    await loadMonthData();
    await loadMonthClosedDates();
  }
}

/**
 * Refresco manual de la agenda (botón del calendario): vuelve a traer los
 * turnos del mes y del día, extras, bloqueos, cierres y lista de espera.
 */
async function refreshAgenda() {
  if (refreshing.value) return;
  refreshing.value = true;
  try {
    await Promise.all([
      bookingStore.fetchBookings({
        date: filters.date ?? undefined,
        employee_id: filters.employee_id,
      }),
      loadMonthData(true),
      loadMonthClosedDates(),
      loadDayExtras(),
      loadDayBlocks(),
      bookingStore.fetchWaitlist(),
    ]);
    // Mantiene actualizado el margen de la ficha abierta (p. ej. si cruza el corte).
    await refreshSelectedQueueOptions();
  } finally {
    refreshing.value = false;
  }
}

/**
 * Refresco automático: escucha cambios de `bookings`/`walkin_queue` del tenant
 * por Realtime y refresca la agenda sin pulsar el botón. Incluye polling de
 * respaldo y refresco al recuperar la pestaña.
 */
useAgendaRealtime(() => tenantId.value, refreshAgenda);

/** Sincronización automática del botón de turnos: se dispara solo con cambios pendientes. */
watch(
  () => pendingOpsCount.value,
  (count) => {
    if (count > 0) {
      void refreshAgenda();
    }
  },
  { flush: 'post' },
);

/**
 * Recalcula si la cita abierta todavía tiene margen para ofrecerse a la cola.
 * Si falla, se deja el comportamiento anterior (permitir cola).
 */
async function refreshSelectedQueueOptions() {
  if (!selectedBooking.value) {
    selectedQueueOptions.value = null;
    return;
  }
  try {
    selectedQueueOptions.value = await bookingStore.getNoShowOptions(selectedBooking.value.id);
  } catch {
    selectedQueueOptions.value = null;
  }
}

async function openDetail(booking: Booking) {
  selectedBooking.value = booking;
  showDetail.value = true;
  selectedQueueOptions.value = null;
  await refreshSelectedQueueOptions();
}

/** Cierra el detalle sin tocar el panel de agenda que queda detrás. */
function closeDetail() {
  showDetail.value = false;
  selectedQueueOptions.value = null;
}

/**
 * El dialog del día es la única superficie: si Vuetify pide cerrarlo
 * (back, Escape o clic fuera) con una subvista abierta, cerramos la
 * subvista y mantenemos la agenda.
 */
function onDayDialogUpdate(value: boolean) {
  if (value) {
    dayDialogOpen.value = true;
    return;
  }
  if (showDetail.value) {
    closeDetail();
    return;
  }
  dayDialogOpen.value = false;
}

/** Acciones del panel del día: el panel queda detrás para volver a la agenda */
function onPanelBooking(booking: Booking) {
  openDetail(booking);
}

async function refreshBookings() {
  await bookingStore.fetchBookings();
}

async function recordQueueEvent(
  bookingId: string,
  action: WaitlistSlotEventAction,
  waitlistId?: string | null,
  reason?: string | null,
) {
  try {
    await bookingStore.recordWaitlistSlotEvent(bookingId, action, waitlistId, reason);
  } catch {
    // La estadística no debe bloquear la operación principal.
  }
}

async function onCancelTurn(data: CancelTurnPayload) {
  const booking = selectedBooking.value;
  if (!booking) return;
  try {
    // Sin margen suficiente, nunca se ofrece a la cola: se libera/bloquea.
    const canOffer = selectedQueueOptions.value?.can_offer ?? true;
    const queueAction: CancelTurnPayload['queueAction'] = canOffer
      ? data.queueAction
      : 'release';

    // Si había una oferta pendiente, se cancela para no dejar un hold huérfano.
    const pending = (waitlistBySlot.value[booking.id] ?? []).find(
      (entry) => entry.status === 'notified' && !!entry.offer_token,
    );
    if (pending) {
      await bookingStore.cancelWaitlistOffer(pending.id);
    }
    const updated = await bookingStore.updateStatus(
      booking.id,
      'cancelled',
      data.reason || undefined,
      'employee',
    );
    // La cita cancelada sale del listado de agenda; conservamos la ficha
    // actualizada para que el detalle refleje el estado y las acciones de cola.
    selectedBooking.value = updated;

    if (data.keepBlocked && booking.employee_id) {
      await blockedSlotsRepository.create({
        tenant_id: booking.tenant_id,
        employee_id: booking.employee_id ?? '',
        date: booking.date,
        start_time: booking.start_time?.slice(0, 5) || '',
        end_time: booking.end_time?.slice(0, 5) || '',
        reason: data.reason || 'Turno cancelado',
        created_by: authStore.user?.id ?? null,
      });
      await recordQueueEvent(
        booking.id,
        'blocked',
        null,
        canOffer ? 'Horario bloqueado por el negocio' : 'Sin margen para ofrecer a la cola',
      );
      notification.success('Turno cancelado y horario bloqueado');
      await refreshAfterSlotChange();
      closeDetail();
      return;
    }

    // El panel de cancelación ya decidió qué hacer con el turno:
    // liberarlo sin oferta, ofrecerlo al primero o a una persona concreta.
    let offered = false;
    if (queueAction === 'release') {
      await recordQueueEvent(
        booking.id,
        canOffer ? 'release' : 'not_offerable',
        null,
        canOffer ? 'Liberado sin oferta a la cola' : 'Sin margen para ofrecer a la cola',
      );
      notification.success(
        canOffer
          ? 'Turno cancelado; el horario quedó disponible'
          : 'Turno cancelado; ya no había margen para ofrecerlo a la cola',
      );
    } else {
      try {
        const waitlistId = queueAction === 'specific' ? data.waitlistId : null;
        const result = await bookingStore.offerWaitlistSlot(booking.id, waitlistId);
        offered = result.action === 'offer';
        if (offered) {
          await recordQueueEvent(
            booking.id,
            'offer',
            result.waitlist_id,
            'Oferta enviada desde cancelación',
          );
          notification.success(
            `Turno cancelado. Link de confirmación generado para ${
              result.customer_name || 'la persona seleccionada'
            }.`,
          );
        } else {
          await recordQueueEvent(
            booking.id,
            'not_offerable',
            null,
            result.message || 'Sin margen para ofrecer a la cola',
          );
          notification.success('Turno cancelado; el horario quedó disponible');
        }
      } catch (offerError) {
        await recordQueueEvent(
          booking.id,
          'not_offerable',
          null,
          (offerError as Error).message || 'No se pudo ofrecer a la cola',
        );
        notification.warning(
          (offerError as Error).message ||
            'Turno cancelado, pero no pudimos ofrecerlo a la lista de espera',
        );
      }
    }

    await refreshAfterSlotChange();
    // Si hay una oferta activa, dejamos la ficha abierta para copiar el link.
    if (!offered) closeDetail();
  } catch (e) {
    notification.error((e as Error).message || 'Error al cancelar turno');
  }
}

async function onReleaseBlock(block: BlockedSlot) {
  try {
    await blockedSlotsRepository.remove(block.id);
    notification.success('Bloqueo liberado');
    await loadDayBlocks();
  } catch {
    notification.error('Error al liberar el bloqueo');
  }
}

// Waitlist handlers
async function onWaitlistCancel(entry: WaitlistEntry) {
  try {
    if (entry.status === 'notified') {
      await bookingStore.cancelWaitlistOffer(entry.id);
      notification.success('Oferta cancelada; el turno quedó disponible');
    } else {
      await bookingStore.cancelWaitlistEntry(entry.id);
      notification.success('Entrada de lista de espera cancelada');
    }
    await refreshAfterSlotChange();
  } catch {
    notification.error('Error al cancelar la lista de espera');
  }
}

// Cierre por QR: la RPC ya cerró la cita y registró el log; aquí solo
// se refrescan agenda, mes y panel del día.
async function onQrClosed(result: QrCloseResult) {
  await refreshBookings();
  await loadMonthData();
  if (result.already_completed) {
    notification.info(`La cita de ${result.customer_name} ya estaba cerrada`);
  } else {
    notification.success(`Cita de ${result.customer_name} cerrada por QR`);
  }
}

// Handlers del panel del día: asistencia, no-show y extras
async function onMarkAttended(booking: Booking) {
  try {
    // Si estaba marcada como no asistió, primero se reabre para liberar oferta/bloqueo.
    if (booking.status === 'no_show') {
      await bookingStore.reopenBooking(booking.id);
    }
    await bookingStore.updateStatus(booking.id, 'completed');
    notification.success(`${booking.customer_name || 'Cliente'} marcado como asistido`);
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'Error al actualizar estado');
  }
}

async function onMarkNoShow(booking: Booking) {
  try {
    // Cierre diario: el cliente no asistió y el turno se consume.
    // No se ofrece a la cola; la cola se activa solo con cancelaciones.
    await bookingStore.resolveNoShow(booking.id, 'closed');
    await recordQueueEvent(booking.id, 'no_show_closed', null, 'Cierre por no-show');
    notification.success(
      `${booking.customer_name || 'Cliente'} marcado como no asistido; turno cerrado`,
    );
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'Error al actualizar estado');
  }
}

/** Acciones de asistencia desde la ficha de detalle (sin payload). */
async function onDetailMarkAttended() {
  if (selectedBooking.value) await onMarkAttended(selectedBooking.value);
}

async function onDetailMarkNoShow() {
  if (selectedBooking.value) await onMarkNoShow(selectedBooking.value);
}

async function onUnmarkBooking(booking: Booking) {
  try {
    if (['no_show', 'completed', 'cancelled'].includes(booking.status)) {
      const updated = await bookingStore.reopenBooking(booking.id);
      if (selectedBooking.value?.id === booking.id) selectedBooking.value = updated;
    } else {
      const updated = await bookingStore.updateStatus(booking.id, 'confirmed');
      if (selectedBooking.value?.id === booking.id) selectedBooking.value = updated;
    }
    notification.success('Cita desmarcada');
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'No pudimos desmarcar la cita');
  }
}

async function refreshAfterSlotChange() {
  await refreshBookings();
  try {
    await bookingStore.expireWaitlistOffers();
  } catch {
    // El cron del servidor sigue corriendo; la expiración local es red de seguridad.
  }
  await bookingStore.fetchWaitlist();
  await loadMonthData();
  await loadDayBlocks();
  await loadCancelledBookingsWithOffers();
  if (selectedBooking.value) {
    const fresh = bookingStore.bookings.find((b) => b.id === selectedBooking.value?.id);
    if (fresh) selectedBooking.value = fresh;
    await refreshSelectedQueueOptions();
  }
}

async function onDiscardQueue() {
  const booking = selectedBooking.value;
  if (!booking) return;
  try {
    const time = booking.start_time?.slice(0, 5) ?? '';
    const matching = bookingStore.waitlist.filter(
      (e) =>
        (e.status === 'waiting' || e.status === 'notified') &&
        (!e.entry_expires_at || new Date(e.entry_expires_at).getTime() > Date.now()) &&
        e.service_id === booking.service_id &&
        e.preferred_date === booking.date &&
        (e.preference === 'flexible' ||
          e.preferred_times?.some((t) => t.slice(0, 5) === time) ||
          (!!e.preferred_time_start && e.preferred_time_start.slice(0, 5) === time)) &&
        (e.employee_id === null || e.employee_id === booking.employee_id),
    );

    for (const entry of matching) {
      if (entry.status === 'notified') {
        try {
          await bookingStore.cancelWaitlistOffer(entry.id);
        } catch {
          // Si la oferta ya no existe, continuamos con la cancelación de la entrada.
        }
      }
      await bookingStore.cancelWaitlistEntry(entry.id);
    }

    await refreshAfterSlotChange();
    notification.success('Cola descartada; el turno quedó disponible');
  } catch (e) {
    notification.error((e as Error).message || 'No pudimos descartar la cola');
  }
}

async function onOfferSlot() {
  const booking = selectedBooking.value;
  if (!booking) return;
  try {
    const result = await bookingStore.offerWaitlistSlot(booking.id);
    if (result.action === 'offer') {
      await recordQueueEvent(booking.id, 'offer', result.waitlist_id, 'Oferta desde la ficha');
      notification.success(
        `Link generado para ${result.customer_name || 'el primero en la cola'}`,
      );
    } else {
      await recordQueueEvent(
        booking.id,
        'not_offerable',
        null,
        result.message || 'Sin margen para ofrecer a la cola',
      );
      notification.info(result.message || 'El turno quedó disponible');
    }
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'No pudimos generar el link');
  }
}

async function onAssignFirst() {
  const booking = selectedBooking.value;
  if (!booking) return;
  try {
    await bookingStore.assignWaitlistToBooking(booking.id);
    await recordQueueEvent(booking.id, 'assign', null, 'Asignación al primero en la cola');
    notification.success('Turno asignado al primero en la cola');
    closeDetail();
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'No pudimos asignar el turno');
  }
}

async function onWaitlistAssign(entry: WaitlistEntry) {
  const booking = selectedBooking.value;
  if (!booking) return;
  try {
    await bookingStore.assignWaitlistToBooking(booking.id, entry.id);
    await recordQueueEvent(booking.id, 'assign', entry.id, 'Asignación manual desde la ficha');
    notification.success(`Turno asignado a ${entry.customer_name}`);
    closeDetail();
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'No pudimos asignar el turno');
  }
}

async function onApproveOffer(entry: WaitlistEntry) {
  if (!entry.offer_token) return;
  try {
    const result = await bookingStore.acceptWaitlistOffer(entry.offer_token);
    if (result.error) throw new Error(result.error);

    const originalBookingId =
      Object.entries(waitlistBySlot.value).find(([, entries]) =>
        entries?.some((e) => e.id === entry.id),
      )?.[0] ?? null;
    if (originalBookingId) {
      await recordQueueEvent(originalBookingId, 'assign', entry.id, 'Aprobación del empleado');
    }

    notification.success(`Turno confirmado para ${entry.customer_name || 'el cliente'}`);
    closeDetail();
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'No pudimos aprobar la cita');
  }
}

async function onCancelOffer(entry: WaitlistEntry) {
  try {
    await bookingStore.cancelWaitlistOffer(entry.id);
    notification.success('Oferta cancelada; el turno quedó disponible');
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'No pudimos cancelar la oferta');
  }
}

async function onRotateOffer(entry: WaitlistEntry) {
  if (!entry.offer_token) return;
  try {
    const result = await bookingStore.declineWaitlistOffer(entry.offer_token);
    if (result.error) throw new Error(result.error);
    notification.success(
      result.rotated
        ? `Oferta pasada a ${result.next_customer_name || 'la siguiente persona'}`
        : 'No hay más personas en la cola; el turno quedó disponible',
    );
    await refreshAfterSlotChange();
  } catch (e) {
    notification.error((e as Error).message || 'No pudimos rotar la oferta');
  }
}

async function onReopenSelected() {
  if (selectedBooking.value) await onUnmarkBooking(selectedBooking.value);
}

async function onMarkAllAttended(bookings: Booking[]) {
  try {
    for (const b of bookings) {
      await bookingStore.updateStatus(b.id, 'completed');
    }
    notification.success(`${bookings.length} citas marcadas como asistidas`);
    await refreshBookings();
    await loadMonthData();
  } catch (e) {
    notification.error((e as Error).message || 'Error al actualizar estados');
  }
}

async function onRemoveExtra(extra: DailyExtra) {
  try {
    await dailyExtrasRepository.remove(extra.id);
    notification.success('Extra eliminado');
  } catch (e) {
    notification.error((e as Error).message || 'Error al eliminar extra');
  }
}

// ─── Panel del día: cierre rápido, extras, cierre/reapertura ───
async function onPanelCloseBooking(booking: Booking) {
  await onMarkAttended(booking);
  await loadMonthData();
}

async function onPanelNoShowBooking(booking: Booking) {
  // Deslizar o pulsar “No asistió” cierra el turno del día, sin abrir cola.
  await onMarkNoShow(booking);
}

async function onPanelRemoveExtra(extra: DailyExtra) {
  await onRemoveExtra(extra);
  await loadDayExtras();
}

async function onPanelCloseDay() {
  if (!filters.employee_id || !filters.date) return;
  try {
    const dayBookings = monthBookings.value.filter(
      (b) => b.employee_id === filters.employee_id && b.date === filters.date,
    );
    const totals = computeClosureTotals(dayBookings, dayExtras.value);
    await dailyClosureRepository.close(tenantId.value, {
      employee_id: filters.employee_id,
      date: filters.date,
      closed_by: authStore.user?.id ?? null,
      total_bookings: totals.total,
      attended: totals.attended,
      no_shows: totals.noShows,
      extras: totals.extras,
      total_attended: totals.totalAttended,
    });
    notification.success('Día cerrado');
    await loadMonthClosedDates();
  } catch (e) {
    notification.error((e as Error).message || 'Error al cerrar el día');
  }
}

async function onPanelReopen() {
  if (!filters.employee_id || !filters.date) return;
  try {
    await dailyClosureRepository.reopen(filters.employee_id, filters.date);
    notification.success('Cierre reabierto');
    await loadMonthClosedDates();
  } catch (e) {
    notification.error((e as Error).message || 'Error al reabrir el cierre');
  }
}

watch(
  () => [filters.employee_id, filters.date],
  () => {
    void loadDayExtras();
  },
  { immediate: true },
);
</script>

<style scoped>
/* ═══ Estructura inmersiva ═══ */
.agenda {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: rgb(var(--v-theme-background));
}

.agenda__offline {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 16px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgb(var(--v-theme-on-surface), 0.85);
  background: rgb(var(--v-theme-on-surface), 0.07);
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.12);
}

.agenda__body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
}

.agenda__panel {
  flex: 0 0 380px;
  width: 380px;
  min-height: 0;
  border-left: 1px solid rgb(var(--v-theme-on-surface), 0.12);
}

.agenda__main {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: rgb(var(--v-theme-background));
}

/* ═══ Controles contextuales (sin barra global) ═══ */
.agenda__context {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px 16px 0 8px;
}

.agenda__employee-picker {
  flex: 0 1 260px;
  min-width: 220px;
  max-width: 280px;
}

/* Switch Equipo/Individual: misma pieza que el switch TRABAJO/ADMIN, sin card */
.agenda__mode-switch {
  display: inline-flex;
  flex: 0 0 auto;
}

/* ═══ Contenido ═══ */
.agenda__content {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  padding: 10px 16px 20px 8px;
  overflow: hidden;
}

.agenda__board {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
}

.agenda__board :deep(.mab) {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
}

.agenda__scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.agenda__card {
  max-width: 1100px;
  margin: 0 auto;
  padding: 20px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.agenda__card--waitlist {
  max-width: none;
  padding: 18px 24px 20px;
}

/* ═══ Responsive ═══ */
@media (max-width: 1279px) {
  .agenda__panel {
    flex-basis: 340px;
    width: 340px;
  }

  .agenda__context {
    padding: 10px 14px 0 8px;
  }

  .agenda__content {
    padding: 8px 14px 16px 8px;
  }
}

@media (max-width: 959px) {
  .agenda__panel {
    display: none;
  }

  .agenda__content {
    padding-bottom: var(--sb-dock-clearance, calc(84px + env(safe-area-inset-bottom, 0px)));
  }
}

@media (max-width: 899px) {
  .agenda__context {
    gap: 6px;
    flex-wrap: nowrap;
    padding: 8px 10px 0;
  }

  .agenda__mode-switch {
    order: 1;
  }

  .agenda__mode-switch :deep(.binary-switch) {
    gap: 6px;
    padding: 0 4px;
  }

  .agenda__mode-switch :deep(.binary-switch__label) {
    max-width: 72px;
    font-size: 9px;
  }

  .agenda__employee-picker {
    order: 2;
    flex: 1 1 auto;
    min-width: 0;
    max-width: none;
  }

  .agenda__content {
    padding: 8px 10px var(--sb-dock-clearance, calc(84px + env(safe-area-inset-bottom, 0px)));
    overflow-y: auto;
  }

  .agenda__board {
    min-height: 480px;
  }

  .agenda__card {
    padding: 14px;
  }
}

@media (max-width: 599px) {
  .agenda__board {
    min-height: 430px;
  }
}
</style>
