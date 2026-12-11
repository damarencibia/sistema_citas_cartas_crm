<template>
  <DetailDialog
    :visible="visible"
    :inline="inline"
    hide-header
    :width="960"
    :height="720"
    @close="emit('close')"
  >
    <div class="bdd">
      <div class="bdd__topbar">
        <nav class="bdd__steps" aria-label="Secciones del detalle">
          <button
            type="button"
            class="bdd__step"
            :class="{ 'bdd__step--active': activeTab === 'detail' }"
            :aria-current="activeTab === 'detail' ? 'page' : undefined"
            @click="activeTab = 'detail'"
          >
            Detalle
          </button>
          <button
            type="button"
            class="bdd__step"
            :class="{ 'bdd__step--active': activeTab === 'queue' }"
            :aria-current="activeTab === 'queue' ? 'page' : undefined"
            @click="activeTab = 'queue'"
          >
            Cola de espera
            <span v-if="queueCount > 0" class="bdd__step-count">{{ queueCount }}</span>
          </button>
        </nav>
        <v-btn
          class="bdd__close"
          icon="mdi-close"
          size="small"
          variant="text"
          aria-label="Cerrar"
          @click="emit('close')"
        />
      </div>

      <div v-if="booking" :key="activeTab" class="bdd__scroll">
        <div class="bdd__panel" :class="{ 'bdd__panel--queue': activeTab === 'queue' }">
          <BookingDetailOverview
            v-if="activeTab === 'detail'"
            :booking="booking"
            :show-actions="showActions"
            :pending-offer="pendingOffer"
            :tenant-slug="tenantSlug"
            :queue-count="waitingCount"
            :waitlist-entries="waitlistEntries"
            :can-offer-waitlist="canOfferWaitlist"
            :waitlist-min-lead-minutes="waitlistMinLeadMinutes"
            @cancel-turn="onCancelTurn"
            @mark-attended="emit('markAttended')"
            @mark-no-show="emit('markNoShow')"
            @offer-slot="emit('offerSlot')"
            @assign-first="emit('assignFirst')"
            @approve-offer="emit('approveOffer', $event)"
            @cancel-offer="emit('cancelOffer', $event)"
            @rotate-offer="emit('rotateOffer', $event)"
            @discard-queue="emit('discardQueue')"
            @reopen-booking="emit('reopenBooking')"
          />

          <BookingQueuePanel
            v-else
            :booking="booking"
            :waitlist-entries="waitlistEntries"
            :tenant-name="tenantName"
            :allow-assign="booking.status === 'cancelled'"
            :can-offer-waitlist="canOfferWaitlist"
            :min-lead-minutes="waitlistMinLeadMinutes"
            @waitlist-remove="onWaitlistRemove"
            @waitlist-assign="emit('waitlistAssign', $event)"
            @offer-slot="emit('offerSlot')"
          />
        </div>
      </div>

      <div v-else class="bdd__empty">
        <span class="bdd__empty-icon" aria-hidden="true">
          <v-icon size="26">mdi-calendar-search-outline</v-icon>
        </span>
        <p>No hay una cita seleccionada.</p>
      </div>
    </div>
  </DetailDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import DetailDialog from './DetailDialog.vue';
import BookingDetailOverview from './booking/BookingDetailOverview.vue';
import BookingQueuePanel from './booking/BookingQueuePanel.vue';
import type {
  Booking,
  CancelTurnPayload,
  WaitlistEntry,
} from '../types/booking.types';

const props = defineProps<{
  visible: boolean;
  booking: Booking | null;
  showActions?: boolean;
  waitlistEntries?: WaitlistEntry[];
  tenantName?: string;
  tenantSlug?: string;
  /** El margen configurado permite ofrecer este turno a la cola. */
  canOfferWaitlist?: boolean;
  /** Margen mínimo configurado (minutos), para el texto explicativo. */
  waitlistMinLeadMinutes?: number | null;
  /** Renderiza el detalle dentro de un diálogo padre en lugar de abrir overlay propio. */
  inline?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  cancelTurn: [data: CancelTurnPayload];
  markAttended: [];
  markNoShow: [];
  waitlistRemove: [entry: WaitlistEntry];
  waitlistAssign: [entry: WaitlistEntry];
  offerSlot: [];
  assignFirst: [];
  approveOffer: [entry: WaitlistEntry];
  cancelOffer: [entry: WaitlistEntry];
  rotateOffer: [entry: WaitlistEntry];
  reopenBooking: [];
  discardQueue: [];
}>();

const activeTab = ref<'detail' | 'queue'>('detail');

const queueCount = computed(() => props.waitlistEntries?.length ?? 0);
const waitingCount = computed(
  () => props.waitlistEntries?.filter((entry) => entry.status === 'waiting').length ?? 0,
);
const pendingOffer = computed(
  () =>
    props.waitlistEntries?.find(
      (entry) =>
        entry.status === 'notified' &&
        !!entry.offer_token &&
        !!entry.offer_expires_at &&
        new Date(entry.offer_expires_at).getTime() > Date.now(),
    ) ?? null,
);

function onCancelTurn(data: CancelTurnPayload) {
  emit('cancelTurn', data);
}

function onWaitlistRemove(entry: WaitlistEntry) {
  emit('waitlistRemove', entry);
}

watch(
  () => props.booking?.id,
  () => {
    activeTab.value = 'detail';
  },
);

watch(
  () => props.visible,
  (visible) => {
    if (visible) activeTab.value = 'detail';
  },
);
</script>

<style scoped>
.bdd {
  --bdd-line: rgb(var(--v-theme-on-surface), 0.12);
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.bdd__topbar {
  display: flex;
  align-items: stretch;
  gap: 12px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--bdd-line);
}

.bdd__steps {
  display: flex;
  align-items: stretch;
  gap: 24px;
  flex: 1 1 auto;
  min-width: 0;
  padding: 0 0 0 28px;
  overflow-x: auto;
  scroll-padding-inline: 18px;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
}

.bdd__steps::-webkit-scrollbar {
  display: none;
}

.bdd__close {
  flex-shrink: 0;
  align-self: center;
  margin-right: 10px;
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
}

.bdd__step {
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  border-bottom: 2px solid transparent;
  color: rgb(var(--v-theme-on-surface), 0.5);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  white-space: nowrap;
  scroll-snap-align: start;
  cursor: pointer;
  transition:
    color 0.12s ease,
    border-color 0.12s ease;
  line-height: 1.4;
}

.bdd__step:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.bdd__step--active {
  border-bottom-color: rgb(var(--v-theme-on-surface), 0.85);
  color: rgb(var(--v-theme-on-surface), 0.9);
}

.bdd__step-count {
  min-width: 18px;
  padding: 1px 4px;
  border: 1px solid var(--bdd-line);
  border-radius: 3px;
  font-size: 9px;
  font-weight: 600;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.bdd__scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.bdd__scroll::-webkit-scrollbar {
  display: none;
}

.bdd__panel {
  width: 100%;
  padding: 24px 28px 28px;
}

.bdd__panel--queue {
  max-width: 980px;
  margin: 0 auto;
}

.bdd__empty {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px 24px;
  text-align: center;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.bdd__empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border: 1px solid var(--bdd-line);
  border-radius: 50%;
}

.bdd__empty p {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
}

@media (pointer: coarse) {
  .bdd__step {
    min-height: 52px;
  }
}

@media (max-width: 700px) {
  .bdd__steps {
    gap: 16px;
    padding: 0 18px;
    scroll-padding-inline: 18px;
  }

  .bdd__panel {
    padding: 20px 18px calc(26px + env(safe-area-inset-bottom, 0px));
  }
}

@media (prefers-reduced-motion: reduce) {
  .bdd__step {
    transition: none;
  }
}
</style>
