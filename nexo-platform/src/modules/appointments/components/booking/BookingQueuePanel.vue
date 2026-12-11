<template>
  <section class="bqp">
    <header class="bqp__context">
      <div class="bqp__service">
        <span
          class="bqp__service-tile"
          :style="{ background: serviceColorValue }"
          aria-hidden="true"
        >
          <v-icon size="16" color="white">mdi-content-cut</v-icon>
        </span>
        <span class="bqp__service-name">{{ booking.service?.name || 'Servicio' }}</span>
        <span v-if="serviceCategory" class="bqp__service-category">{{ serviceCategory }}</span>
      </div>

      <div class="bqp__when">
        <span>{{ slotFecha }}</span>
        <template v-if="slotHora">
          <span class="bqp__sep" aria-hidden="true">·</span>
          <span class="bqp__time">{{ slotHora }}</span>
        </template>
        <template v-if="employeeName">
          <span class="bqp__sep" aria-hidden="true">·</span>
          <span>{{ employeeName }}</span>
        </template>
      </div>
    </header>

    <div class="bqp__head">
      <div class="bqp__head-copy">
        <span class="bqp__kicker">Cola de espera</span>
        <h2 class="bqp__title">{{ queueCount }} {{ queueCount === 1 ? 'persona' : 'personas' }}</h2>
      </div>
      <span v-if="hasWaitlist" class="bqp__count" aria-hidden="true">{{
        queueCount.toString().padStart(2, '0')
      }}</span>
    </div>

    <div v-if="hasWaitlist" class="bqp__intro">
      <v-alert
        v-if="offerBlocked"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-3"
      >
        Ya no hay margen para ofrecer este turno a la cola
        <template v-if="marginLabel"> (mínimo {{ marginLabel }} antes del inicio)</template>.
        Solo puedes registrar asistencia / no asistencia.
      </v-alert>
      <p class="bqp__hint">
        {{ queueCount === 1 ? 'Solicita' : 'Solicitan' }} este horario.
        {{ queueCount === 1 ? 'Puedes contactarlo' : 'Puedes contactarlos' }} desde cada fila.
      </p>
      <div class="bqp__intro-actions">
        <v-btn
          v-if="allowAssign && firstWaiting && !hasPendingOffer && !offerBlocked"
          size="small"
          variant="tonal"
          color="success"
          prepend-icon="mdi-account-check-outline"
          :loading="assigning"
          @click="assignFirst"
        >
          Asignar al primero
        </v-btn>
        <v-btn
          v-if="allowAssign && firstWaiting && !hasPendingOffer && !offerBlocked"
          size="small"
          variant="flat"
          color="primary"
          prepend-icon="mdi-link-variant"
          @click="emit('offerSlot')"
        >
          Enviar link al primero
        </v-btn>
      </div>
    </div>

    <WaitlistQueueList
      v-if="hasWaitlist"
      :entries="waitlistEntries ?? []"
      :slot-label="slotLabel"
      :tenant-name="tenantName"
      :show-assign="allowAssign && !hasPendingOffer && !offerBlocked"
      hide-header
      @remove="emit('waitlistRemove', $event)"
      @assign="assign"
    />

    <div v-else class="bqp__empty">
      <span class="bqp__empty-icon" aria-hidden="true">
        <v-icon size="26">mdi-account-clock-outline</v-icon>
      </span>
      <p class="bqp__empty-title">No hay personas en la cola</p>
      <p class="bqp__empty-hint">
        Cuando alguien solicite este horario, aparecerá aquí con sus datos de contacto.
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import WaitlistQueueList from '../WaitlistQueueList.vue';
import { formatDate } from '@/shared/utils/format';
import type { Booking, WaitlistEntry } from '../../types/booking.types';

const props = defineProps<{
  booking: Booking;
  waitlistEntries?: WaitlistEntry[];
  tenantName?: string;
  /** La cita fue cancelada: se puede asignar u ofrecer el turno desde la cola. */
  allowAssign?: boolean;
  /** El margen configurado permite ofrecer este turno a la cola. */
  canOfferWaitlist?: boolean;
  /** Margen mínimo configurado (minutos), para el texto explicativo. */
  minLeadMinutes?: number | null;
}>();

const emit = defineEmits<{
  waitlistRemove: [entry: WaitlistEntry];
  waitlistAssign: [entry: WaitlistEntry];
  offerSlot: [];
}>();

const assigning = ref(false);

const offerBlocked = computed(() => props.canOfferWaitlist === false);

const marginLabel = computed(() => {
  const total = Math.max(0, Math.round(Number(props.minLeadMinutes) || 0));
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

const queueCount = computed(() => props.waitlistEntries?.length ?? 0);
const hasWaitlist = computed(() => queueCount.value > 0);
const firstWaiting = computed(
  () => props.waitlistEntries?.find((entry) => entry.status === 'waiting') ?? null,
);
const hasPendingOffer = computed(
  () =>
    props.waitlistEntries?.some(
      (entry) =>
        entry.status === 'notified' &&
        !!entry.offer_token &&
        !!entry.offer_expires_at &&
        new Date(entry.offer_expires_at).getTime() > Date.now(),
    ) ?? false,
);

function assign(entry: WaitlistEntry) {
  if (assigning.value) return;
  assigning.value = true;
  try {
    emit('waitlistAssign', entry);
  } finally {
    // El padre refresca la ficha; evitamos dobles clics inmediatos.
    setTimeout(() => {
      assigning.value = false;
    }, 600);
  }
}

function assignFirst() {
  if (firstWaiting.value) assign(firstWaiting.value);
}

const slotFecha = computed(() => (props.booking.date ? formatDate(props.booking.date) : ''));
const slotHora = computed(() => props.booking.start_time?.slice(0, 5) ?? '');

const slotLabel = computed(() => {
  const base = slotFecha.value || props.booking.date;
  return slotHora.value ? `${base} a las ${slotHora.value}` : base;
});

const employeeName = computed(() => {
  const employee = props.booking.employee;
  return employee ? `${employee.first_name} ${employee.last_name}` : '';
});

const serviceCategory = computed(() => props.booking.service?.category?.name ?? '');

const serviceColorValue = computed(
  () => props.booking.service?.color || 'rgb(var(--v-theme-on-surface), 0.45)',
);
</script>

<style scoped>
.bqp {
  --bqp-line: rgb(var(--v-theme-on-surface), 0.12);
  --bqp-muted: rgb(var(--v-theme-on-surface), 0.55);
  --bqp-soft: rgb(var(--v-theme-on-surface), 0.75);
  --bqp-ink: rgb(var(--v-theme-on-surface), 0.9);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.bqp__kicker {
  display: block;
  font-size: 9px;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--bqp-muted);
}

.bqp__context {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--bqp-line);
}

.bqp__service {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.bqp__service-tile {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
}

.bqp__service-name {
  overflow: hidden;
  font-size: 15px;
  line-height: 1.3;
  font-weight: 700;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--bqp-ink);
}

.bqp__service-category {
  flex-shrink: 0;
  font-size: 10px;
  line-height: 1.4;
  color: var(--bqp-muted);
}

.bqp__when {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  color: var(--bqp-muted);
}

.bqp__time {
  font-weight: 700;
  color: var(--bqp-soft);
}

.bqp__sep {
  color: rgb(var(--v-theme-on-surface), 0.3);
}

.bqp__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.bqp__head-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.bqp__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--bqp-ink);
}

.bqp__count {
  font-size: 28px;
  font-weight: 700;
  line-height: 0.9;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-on-surface), 0.18);
}

.bqp__intro {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.bqp__hint {
  margin: -6px 0 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--bqp-muted);
}

.bqp__intro-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.bqp__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 34px 18px;
  border: 1px dashed var(--bqp-line);
  text-align: center;
}

.bqp__empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin-bottom: 4px;
  border: 1px solid var(--bqp-line);
  border-radius: 50%;
  color: var(--bqp-muted);
}

.bqp__empty-title {
  margin: 0;
  font-size: 13px;
  line-height: 1.4;
  font-weight: 600;
  color: var(--bqp-soft);
}

.bqp__empty-hint {
  max-width: 320px;
  margin: 0;
  font-size: 11px;
  line-height: 1.55;
  color: rgb(var(--v-theme-on-surface), 0.45);
}

@media (max-width: 480px) {
  .bqp__head {
    align-items: flex-start;
  }

  .bqp__title {
    font-size: 18px;
  }

  .bqp__count {
    font-size: 24px;
  }
}
</style>
