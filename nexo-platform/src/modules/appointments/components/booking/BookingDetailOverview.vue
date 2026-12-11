<template>
  <section class="bdo" :class="{ 'bdo--canceling': cancelOpen }">
    <header class="bdo__hero">
      <div class="bdo__hero-top">
        <div class="bdo__service">
          <span
            class="bdo__service-tile"
            :style="{ background: serviceColorValue }"
            aria-hidden="true"
          >
            <v-icon size="20" color="white">mdi-content-cut</v-icon>
          </span>
          <div class="bdo__service-copy">
            <span class="bdo__kicker">Servicio</span>
            <h2 class="bdo__service-name">{{ booking.service?.name || 'Servicio' }}</h2>
            <span v-if="serviceCategory" class="bdo__service-category">
              {{ serviceCategory }}
            </span>
          </div>
        </div>

        <span v-if="statusLabel" class="bdo__seal" :class="`bdo__seal--${statusTone}`">
          <v-icon size="13" aria-hidden="true">{{ statusIcon }}</v-icon>
          {{ statusLabel }}
        </span>
      </div>

      <div class="bdo__when">
        <div class="bdo__when-main">
          <span class="bdo__date">{{ dateLine }}</span>
          <div class="bdo__time-row">
            <span class="bdo__time">{{ timeRange }}</span>
            <span v-if="durationLabel" class="bdo__duration">{{ durationLabel }}</span>
          </div>
        </div>

        <div class="bdo__meta">
          <span v-if="reservedOn">Reservado el {{ reservedOn }}</span>
          <template v-if="reservedOn && employeeName">
            <span class="bdo__meta-sep" aria-hidden="true">·</span>
          </template>
          <span v-if="employeeName">Atiende {{ employeeName }}</span>
          <template v-if="(reservedOn || employeeName) && participantLabel">
            <span class="bdo__meta-sep" aria-hidden="true">·</span>
          </template>
          <span v-if="participantLabel">{{ participantLabel }}</span>
        </div>
      </div>
    </header>

    <div class="bdo__layout">
      <div class="bdo__main">
        <WaitlistOfferCard
          v-if="showActions && !cancelOpen"
          :booking="booking"
          :offer="pendingOffer"
          :tenant-slug="tenantSlug"
          :queue-count="queueCount"
          :can-manage="canUpdate"
          :can-offer-waitlist="canOfferWaitlist"
          :min-lead-minutes="waitlistMinLeadMinutes"
          @offer-slot="emit('offerSlot')"
          @assign-first="emit('assignFirst')"
          @approve-offer="emit('approveOffer', $event)"
          @cancel-offer="emit('cancelOffer', $event)"
          @rotate-offer="emit('rotateOffer', $event)"
          @discard-queue="emit('discardQueue')"
          @reopen="emit('reopenBooking')"
        />

        <section v-if="!cancelOpen" class="bdo__section" aria-labelledby="booking-detail-appointment">
          <span id="booking-detail-appointment" class="bdo__kicker">Cita</span>
          <div class="bdo__rows">
            <div class="bdo__row">
              <span class="bdo__row-label">Categoría</span>
              <span class="bdo__row-value">{{ serviceCategory || 'Sin categoría' }}</span>
            </div>
            <div class="bdo__row">
              <span class="bdo__row-label">Precio</span>
              <span class="bdo__row-value bdo__num">{{ servicePrice }}</span>
            </div>
            <div class="bdo__row">
              <span class="bdo__row-label">Duración</span>
              <span class="bdo__row-value bdo__num">{{ durationLabel || '—' }}</span>
            </div>
            <div class="bdo__row">
              <span class="bdo__row-label">Origen</span>
              <span class="bdo__row-value">{{ sourceLabel }}</span>
            </div>
          </div>
        </section>

        <div v-if="!cancelOpen && booking.notes" class="bdo__note">
          <span class="bdo__kicker">Notas</span>
          <p>{{ booking.notes }}</p>
        </div>

        <div v-if="!cancelOpen && booking.cancellation_reason" class="bdo__note bdo__note--cancelled">
          <span class="bdo__kicker">Motivo de cancelación</span>
          <p>{{ booking.cancellation_reason }}</p>
        </div>
      </div>
      <aside class="bdo__aside">
        <section v-if="!cancelOpen" class="bdo__section" aria-labelledby="booking-detail-client">
          <span id="booking-detail-client" class="bdo__kicker">Cliente</span>
          <div class="bdo__rows">
            <div class="bdo__row">
              <span class="bdo__row-label">Nombre</span>
              <span class="bdo__row-value">{{ booking.customer_name || 'Sin nombre' }}</span>
            </div>
            <div class="bdo__row">
              <span class="bdo__row-label">Teléfono</span>
              <span v-if="hasPhone" class="bdo__row-value">
                {{ booking.customer_phone }}
              </span>
              <span v-else class="bdo__row-value bdo__muted">Sin teléfono</span>
            </div>
            <div class="bdo__row">
              <span class="bdo__row-label">Email</span>
              <a
                v-if="booking.customer_email"
                class="bdo__row-value bdo__link"
                :href="`mailto:${booking.customer_email}`"
              >
                {{ booking.customer_email }}
              </a>
              <span v-else class="bdo__row-value bdo__muted">Sin email</span>
            </div>
          </div>
        </section>

        <div
          v-if="!cancelOpen && (hasWhatsapp || hasPhone || booking.customer_email || canShowQr)"
          class="bdo__contacts"
        >
          <a
            v-if="hasWhatsapp"
            :href="whatsappUrl"
            class="bdo__contact"
            target="_blank"
            rel="noopener"
          >
            <v-icon size="18" aria-hidden="true">mdi-whatsapp</v-icon>
            WhatsApp
          </a>
          <a v-if="hasPhone" :href="telUrl" class="bdo__contact bdo__contact--call">
            <v-icon size="18" aria-hidden="true">mdi-phone-outline</v-icon>
            Llamar
          </a>
          <a
            v-if="booking.customer_email"
            :href="`mailto:${booking.customer_email}`"
            class="bdo__contact"
          >
            <v-icon size="18" aria-hidden="true">mdi-email-outline</v-icon>
            Correo
          </a>
          <button
            v-if="canShowQr"
            type="button"
            class="bdo__contact"
            @click="qrOpen = true"
          >
            <v-icon size="18" aria-hidden="true">mdi-qrcode</v-icon>
            Ver QR del cliente
          </button>
        </div>

        <div v-if="canCancel" class="bdo__danger">
          <div v-if="!cancelOpen" class="bdo__danger-copy">
            <span class="bdo__kicker">Cancelación</span>
            <p>Anula la cita y define qué pasa con el horario.</p>
          </div>
          <button
            v-if="!cancelOpen"
            type="button"
            class="bdo__danger-btn"
            @click="openCancel"
          >
            <v-icon size="16" aria-hidden="true">mdi-calendar-remove-outline</v-icon>
            Cancelar turno
          </button>
        </div>

        <div v-if="showAttendanceActions && !cancelOpen" class="bdo__danger bdo__danger--close">
          <div class="bdo__danger-copy">
            <span class="bdo__kicker">Cierre de cita</span>
            <p>
              Ya no hay margen para ofrecer este turno a la cola
              <template v-if="marginLabel"> (mínimo {{ marginLabel }} antes del inicio)</template>.
              Registra si el cliente asistió o no.
            </p>
          </div>
          <div class="bdo__attendance-actions">
            <button
              type="button"
              class="bdo__danger-btn bdo__danger-btn--success"
              @click="emit('markAttended')"
            >
              <v-icon size="16" aria-hidden="true">mdi-account-check-outline</v-icon>
              Asistió
            </button>
            <button
              type="button"
              class="bdo__danger-btn bdo__danger-btn--ghost"
              @click="emit('markNoShow')"
            >
              <v-icon size="16" aria-hidden="true">mdi-account-cancel-outline</v-icon>
              No asistió
            </button>
          </div>
        </div>

        <div v-if="cancelOpen && canCancel" ref="cancelPanelEl">
          <BookingCancelPanel
            :booking="booking"
            :waitlist-entries="waitlistEntries"
            @close="cancelOpen = false"
            @confirm="onCancelConfirm"
          />
        </div>
      </aside>
    </div>

    <BookingQrDialog
      v-model="qrOpen"
      :token="booking.qr_token"
      :customer-name="booking.customer_name ?? ''"
      :service-name="booking.service?.name"
      :date-label="dateLine"
      :time-label="timeRange"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import { formatCurrency, formatDate, formatTime } from '@/shared/utils/format';
import BookingCancelPanel from './BookingCancelPanel.vue';
import BookingQrDialog from '../BookingQrDialog.vue';
import WaitlistOfferCard from './WaitlistOfferCard.vue';
import type {
  Booking,
  CancelTurnPayload,
  WaitlistEntry,
} from '../../types/booking.types';

const props = defineProps<{
  booking: Booking;
  showActions?: boolean;
  /** Oferta enviada y pendiente de confirmación del cliente. */
  pendingOffer?: WaitlistEntry | null;
  tenantSlug?: string;
  queueCount?: number;
  waitlistEntries?: WaitlistEntry[];
  /** El margen configurado permite ofrecer este turno a la cola. */
  canOfferWaitlist?: boolean;
  /** Margen mínimo configurado (minutos), para el texto explicativo. */
  waitlistMinLeadMinutes?: number | null;
}>();

const emit = defineEmits<{
  cancelTurn: [data: CancelTurnPayload];
  markAttended: [];
  markNoShow: [];
  offerSlot: [];
  assignFirst: [];
  approveOffer: [entry: WaitlistEntry];
  cancelOffer: [entry: WaitlistEntry];
  rotateOffer: [entry: WaitlistEntry];
  reopenBooking: [];
  discardQueue: [];
}>();

const authStore = useAuthStore();
const workspaceStore = useWorkspaceStore();
const cancelOpen = ref(false);
const cancelPanelEl = ref<HTMLElement | null>(null);

const canUpdate = computed(() =>
  ['owner', 'admin', 'employee', 'super_admin'].includes(authStore.userRole ?? ''),
);

const qrOpen = ref(false);

const canShowQr = computed(
  () =>
    !!props.showActions &&
    // El QR es solo del modo Trabajo (empleado); en Administrador no se muestra.
    workspaceStore.isWorkMode &&
    canUpdate.value &&
    !!props.booking.qr_token &&
    (props.booking.status === 'confirmed' || props.booking.status === 'in_progress'),
);

const canCancel = computed(
  () =>
    !!props.showActions &&
    canUpdate.value &&
    props.canOfferWaitlist !== false &&
    ['confirmed', 'in_progress', 'completed'].includes(props.booking.status),
);

/**
 * Cuando ya no hay margen para activar la cola, la ficha solo permite
 * registrar asistencia / no asistencia.
 */
const showAttendanceActions = computed(
  () =>
    !!props.showActions &&
    canUpdate.value &&
    props.canOfferWaitlist === false &&
    ['confirmed', 'in_progress'].includes(props.booking.status),
);

const marginLabel = computed(() => {
  const total = Math.max(0, Math.round(Number(props.waitlistMinLeadMinutes) || 0));
  if (total <= 0) return '';
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} ${days === 1 ? 'día' : 'días'}`);
  if (hours) parts.push(`${hours} h`);
  if (minutes) parts.push(`${minutes} min`);
  return parts.join(' ');
});

const dateLine = computed(() => {
  if (!props.booking.date) return '';
  return formatDate(props.booking.date, "EEEE d 'de' MMMM 'de' yyyy");
});

const timeRange = computed(() => {
  const start = props.booking.start_time?.slice(0, 5);
  const end = props.booking.end_time?.slice(0, 5);
  if (!start && !end) return '—';
  if (!end) return start ?? '—';
  return `${start} – ${end}`;
});

const durationLabel = computed(() => {
  const minutes = props.booking.custom_duration_minutes ?? props.booking.service?.duration_minutes;
  return minutes ? `${minutes} min` : '';
});

const reservedOn = computed(() => {
  if (!props.booking.created_at) return '';
  return `${formatDate(props.booking.created_at)} ${formatTime(props.booking.created_at)}`;
});

const servicePrice = computed(() => {
  const price = props.booking.service?.price;
  return price == null ? '—' : formatCurrency(price, props.booking.service?.currency ?? 'CUP');
});

const serviceColorValue = computed(
  () => props.booking.service?.color || 'rgb(var(--v-theme-on-surface), 0.45)',
);

const serviceCategory = computed(() => props.booking.service?.category?.name ?? '');

const employeeName = computed(() => {
  const employee = props.booking.employee;
  return employee ? `${employee.first_name} ${employee.last_name}` : '';
});

const participantLabel = computed(() => {
  const count = props.booking.participant_count;
  return count > 1 ? `${count} participantes` : '';
});

const sourceLabel = computed(() => {
  const labels: Record<string, string> = {
    online: 'Reserva online',
    manual: 'Carga manual',
    phone: 'Teléfono',
    walk_in: 'Sin reserva',
  };
  return labels[props.booking.source] ?? '—';
});

const statusTone = computed(() => {
  const tones: Record<string, string> = {
    confirmed: 'success',
    in_progress: 'info',
    completed: 'success',
    no_show: 'error',
    cancelled: 'error',
    pending_approval: 'warning',
  };
  return tones[props.booking.status] ?? 'neutral';
});

const statusLabel = computed(() => {
  const labels: Record<string, string> = {
    confirmed: 'Confirmada',
    in_progress: 'En curso',
    completed: 'Atendida',
    no_show: 'No asistió',
    cancelled: 'Cancelada',
    pending_approval: 'Por aprobar',
  };
  return labels[props.booking.status] ?? props.booking.status ?? '';
});

const statusIcons: Record<string, string> = {
  confirmed: 'mdi-check-circle',
  in_progress: 'mdi-progress-clock',
  completed: 'mdi-check-all',
  no_show: 'mdi-cancel',
  cancelled: 'mdi-close-circle',
  pending_approval: 'mdi-clock-alert',
};

const statusIcon = computed(() => statusIcons[props.booking.status] ?? 'mdi-information-outline');

const whatsappUrl = computed<string | undefined>(() => {
  if (!props.booking.whatsapp_consent) return undefined;
  const phone = props.booking.customer_phone;
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return undefined;
  const service = props.booking.service?.name ?? '';
  const date = props.booking.date ? formatDate(props.booking.date) : '';
  const time = props.booking.start_time?.slice(0, 5) ?? '';
  const text = `Hola ${props.booking.customer_name ?? ''}, te escribo respecto a tu cita${service ? ` de ${service}` : ''} del ${date}${time ? ` a las ${time}` : ''}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
});

const telUrl = computed<string | undefined>(() => {
  const digits = props.booking.customer_phone?.replace(/\D/g, '');
  return digits ? `tel:${digits}` : undefined;
});

const hasWhatsapp = computed(() => !!whatsappUrl.value);
const hasPhone = computed(() => !!telUrl.value);

async function openCancel() {
  cancelOpen.value = true;
  await nextTick();
  cancelPanelEl.value?.scrollIntoView({ block: 'nearest' });
}

function onCancelConfirm(data: CancelTurnPayload) {
  cancelOpen.value = false;
  emit('cancelTurn', data);
}
</script>

<style scoped>
.bdo {
  --bdo-line: rgb(var(--v-theme-on-surface), 0.12);
  --bdo-muted: rgb(var(--v-theme-on-surface), 0.55);
  --bdo-soft: rgb(var(--v-theme-on-surface), 0.7);
  --bdo-ink: rgb(var(--v-theme-on-surface), 0.9);
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.bdo__kicker {
  display: block;
  font-size: 9px;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--bdo-muted);
}

.bdo__hero {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--bdo-line);
}

.bdo__hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.bdo__service {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.bdo__service-tile {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
}

.bdo__service-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.bdo__service-name {
  margin: 0;
  overflow: hidden;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.015em;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--bdo-ink);
}

.bdo__service-category {
  font-size: 11px;
  line-height: 1.4;
  color: var(--bdo-muted);
}

.bdo__seal {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  min-height: 28px;
  padding: 0 10px;
  border: 1px solid var(--bdo-line);
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--bdo-soft);
  white-space: nowrap;
}

.bdo__seal--success {
  border-color: rgb(var(--v-theme-success), 0.45);
}

.bdo__seal--success .v-icon {
  color: rgb(var(--v-theme-success));
}

.bdo__seal--neutral .v-icon {
  color: var(--bdo-muted);
}

.bdo__seal--info {
  border-color: rgb(var(--v-theme-info), 0.45);
}

.bdo__seal--info .v-icon {
  color: rgb(var(--v-theme-info));
}

.bdo__seal--warning {
  border-color: rgb(var(--v-theme-warning), 0.45);
}

.bdo__seal--warning .v-icon {
  color: rgb(var(--v-theme-warning));
}

.bdo__seal--error {
  border-color: rgb(var(--v-theme-error), 0.45);
}

.bdo__seal--error .v-icon {
  color: rgb(var(--v-theme-error));
}

.bdo__when {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 32px;
  flex-wrap: wrap;
}

.bdo__when-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.bdo__date {
  font-size: 11px;
  line-height: 1.4;
  letter-spacing: 0.03em;
  text-transform: capitalize;
  color: var(--bdo-muted);
}

.bdo__time-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}

.bdo__time {
  font-size: 30px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.035em;
  font-variant-numeric: tabular-nums;
  color: var(--bdo-ink);
}

.bdo__duration {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-variant-numeric: tabular-nums;
  color: var(--bdo-muted);
}

.bdo__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  color: var(--bdo-muted);
}

.bdo__meta-sep {
  color: rgb(var(--v-theme-on-surface), 0.3);
}

.bdo--canceling .bdo__layout {
  grid-template-columns: minmax(0, 1fr);
}

.bdo--canceling .bdo__main {
  display: none;
}

.bdo--canceling .bdo__aside {
  border-left: 0;
  border-top: 0;
  padding-left: 0;
}

.bdo__layout {
  display: grid;
  grid-template-columns: minmax(0, 720px) minmax(300px, 400px);
  justify-content: space-between;
  align-items: stretch;
}

.bdo__main {
  display: flex;
  flex-direction: column;
  gap: 26px;
  min-width: 0;
  padding-right: 32px;
}

.bdo__aside {
  display: flex;
  flex-direction: column;
  gap: 26px;
  min-width: 0;
  border-left: 1px solid var(--bdo-line);
  padding-left: 36px;
}

.bdo__section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.bdo__rows {
  display: flex;
  flex-direction: column;
}

.bdo__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 14px;
  min-height: 38px;
  padding: 7px 0;
  border-bottom: 1px solid var(--bdo-line);
}

.bdo__rows .bdo__row:last-child {
  border-bottom: 0;
}

.bdo__row-label {
  flex-shrink: 0;
  font-size: 11px;
  line-height: 1.4;
  color: var(--bdo-muted);
}

.bdo__row-value {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.4;
  font-weight: 500;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--bdo-ink);
}

.bdo__num {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.bdo__muted {
  font-weight: 400;
  color: rgb(var(--v-theme-on-surface), 0.38);
}

.bdo__link {
  text-decoration: underline;
  text-underline-offset: 3px;
  text-decoration-color: rgb(var(--v-theme-on-surface), 0.3);
  color: var(--bdo-ink);
}

.bdo__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.bdo__note {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 12px 14px;
  border: 1px solid var(--bdo-line);
}

.bdo__note--cancelled {
  border-color: rgb(var(--v-theme-error), 0.24);
}

.bdo__note p {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--bdo-soft);
  white-space: pre-wrap;
}

.bdo__contacts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bdo__contact {
  display: inline-flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--bdo-line);
  border-radius: 6px;
  color: var(--bdo-soft);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-decoration: none;
  text-transform: uppercase;
  transition: background-color 0.12s ease;
}

@media (pointer: fine) {
  .bdo__contact--call {
    display: none;
  }
}

.bdo__contact:active {
  background: rgb(var(--v-theme-on-surface), 0.07);
}

button.bdo__contact {
  font-family: inherit;
  background: transparent;
  cursor: pointer;
}

.bdo__contact:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.bdo__danger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--bdo-line);
  margin-top: auto;
}

.bdo__danger-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.bdo__danger-copy p {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: var(--bdo-muted);
}

.bdo__danger-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid rgb(var(--v-theme-error), 0.24);
  border-radius: 6px;
  background: transparent;
  color: rgb(var(--v-theme-error), 0.9);
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}

.bdo__danger-btn:active {
  background: rgb(var(--v-theme-error), 0.08);
}

.bdo__danger-btn:focus-visible {
  outline: 2px solid rgb(var(--v-theme-error), 0.7);
  outline-offset: 2px;
}

.bdo__danger--close {
  border-top-color: var(--bdo-line);
}

.bdo__attendance-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.bdo__danger-btn--ghost {
  border-color: rgb(var(--v-theme-on-surface), 0.2);
  color: rgb(var(--v-theme-on-surface), 0.75);
}

.bdo__danger-btn--success {
  border-color: rgb(var(--v-theme-success), 0.3);
  color: rgb(var(--v-theme-success));
}

.bdo__danger-btn--success:active {
  background: rgb(var(--v-theme-success), 0.08);
}

.bdo__danger-btn--success:focus-visible {
  outline-color: rgb(var(--v-theme-success), 0.7);
}

.bdo__danger-btn--ghost:active {
  background: rgb(var(--v-theme-on-surface), 0.06);
}

.bdo__danger-btn--ghost:focus-visible {
  outline-color: rgb(var(--v-theme-on-surface), 0.7);
}

@media (max-width: 1024px) {
  .bdo__layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .bdo__main {
    padding-right: 0;
  }

  .bdo__aside {
    border-left: 0;
    border-top: 1px solid var(--bdo-line);
    padding-left: 0;
    padding-top: 24px;
  }

  .bdo__danger {
    margin-top: 0;
  }
}

@media (max-width: 620px) {
  .bdo__hero-top {
    flex-direction: column;
    gap: 10px;
  }


  .bdo__time {
    font-size: 26px;
  }


  .bdo__danger {
    flex-direction: column;
    align-items: stretch;
  }

  .bdo__danger-btn {
    justify-content: center;
  }
}


@media (max-width: 620px) {
  .bdo__attendance-actions {
    flex-direction: row;
  }

  .bdo__attendance-actions .bdo__danger-btn {
    flex: 1 1 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bdo__contact {
    transition: none;
  }
}
</style>
