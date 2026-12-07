<template>
  <div class="booking-page">
    <v-container max-width="1180" class="booking-page__container">
      <div v-if="loading" class="booking-state">
        <v-progress-circular indeterminate color="primary" size="34" />
        <p>Cargando disponibilidad…</p>
      </div>

      <div v-else-if="failedInit || portalNotFound" class="booking-state">
        <v-icon size="44" color="medium-emphasis">mdi-store-off-outline</v-icon>
        <h1>No encontramos este negocio</h1>
        <p>Revisa el enlace o contacta directamente con el negocio.</p>
      </div>

      <template v-else-if="confirmed">
        <section class="confirmation">
          <div class="confirmation__hero">
            <span class="confirmation__icon" :class="`is-${confirmationTone}`">
              <v-icon size="30">{{ confirmationIcon }}</v-icon>
            </span>
            <h1 class="confirmation__title portal-display">{{ confirmationTitle }}</h1>
            <p class="confirmation__body">{{ confirmationBody }}</p>
          </div>

          <div class="confirmation__grid">
            <v-card class="confirmation__card" variant="outlined">
              <h2 class="confirmation__card-title">Tu cita</h2>
              <div class="confirmation__rows">
                <div class="confirmation__row">
                  <span>Servicio</span>
                  <strong>{{ selectedService?.name }}</strong>
                </div>
                <div class="confirmation__row">
                  <span>Especialista</span>
                  <strong>{{ assignedEmployeeName }}</strong>
                </div>
                <div class="confirmation__row">
                  <span>Fecha</span>
                  <strong>{{ dateLabel }}</strong>
                </div>
                <div class="confirmation__row">
                  <span>{{ waitlistJoined ? 'Horarios pedidos' : 'Hora' }}</span>
                  <strong>{{ waitlistJoined ? waitlistLabel : timeLabel }}</strong>
                </div>
                <div class="confirmation__row">
                  <span>Duración</span>
                  <strong>{{ selectedService?.duration_minutes }} min</strong>
                </div>
                <div class="confirmation__row">
                  <span>Total</span>
                  <strong>{{ totalLabel }}</strong>
                </div>
              </div>

              <div v-if="tenant?.address" class="confirmation__contact">
                <v-icon size="16">mdi-map-marker-outline</v-icon>
                <a :href="tenantMapsUrl" target="_blank" rel="noopener">{{ tenant.address }}</a>
              </div>
              <div v-if="tenant?.phone" class="confirmation__contact">
                <v-icon size="16">mdi-phone-outline</v-icon>
                <a :href="`tel:${tenant.phone}`">{{ tenant.phone }}</a>
              </div>
            </v-card>

            <div class="confirmation__side">
              <v-btn
                v-if="!waitlistJoined && isConfirmedBooking"
                color="primary"
                size="large"
                rounded="lg"
                block
                :loading="calendarBusy"
                :disabled="calendarBusy"
                @click="openCalendar"
              >
                <v-icon start>mdi-calendar-check</v-icon>
                Añadir a mi calendario
              </v-btn>
              <v-btn
                v-if="!waitlistJoined && isConfirmedBooking && googleCalendarUrl"
                color="primary"
                variant="tonal"
                size="large"
                rounded="lg"
                block
                :href="googleCalendarUrl"
                target="_blank"
                rel="noopener"
              >
                <v-icon start>mdi-google</v-icon>
                Google Calendar
              </v-btn>
              <v-btn
                v-if="waSummaryUrl"
                color="green"
                variant="tonal"
                size="large"
                rounded="lg"
                block
                :href="waSummaryUrl"
                target="_blank"
                rel="noopener"
              >
                <v-icon start>mdi-whatsapp</v-icon>
                Avisar al especialista
              </v-btn>
              <v-btn
                variant="text"
                size="large"
                rounded="lg"
                block
                @click="resetForm"
              >
                <v-icon start>mdi-calendar-plus</v-icon>
                Reservar otra cita
              </v-btn>
            </div>
          </div>

          <div v-if="createdQrToken && isConfirmedBooking" class="confirmation__qr">
            <BookingQrCard
              :token="createdQrToken"
              :customer-name="customerName"
              :service-name="selectedService?.name"
              :date-label="dateLabel"
              :time-label="timeLabel"
            />
          </div>
          <p
            v-else-if="createdQrToken && createdBookingStatus === 'pending_approval'"
            class="confirmation__qr-note"
          >
            <v-icon size="17">mdi-qrcode</v-icon>
            Cuando el negocio confirme tu cita, aquí aparecerá tu código QR de llegada.
          </p>

          <v-card
            v-if="myBookingsUrl && !waitlistJoined"
            variant="tonal"
            color="primary"
            class="confirmation__bookings"
          >
            <div class="confirmation__bookings-head">
              <v-icon size="20">mdi-history</v-icon>
              <strong>Sigue tus reservas</strong>
            </div>
            <p>
              Guarda este enlace para consultar el estado de tus citas cuando quieras.
            </p>
            <div class="confirmation__bookings-actions">
              <v-btn color="primary" variant="flat" :to="myBookingsUrl">
                Ver mis reservas
              </v-btn>
              <v-btn variant="tonal" color="primary" @click="copyMyBookingsLink">
                Copiar enlace
              </v-btn>
              <v-btn
                v-if="sendMyBookingsLinkUrl"
                color="green"
                variant="text"
                :href="sendMyBookingsLinkUrl"
                target="_blank"
                rel="noopener"
              >
                <v-icon start>mdi-whatsapp</v-icon>
                Enviar por WhatsApp
              </v-btn>
            </div>
          </v-card>
        </section>
      </template>

      <template v-else>
        <header class="booking-head">
          <router-link :to="`/${slug}`" class="booking-head__brand">
            <v-avatar v-if="tenant?.logo_url" :image="tenant.logo_url" size="34" />
            <v-avatar v-else color="primary" size="34">
              <span class="text-white text-body-2 font-weight-bold">
                {{ (tenant?.name || 'N')[0] }}
              </span>
            </v-avatar>
            <span>{{ tenant?.name }}</span>
          </router-link>
          <h1 class="booking-head__title portal-display">Reserva tu cita</h1>
          <p class="booking-head__sub">
            {{ portalTagline || 'Elige servicio, día y hora en pocos pasos.' }}
          </p>
        </header>

        <v-alert
          v-if="bookingError"
          type="error"
          variant="tonal"
          class="booking-error"
          closable
          @click:close="bookingError = null"
        >
          {{ bookingError }}
        </v-alert>

        <div class="booking-shell">
          <main class="booking-main">
            <nav class="booking-progress" aria-label="Progreso de la reserva">
              <ol class="booking-progress__list">
                <li
                  v-for="item in stepItems"
                  :key="item.number"
                  class="booking-progress__item"
                  :class="{
                    'is-active': step === item.number,
                    'is-done': step > item.number,
                  }"
                >
                  <span class="booking-progress__dot">
                    <v-icon v-if="step > item.number" size="13">mdi-check</v-icon>
                    <span v-else>{{ item.number }}</span>
                  </span>
                  <span class="booking-progress__label">{{ item.label }}</span>
                </li>
              </ol>
              <div class="booking-progress__bar" aria-hidden="true">
                <span :style="{ width: `${progress}%` }" />
              </div>
            </nav>

            <div class="booking-step-head">
              <h2 class="booking-step-title portal-display">{{ currentTitle }}</h2>
              <span v-if="step === 2 && selectedService" class="booking-step-sub">
                {{ selectedService.name }} · {{ selectedService.duration_minutes }} min
              </span>
            </div>

            <v-progress-linear
              v-if="serviceLoading"
              indeterminate
              color="primary"
              class="mb-4"
            />

            <BookingServiceStep
              v-if="step === 1"
              :groups="groups"
              :selected-id="selectedService?.id"
              :loading="loading"
              @select="handleServiceSelect"
            />

            <BookingScheduleStep
              v-else-if="step === 2 && selectedService"
              :service="selectedService"
              :employees="employeesForService"
              :scope="scope"
              :dates="dates"
              :days="dayData"
              :selected-date="selectedDate"
              :selected-time="selectedTime"
              :waitlist-mode="waitlistMode"
              :waitlist-times="waitlistTimes"
              :occupied="selectedDayOccupied"
              :occupied-loading="occupiedLoading"
              :auto-advanced="autoAdvanced"
              @update:scope="onScopeChange"
              @update:selected-date="onSelectDate"
              @select-time="onSelectTime"
              @update:waitlist-times="onWaitlistTimesChange"
              @open-waitlist="openWaitlist"
              @close-waitlist="closeWaitlist"
              @select-next="selectNextDay"
              @change-service="goToStep(1)"
              @retry="loadDay(selectedDate)"
            />

            <BookingDetailsStep
              v-else-if="selectedService"
              v-model:name="customerName"
              v-model:email="customerEmail"
              v-model:phone="customerPhone"
              v-model:notes="customerNotes"
              v-model:consent="whatsappConsent"
              :service="selectedService"
              :employee-name="assignedEmployeeName"
              :date-label="dateLabel"
              :time-label="timeLabel"
              :waitlist-mode="waitlistMode"
              :waitlist-times="waitlistTimes"
              :business-name="tenant?.name"
              :business-address="tenant?.address"
              :business-phone="tenant?.phone"
              :valid="detailsValid"
            />

            <div class="booking-actions">
              <v-btn
                v-if="step > 1"
                variant="text"
                size="large"
                rounded="lg"
                @click="goBack"
              >
                <v-icon start>mdi-arrow-left</v-icon>
                Atrás
              </v-btn>
              <v-spacer />
              <v-btn
                v-if="step === 1"
                color="primary"
                variant="flat"
                size="large"
                rounded="lg"
                :disabled="!selectedService"
                @click="goToStep(2)"
              >
                Continuar
                <v-icon end>mdi-arrow-right</v-icon>
              </v-btn>
              <v-btn
                v-else-if="step === 2"
                color="primary"
                variant="flat"
                size="large"
                rounded="lg"
                :disabled="!canLeaveSchedule"
                @click="goToStep(3)"
              >
                Continuar
                <v-icon end>mdi-arrow-right</v-icon>
              </v-btn>
              <v-btn
                v-else
                color="primary"
                variant="flat"
                size="large"
                rounded="lg"
                :loading="submitting"
                :disabled="!canSubmit"
                @click="onConfirm"
              >
                <v-icon start>{{ waitlistMode ? 'mdi-clock-outline' : 'mdi-check' }}</v-icon>
                {{ submitLabel }}
              </v-btn>
            </div>
          </main>

          <div class="booking-side">
            <BookingReceipt
              :tenant="tenant"
              :service="selectedService"
              :employee-name="assignedEmployeeName"
              :date-label="dateLabel"
              :time-label="timeLabel"
              :waitlist-times="waitlistTimes"
              :requires-approval="requiresApproval"
              :total-label="totalLabel"
              @edit="goToStep"
            />
          </div>
        </div>
      </template>
    </v-container>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePublicPortalData } from '../composables/usePublicPortalData';
import { useBookingAvailability } from '../composables/useBookingAvailability';
import type {
  BookableSlot,
  DayAvailability,
  OccupiedSlot,
} from '../composables/useBookingAvailability';
import { useBookingStore } from '../stores/booking.store';
import { useEmployeeStore } from '../stores/employee.store';
import { useUiStore } from '@/shared/stores/ui.store';
import { resolvePortalConfig } from '@/shared/types/portal.types';
import BookingServiceStep from '../components/booking/BookingServiceStep.vue';
import BookingScheduleStep from '../components/booking/BookingScheduleStep.vue';
import BookingDetailsStep from '../components/booking/BookingDetailsStep.vue';
import BookingReceipt from '../components/booking/BookingReceipt.vue';
import BookingQrCard from '../components/BookingQrCard.vue';
import type { Service } from '../types/service.types';
import type { Employee } from '../types/employee.types';
import {
  addDaysIso,
  formatLongDate,
  formatMoney,
  formatTime,
  timeToMinutes,
  toLocalIso,
} from '../utils/booking-date';
import {
  buildBookingIcs,
  buildGoogleCalendarUrl,
  downloadIcs,
  getIcsBlob,
  shareIcs,
} from '../utils/ics';

const route = useRoute();
const router = useRouter();
const uiStore = useUiStore();
const bookingStore = useBookingStore();
const employeeStore = useEmployeeStore();
const availability = useBookingAvailability();
const {
  data: portalData,
  loading: portalLoading,
  notFound: portalNotFound,
  fetch: fetchPortal,
} = usePublicPortalData();

const step = ref<1 | 2 | 3>(1);
const serviceLoading = ref(false);
const selectedService = ref<Service | null>(null);
const employeesForService = ref<Employee[]>([]);
const scope = ref<string | null>(null);
const selectedDate = ref(toLocalIso());
const selectedTime = ref('');
const waitlistMode = ref(false);
const waitlistTimes = ref<string[]>([]);
const dayData = reactive<Record<string, DayAvailability>>({});
const occupiedByDate = reactive<Record<string, OccupiedSlot[]>>({});
const occupiedLoading = ref(false);
const dateTouched = ref(false);
const autoAdvanced = ref(false);
const failedInit = ref(false);
const initialized = ref(false);

let dayToken = 0;
let occupiedToken = 0;

const bookingError = ref<string | null>(null);
const submitting = ref(false);
const confirmed = ref(false);
const waitlistJoined = ref(false);
const createdBookingId = ref<string | null>(null);
const createdQrToken = ref<string | null>(null);
const createdBookingStatus = ref<string | null>(null);
const customerAccessToken = ref<string | null>(null);
const calendarBusy = ref(false);

const customerName = ref('');
const customerEmail = ref('');
const customerPhone = ref('');
const customerNotes = ref('');
const whatsappConsent = ref(false);

const tenant = computed(() => portalData.value?.tenant ?? null);
const groups = computed(() => portalData.value?.groups ?? []);
const loading = computed(() => portalLoading.value || !initialized.value);
const slug = computed(() => route.params.slug as string);

const portalConfig = computed(() =>
  resolvePortalConfig(tenant.value?.config?.portal),
);
const portalTagline = computed(() => (portalConfig.value.hero.tagline ?? '').trim());

const dates = computed(() =>
  Array.from({ length: 14 }, (_, index) => addDaysIso(toLocalIso(), index)),
);

const stepItems = [
  { number: 1 as const, label: 'Servicio' },
  { number: 2 as const, label: 'Día y hora' },
  { number: 3 as const, label: 'Tus datos' },
];

const progress = computed(() => ((step.value - 1) / (stepItems.length - 1)) * 100);

const currentTitle = computed(() => {
  if (step.value === 1) return 'Elige tu servicio';
  if (step.value === 2) return 'Elige día y hora';
  return 'Confirma tus datos';
});

const selectedDaySlots = computed<BookableSlot[]>(
  () => dayData[selectedDate.value]?.slots ?? [],
);

const selectedDayOccupied = computed<OccupiedSlot[]>(
  () => occupiedByDate[selectedDate.value] ?? [],
);

function windowFits(time: string, slot: BookableSlot): boolean {
  const start = timeToMinutes(slot.start_time);
  const end = timeToMinutes(slot.end_time);
  const value = timeToMinutes(time);
  const duration = selectedService.value?.duration_minutes ?? 0;
  return value >= start && value + duration <= end;
}

const selectedSlot = computed<BookableSlot | null>(() => {
  if (!selectedTime.value) return null;
  return (
    selectedDaySlots.value.find((slot) =>
      slot.slot_type === 'window'
        ? windowFits(selectedTime.value, slot)
        : formatTime(slot.start_time) === formatTime(selectedTime.value),
    ) ?? null
  );
});

const resolvedEmployee = computed<Employee | null>(() => {
  if (scope.value) {
    return employeesForService.value.find((employee) => employee.id === scope.value) ?? null;
  }
  if (waitlistMode.value) {
    const first = waitlistTimes.value[0];
    const occupiedSlot = selectedDayOccupied.value.find((slot) => slot.start_time === first);
    return (
      employeesForService.value.find((employee) => employee.id === occupiedSlot?.employee_id)
      ?? employeesForService.value[0]
      ?? null
    );
  }
  const employeeId = selectedSlot.value?.employee_id;
  return (
    employeesForService.value.find((employee) => employee.id === employeeId) ?? null
  );
});

const assignedEmployeeName = computed(() => {
  if (waitlistMode.value && !scope.value) return 'Cualquiera disponible';
  if (resolvedEmployee.value) {
    return `${resolvedEmployee.value.first_name} ${resolvedEmployee.value.last_name ?? ''}`.trim();
  }
  return 'Cualquiera';
});

const dateLabel = computed(() =>
  selectedService.value ? formatLongDate(selectedDate.value) : '',
);

const timeLabel = computed(() =>
  selectedTime.value && !waitlistMode.value ? formatTime(selectedTime.value) : '',
);

const waitlistLabel = computed(() =>
  waitlistTimes.value.map((time) => formatTime(time)).join(', '),
);

const requiresApproval = computed(() => !!selectedService.value?.requires_approval);

const totalLabel = computed(() =>
  selectedService.value
    ? formatMoney(selectedService.value.price, selectedService.value.currency)
    : '',
);

const canLeaveSchedule = computed(() => {
  if (!employeesForService.value.length) return false;
  if (waitlistMode.value) return waitlistTimes.value.length > 0;
  return !!selectedTime.value;
});

const detailsValid = computed(
  () =>
    customerName.value.trim().length > 1
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.value)
    && /^\+?[\d\s\-()]{7,15}$/.test(customerPhone.value),
);

const canSubmit = computed(() => detailsValid.value && !submitting.value);

const submitLabel = computed(() => {
  if (waitlistMode.value) return 'Unirme a la lista de espera';
  return requiresApproval.value ? 'Solicitar cita' : 'Confirmar cita';
});

function resetDays(date = toLocalIso()): void {
  dayToken += 1;
  occupiedToken += 1;
  Object.keys(dayData).forEach((key) => delete dayData[key]);
  Object.keys(occupiedByDate).forEach((key) => delete occupiedByDate[key]);
  selectedDate.value = date;
  selectedTime.value = '';
  waitlistMode.value = false;
  waitlistTimes.value = [];
  dateTouched.value = false;
  autoAdvanced.value = false;
  occupiedLoading.value = false;
}

async function chooseService(
  service: Service,
  options: { employeeId?: string; initialDate?: string; defer?: boolean } = {},
): Promise<void> {
  selectedService.value = service;
  scope.value = null;
  employeesForService.value = [];
  resetDays(options.initialDate ?? toLocalIso());
  bookingError.value = null;

  try {
    employeesForService.value = await employeeStore.getEmployeesByService(service.id);
  } catch {
    employeesForService.value = [];
    bookingError.value = 'No pudimos cargar los especialistas de este servicio. Intenta de nuevo.';
  }

  const requested = options.employeeId
    ? employeesForService.value.find((employee) => employee.id === options.employeeId)
    : null;
  scope.value =
    requested?.id
    ?? (employeesForService.value.length === 1 ? employeesForService.value[0].id : null);

  step.value = 2;

  if (!options.defer) {
    primeDays();
    void findInitialDate();
  }
}

async function handleServiceSelect(service: Service): Promise<void> {
  if (serviceLoading.value) return;
  if (
    selectedService.value?.id === service.id
    && employeesForService.value.length
    && step.value === 1
  ) {
    goToStep(2);
    return;
  }
  serviceLoading.value = true;
  try {
    await chooseService(service);
  } finally {
    serviceLoading.value = false;
  }
}

async function loadDay(date: string): Promise<BookableSlot[]> {
  const service = selectedService.value;
  const currentTenant = tenant.value;
  if (!service || !currentTenant) return [];

  const token = dayToken;
  dayData[date] = { slots: dayData[date]?.slots ?? [], loading: true, error: null };

  try {
    const slots = await availability.getDay(
      currentTenant.id,
      service,
      employeesForService.value,
      scope.value,
      date,
    );
    if (token !== dayToken) return [];
    dayData[date] = { slots, loading: false, error: null };
    if (date === selectedDate.value && slots.length === 0) {
      void loadOccupied(date);
    }
    return slots;
  } catch (error) {
    if (token !== dayToken) return [];
    dayData[date] = {
      slots: [],
      loading: false,
      error: error instanceof Error ? error.message : 'No pudimos cargar los horarios de este día.',
    };
    return [];
  }
}

function primeDays(): void {
  const token = dayToken;
  const queue = [...dates.value];

  const worker = async (): Promise<void> => {
    while (queue.length) {
      if (token !== dayToken) return;
      const date = queue.shift();
      if (!date) return;
      await loadDay(date);
    }
  };

  void Promise.all([worker(), worker()]);
}

async function findInitialDate(): Promise<void> {
  const token = dayToken;
  const first = selectedDate.value;
  const firstSlots = await loadDay(first);
  if (token !== dayToken || dateTouched.value) return;
  if (firstSlots.length) return;

  for (const date of dates.value) {
    if (date === first) continue;
    const slots = await loadDay(date);
    if (token !== dayToken || dateTouched.value) return;
    if (slots.length) {
      selectedDate.value = date;
      autoAdvanced.value = true;
      return;
    }
  }
}

async function loadOccupied(date: string): Promise<void> {
  const service = selectedService.value;
  const currentTenant = tenant.value;
  if (!service || !currentTenant) return;

  const token = ++occupiedToken;
  occupiedLoading.value = true;
  try {
    const list = await availability.getOccupied(
      currentTenant.id,
      service,
      employeesForService.value,
      scope.value,
      date,
    );
    if (token !== occupiedToken) return;
    occupiedByDate[date] = list;
  } catch {
    if (token !== occupiedToken) return;
    occupiedByDate[date] = [];
  } finally {
    if (token === occupiedToken) occupiedLoading.value = false;
  }
}

function onSelectDate(date: string): void {
  if (date === selectedDate.value) return;
  dateTouched.value = true;
  autoAdvanced.value = false;
  selectedDate.value = date;
  selectedTime.value = '';
  waitlistMode.value = false;
  waitlistTimes.value = [];
  occupiedLoading.value = false;
  const day = dayData[date];
  if (!day) {
    void loadDay(date);
    return;
  }
  if (!day.loading && day.slots.length === 0) {
    void loadOccupied(date);
  }
}

function onSelectTime(time: string): void {
  selectedTime.value = time;
  waitlistMode.value = false;
  waitlistTimes.value = [];
}

function onWaitlistTimesChange(value: string[]): void {
  waitlistTimes.value = value;
}

function onScopeChange(value: string | null): void {
  if (scope.value === value) return;
  scope.value = value;
  const currentDate = selectedDate.value;
  resetDays(currentDate);
  primeDays();
  void findInitialDate();
}

function openWaitlist(): void {
  waitlistMode.value = true;
  selectedTime.value = '';
  waitlistTimes.value = [];
  void loadOccupied(selectedDate.value);
}

function closeWaitlist(): void {
  waitlistMode.value = false;
  waitlistTimes.value = [];
}

async function selectNextDay(): Promise<void> {
  const token = dayToken;
  const start = Math.max(dates.value.indexOf(selectedDate.value) + 1, 0);
  for (const date of dates.value.slice(start)) {
    const slots = await loadDay(date);
    if (token !== dayToken) return;
    if (slots.length) {
      dateTouched.value = true;
      selectedDate.value = date;
      autoAdvanced.value = true;
      return;
    }
  }
  uiStore.showNotification(
    'No encontramos horarios en los próximos 14 días. Escríbenos por WhatsApp o prueba otra fecha.',
    'info',
  );
}

function goBack(): void {
  step.value = step.value === 3 ? 2 : 1;
  scrollTop();
}

function goToStep(target: 1 | 2 | 3): void {
  if (target === 2 && !selectedService.value) return;
  if (target === 3 && !canLeaveSchedule.value) return;
  step.value = target;
  scrollTop();
}

function scrollTop(): void {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function refreshAfterConflict(): Promise<void> {
  const date = selectedDate.value;
  availability.clear();
  dayToken += 1;
  occupiedToken += 1;
  delete dayData[date];
  await loadDay(date);
  const stillAvailable = selectedTime.value
    ? (dayData[date]?.slots ?? []).some((slot) =>
        slot.slot_type === 'window'
          ? windowFits(selectedTime.value, slot)
          : formatTime(slot.start_time) === formatTime(selectedTime.value),
      )
    : false;
  if (selectedTime.value && !stillAvailable) {
    selectedTime.value = '';
    waitlistMode.value = false;
    waitlistTimes.value = [];
  }
  primeDays();
}

async function onConfirm(): Promise<void> {
  const service = selectedService.value;
  if (!service || !detailsValid.value) return;

  bookingError.value = null;
  submitting.value = true;
  try {
    const employee = resolvedEmployee.value;
    if (!employee) {
      bookingError.value =
        'No pudimos asignar un especialista a ese horario. Elige otro horario.';
      return;
    }

    if (waitlistMode.value) {
      await bookingStore.joinWaitlist({
        service_id: service.id,
        employee_id: employee.id,
        preferred_date: selectedDate.value,
        preferred_times: waitlistTimes.value,
        preferred_time_start: waitlistTimes.value[0],
        customer_name: customerName.value.trim(),
        customer_email: customerEmail.value.trim(),
        customer_phone: customerPhone.value.trim(),
        preference: 'exact',
      });
      waitlistJoined.value = true;
      confirmed.value = true;
      scrollTop();
      return;
    }

    if (!selectedTime.value) {
      bookingError.value = 'Elige una hora para continuar.';
      return;
    }

    const created = await bookingStore.createBooking({
      service_id: service.id,
      employee_id: employee.id,
      date: selectedDate.value,
      start_time: selectedTime.value,
      customer_name: customerName.value.trim(),
      customer_email: customerEmail.value.trim(),
      customer_phone: customerPhone.value.trim(),
      notes: customerNotes.value.trim() || undefined,
      source: 'online',
      whatsapp_consent: whatsappConsent.value,
    });

    createdBookingId.value = created?.booking?.id ?? null;
    createdQrToken.value = created?.booking?.qr_token ?? null;
    createdBookingStatus.value = created?.booking?.status ?? null;
    if (created?.accessToken) {
      customerAccessToken.value = created.accessToken;
      localStorage.setItem(`customerAccessToken:${slug.value}`, created.accessToken);
    }
    confirmed.value = true;
    scrollTop();
  } catch (error) {
    bookingError.value =
      error instanceof Error
        ? error.message
        : 'No pudimos procesar tu solicitud. Intenta de nuevo.';
    await refreshAfterConflict();
    scrollTop();
  } finally {
    submitting.value = false;
  }
}

function resetForm(): void {
  confirmed.value = false;
  waitlistJoined.value = false;
  createdBookingId.value = null;
  createdQrToken.value = null;
  createdBookingStatus.value = null;
  bookingError.value = null;
  submitting.value = false;
  selectedService.value = null;
  employeesForService.value = [];
  scope.value = null;
  customerName.value = '';
  customerEmail.value = '';
  customerPhone.value = '';
  customerNotes.value = '';
  whatsappConsent.value = false;
  availability.clear();
  resetDays();
  step.value = 1;
  void router.replace({ query: {} });
  scrollTop();
}

function syncQuery(): void {
  const query = { ...route.query };
  if (selectedService.value) {
    query.service_id = selectedService.value.id;
    query.fecha = selectedDate.value;
  } else {
    delete query.service_id;
    delete query.fecha;
  }
  if (scope.value) query.employee_id = scope.value;
  else delete query.employee_id;
  void router.replace({ query });
}

onMounted(async () => {
  try {
    availability.clear();
    const snapshot = await fetchPortal(slug.value);
    if (!snapshot) {
      failedInit.value = true;
      return;
    }

    customerAccessToken.value = localStorage.getItem(`customerAccessToken:${slug.value}`) ?? null;

    const queryService = typeof route.query.service_id === 'string' ? route.query.service_id : '';
    const queryEmployee = typeof route.query.employee_id === 'string' ? route.query.employee_id : '';
    const queryDate = typeof route.query.fecha === 'string' ? route.query.fecha : '';
    const initialDate = dates.value.includes(queryDate) ? queryDate : toLocalIso();

    let service = snapshot.services.find((item) => item.id === queryService) ?? null;
    if (!service && snapshot.services.length === 1) service = snapshot.services[0];
    if (!service) {
      step.value = 1;
      return;
    }

    await chooseService(service, {
      employeeId: queryEmployee,
      initialDate,
      defer: true,
    });
    if (queryDate) dateTouched.value = true;
    await loadDay(selectedDate.value);
    primeDays();
    void findInitialDate();
  } catch {
    failedInit.value = true;
  } finally {
    initialized.value = true;
  }
});

watch([selectedService, scope, selectedDate], syncQuery);

const isIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isConfirmedBooking = computed(
  () =>
    createdBookingStatus.value === 'confirmed'
    || createdBookingStatus.value === 'in_progress',
);

const confirmationTone = computed(() => {
  if (waitlistJoined.value) return 'waitlist';
  return isConfirmedBooking.value ? 'success' : 'pending';
});

const confirmationIcon = computed(() => {
  if (waitlistJoined.value) return 'mdi-clock-outline';
  return isConfirmedBooking.value ? 'mdi-check' : 'mdi-send-outline';
});

const confirmationTitle = computed(() => {
  if (waitlistJoined.value) return 'Estás en la lista de espera';
  if (isConfirmedBooking.value) return 'Tu cita está confirmada';
  return 'Solicitud enviada';
});

const confirmationBody = computed(() => {
  if (waitlistJoined.value) {
    return `Te avisaremos a ${customerEmail.value} si alguno de los horarios que elegiste se libera.`;
  }
  if (isConfirmedBooking.value) {
    return 'Te esperamos. Guarda los detalles y añade la cita a tu calendario.';
  }
  return 'El negocio revisará tu solicitud y te avisará en cuanto la confirme.';
});

const myBookingsUrl = computed(() => {
  if (!customerAccessToken.value) return '';
  return `/${slug.value}/reservas/${customerAccessToken.value}`;
});

const sendMyBookingsLinkUrl = computed(() => {
  if (!customerAccessToken.value) return '';
  let digits = (customerPhone.value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 8) digits = `53${digits}`;
  const link = `${window.location.origin}/${slug.value}/reservas/${customerAccessToken.value}`;
  const text = ['Guarda este enlace para consultar el estado de tus reservas:', link].join('\n');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
});

const tenantMapsUrl = computed(() =>
  tenant.value?.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tenant.value.address)}`
    : '',
);

const waSummaryUrl = computed(() => {
  if (waitlistJoined.value || !resolvedEmployee.value) return '';
  const digits = (resolvedEmployee.value.phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const workerName =
    `${resolvedEmployee.value.first_name} ${resolvedEmployee.value.last_name ?? ''}`.trim();
  const text = [
    `Hola ${workerName}, acabo de reservar una cita`,
    selectedService.value?.name ? ` de ${selectedService.value.name}` : '',
    selectedDate.value ? ` el ${formatLongDate(selectedDate.value)}` : '',
    selectedTime.value ? ` a las ${formatTime(selectedTime.value)}` : '',
    customerName.value ? `. Soy ${customerName.value}` : '.',
  ].join('');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
});

const bookingEvent = computed(() => {
  const service = selectedService.value;
  const employee = resolvedEmployee.value;
  if (!service || !employee || !selectedDate.value || !selectedTime.value) return null;

  const workerName = `${employee.first_name} ${employee.last_name ?? ''}`.trim();
  const time = formatTime(selectedTime.value);
  const start = new Date(`${selectedDate.value}T${time}:00Z`);
  const end = new Date(start.getTime() + service.duration_minutes * 60000);
  const summary = workerName ? `${service.name} — ${workerName}` : service.name;
  const description = [
    `Cita: ${service.name}`,
    workerName ? `Especialista: ${workerName}` : '',
    customerName.value ? `Cliente: ${customerName.value}` : '',
    customerNotes.value ? `Notas: ${customerNotes.value}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    summary,
    description,
    location: tenant.value?.address || tenant.value?.name || undefined,
    organizerName: tenant.value?.name,
    organizerEmail: tenant.value?.email,
    start,
    end,
    timezone: tenant.value?.timezone || 'America/Mexico_City',
  };
});

const googleCalendarUrl = computed(() => {
  const event = bookingEvent.value;
  return event ? buildGoogleCalendarUrl(event) : '';
});

function copyMyBookingsLink(): void {
  if (!myBookingsUrl.value) return;
  const url = window.location.origin + myBookingsUrl.value;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(url)
      .then(() =>
        uiStore.showNotification('Enlace copiado. Guárdalo para consultar tus reservas.', 'success'),
      )
      .catch(() => uiStore.showNotification('No se pudo copiar el enlace.', 'error'));
  } else {
    uiStore.showNotification('No se pudo copiar el enlace.', 'error');
  }
}

async function openCalendar(): Promise<void> {
  const event = bookingEvent.value;
  if (!event) return;

  if (isIOS && createdBookingId.value && import.meta.env.PROD) {
    window.location.href = `/api/ics/${createdBookingId.value}?inline=1`;
    return;
  }

  calendarBusy.value = true;
  try {
    const blob = getIcsBlob(buildBookingIcs(event));
    let shared = false;
    try {
      shared = await shareIcs(blob, `Mi cita · ${event.summary}`, event.description);
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') return;
    }
    if (!shared) {
      if (createdBookingId.value && import.meta.env.PROD) {
        window.location.href = `/api/ics/${createdBookingId.value}`;
      } else {
        downloadIcs(
          `cita-${event.summary.toLowerCase().replace(/\s+/g, '-')}-${selectedDate.value}.ics`,
          blob,
        );
        uiStore.showNotification(
          'Archivo generado. Ábrelo para agregarlo a tu calendario.',
          'info',
        );
      }
    }
  } catch (error) {
    console.error('No se pudo generar el evento de calendario:', error);
    uiStore.showNotification('No se pudo agregar la cita a tu calendario.', 'error');
  } finally {
    calendarBusy.value = false;
  }
}
</script>

<style scoped>
.booking-page {
  min-height: 100vh;
  background: rgb(var(--v-theme-background));
}

.booking-page__container {
  padding-top: clamp(20px, 4vw, 40px);
  padding-bottom: 72px;
}

.booking-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 80px 16px;
  text-align: center;
  color: rgb(var(--v-theme-on-surface), 0.65);
}

.booking-state h1 {
  margin: 4px 0 0;
  font-size: 1.4rem;
  color: rgb(var(--v-theme-on-surface));
}

.booking-state p {
  margin: 0;
  font-size: 14px;
}

.booking-head {
  max-width: 620px;
  margin: 0 auto 26px;
  text-align: center;
}

.booking-head__brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: inherit;
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
}

.booking-head__title {
  margin: 0;
  font-size: clamp(1.75rem, 4vw, 2.35rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.12;
}

.booking-head__sub {
  margin: 8px 0 0;
  font-size: 14px;
  color: rgb(var(--v-theme-on-surface), 0.65);
}

.booking-error {
  max-width: 1040px;
  margin: 0 auto 16px;
}

.booking-shell {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 336px;
  gap: 26px;
  align-items: start;
  max-width: 1040px;
  margin: 0 auto;
}

.booking-main {
  min-width: 0;
  padding: clamp(18px, 3vw, 28px);
  border: 1px solid rgb(var(--v-border));
  border-radius: 22px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 16px 44px rgba(29, 29, 29, 0.05);
}

.booking-progress {
  margin-bottom: 22px;
}

.booking-progress__list {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.booking-progress__item {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 1;
  min-width: 0;
  color: rgb(var(--v-theme-on-surface), 0.45);
}

.booking-progress__dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  border: 1px solid rgb(var(--v-border));
  border-radius: 50%;
  font-size: 11px;
  font-weight: 700;
  background: rgb(var(--v-theme-surface));
}

.booking-progress__label {
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.booking-progress__item.is-active {
  color: rgb(var(--v-theme-on-surface));
}

.booking-progress__item.is-active .booking-progress__dot {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}

.booking-progress__item.is-done .booking-progress__dot {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-primary));
}

.booking-progress__bar {
  height: 3px;
  margin-top: 12px;
  border-radius: 99px;
  background: rgb(var(--v-theme-surface-variant));
  overflow: hidden;
}

.booking-progress__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: rgb(var(--v-theme-primary));
  transition: width 0.25s ease;
}

.booking-step-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.booking-step-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.booking-step-sub {
  font-size: 11.5px;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.booking-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 26px;
  padding-top: 18px;
  border-top: 1px solid rgb(var(--v-border));
}

.booking-side {
  min-width: 0;
}

/* ─── Confirmación ─────────────────────────────────────────────── */
.confirmation {
  max-width: 880px;
  margin: 0 auto;
}

.confirmation__hero {
  text-align: center;
  padding: 8px 16px 26px;
}

.confirmation__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 62px;
  height: 62px;
  border-radius: 50%;
  margin-bottom: 14px;
}

.confirmation__icon.is-success {
  background: rgb(var(--v-theme-success), 0.12);
  color: rgb(var(--v-theme-success));
}

.confirmation__icon.is-pending {
  background: rgb(var(--v-theme-warning), 0.14);
  color: rgb(var(--v-theme-warning));
}

.confirmation__icon.is-waitlist {
  background: rgb(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
}

.confirmation__title {
  margin: 0;
  font-size: clamp(1.5rem, 3.4vw, 2rem);
  font-weight: 700;
  letter-spacing: -0.02em;
}

.confirmation__body {
  max-width: 52ch;
  margin: 8px auto 0;
  font-size: 14px;
  line-height: 1.55;
  color: rgb(var(--v-theme-on-surface), 0.65);
}

.confirmation__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 18px;
  align-items: start;
}

.confirmation__card {
  padding: 20px;
  border-radius: 18px;
}

.confirmation__card-title {
  margin: 0 0 14px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.confirmation__rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.confirmation__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
}

.confirmation__row span {
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.confirmation__row strong {
  font-weight: 600;
  text-align: right;
}

.confirmation__contact {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgb(var(--v-border));
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.62);
}

.confirmation__contact a {
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.confirmation__contact a:hover {
  color: rgb(var(--v-theme-primary));
}

.confirmation__side {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.confirmation__qr,
.confirmation__bookings,
.confirmation__qr-note {
  margin-top: 18px;
}

.confirmation__qr {
  display: flex;
  justify-content: center;
}

.confirmation__qr-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.6);
  text-align: center;
}

.confirmation__bookings {
  padding: 16px 18px;
  border-radius: 16px;
}

.confirmation__bookings-head {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
}

.confirmation__bookings p {
  margin: 6px 0 12px;
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.65);
}

.confirmation__bookings-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 960px) {
  .booking-shell {
    grid-template-columns: 1fr;
  }

  .booking-side {
    display: none;
  }

  .confirmation__grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .booking-page__container {
    padding-left: 12px;
    padding-right: 12px;
    padding-bottom: 40px;
  }

  .booking-main {
    padding: 16px 14px 0;
    border-radius: 18px;
  }

  .booking-progress__item {
    gap: 5px;
  }

  .booking-progress__dot {
    width: 21px;
    height: 21px;
    font-size: 10px;
  }

  .booking-progress__label {
    font-size: 10.5px;
  }

  .booking-actions {
    position: sticky;
    bottom: 0;
    z-index: 3;
    margin: 20px -14px 0;
    padding: 14px 14px calc(14px + env(safe-area-inset-bottom));
    background: rgb(var(--v-theme-surface));
  }
}

@media (prefers-reduced-motion: reduce) {
  .booking-progress__bar span {
    transition: none;
  }
}
</style>
