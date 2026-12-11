<template>
  <section
    v-if="offer || isCancelled"
    class="woc"
    :class="{ 'woc--pending': !!offer, 'woc--cancelled': isCancelled && !offer }"
  >
    <div class="woc__head">
      <span class="woc__status">
        <component
          :is="offer ? ClockAlert : Unlock"
          :size="14"
          :stroke-width="2"
          aria-hidden="true"
        />
        {{ offer ? 'Esperando confirmación' : 'Turno cancelado' }}
      </span>

      <template v-if="offer">
        <span
          v-if="offer.offer_expires_at"
          class="woc__timer-chip"
          :aria-label="`Oferta vence ${formatTimeRemaining(offer.offer_expires_at)}`"
        >
          <Clock :size="12" :stroke-width="2" aria-hidden="true" />
          <span v-if="timeRemainingMinutes > 0">{{ timeRemainingMinutes }} min</span>
          <span v-else>
            <span v-if="isCancelled">El horario quedó libre.</span>
            <span v-else>Vencida</span>
          </span>
        </span>
      </template>
    </div>

    <div class="woc__body">
      <template v-if="offer">
        <div class="woc__identity">
          <div class="woc__avatar" aria-hidden="true">
            <UserCheck v-if="offer.customer_name" :size="20" :stroke-width="1.8" />
            <UserX v-else :size="20" :stroke-width="1.8" />
          </div>
          <div class="woc__details">
            <div class="woc__customer-name">
              <span class="woc__customer-name-text">{{ offer.customer_name || 'Sin nombre' }}</span>
              <span v-if="offer.customer_phone" class="woc__phone-tag">
                <Phone :size="11" :stroke-width="2" aria-hidden="true" />
                {{ offer.customer_phone }}
              </span>
            </div>
            <div class="woc__offer-time">
              <span v-if="offer.offered_slot_date && offer.offered_slot_time">
                {{ formatDate(offer.offered_slot_date) }} · {{ offer.offered_slot_time.slice(0, 5) }}
              </span>
              <span v-else>—</span>
            </div>
          </div>
        </div>

        <p class="woc__copy">
          Envía una oferta a <strong>{{ offer.customer_name }}</strong> para el turno de
          <strong>{{ offerTime }}</strong>. Si rechaza o vence, pasa al siguiente en la cola.
        </p>

        <div v-if="formatLink" class="woc__link">
          <span class="woc__link-url">{{ formatLink }}</span>
          <div class="woc__link-actions">
            <v-btn
              size="small"
              variant="flat"
              color="primary"
              @click="copyLink"
            >
              <template #prepend><Copy :size="14" :stroke-width="2" aria-hidden="true" /></template>
              Copiar
            </v-btn>
            <v-btn
              v-if="offer.customer_phone"
              size="small"
              variant="tonal"
              color="success"
              :href="whatsappHref"
              target="_blank"
              rel="noopener"
            >
              <template #prepend><MessageCircle :size="14" :stroke-width="2" aria-hidden="true" /></template>
              WhatsApp
            </v-btn>
            <v-btn
              size="small"
              variant="text"
              :href="formatLink"
              target="_blank"
              rel="noopener"
            >
              <template #prepend><ExternalLink :size="14" :stroke-width="2" aria-hidden="true" /></template>
              Abrir
            </v-btn>
          </div>
        </div>
      </template>

      <template v-else>
        <p class="woc__copy">
          La cita se canceló; el horario está libre.
          <template v-if="queueTotal > 0">
            Hay {{ queueTotal }} {{ queueTotal === 1 ? 'persona' : 'personas' }} en la cola.
          </template>
          <template v-else>No hay nadie en la cola.</template>
        </p>
        <p v-if="offerBlocked" class="woc__copy woc__copy--blocked">
          Ya no hay margen para ofrecer a la cola
          <template v-if="marginLabel"> (mín. {{ marginLabel }} antes del inicio)</template>.
        </p>
      </template>
    </div>

    <div
      v-if="canManage"
      class="woc__actions"
      role="group"
      aria-label="Acciones de oferta"
    >
      <template v-if="offer">
        <v-btn
          size="small"
          variant="flat"
          color="success"
          :disabled="!offer.offer_token"
          @click="onApproveOffer"
        >
          <template #prepend><CheckCircle :size="14" :stroke-width="2" aria-hidden="true" /></template>
          Aprobar cita
        </v-btn>
        <v-btn
          size="small"
          variant="tonal"
          color="info"
          :disabled="offerBlocked"
          @click="onRotateOffer"
        >
          <template #prepend><SkipForward :size="14" :stroke-width="2" aria-hidden="true" /></template>
          Pasar al siguiente
        </v-btn>
        <v-btn
          size="small"
          variant="text"
          color="warning"
          @click="onCancelOffer"
        >
          <template #prepend><XCircle :size="14" :stroke-width="2" aria-hidden="true" /></template>
          Cancelar oferta
        </v-btn>
      </template>

      <template v-else>
        <v-btn
          v-if="queueTotal > 0 && !offerBlocked"
          size="small"
          variant="flat"
          color="primary"
          @click="emit('offerSlot')"
        >
          <template #prepend><Send :size="14" :stroke-width="2" aria-hidden="true" /></template>
          Ofrecer al primero
        </v-btn>
        <v-btn
          v-if="queueTotal > 0 && !offerBlocked"
          size="small"
          variant="tonal"
          color="info"
          @click="emit('assignFirst')"
        >
          <template #prepend><UserCheck :size="14" :stroke-width="2" aria-hidden="true" /></template>
          Asignar al primero
        </v-btn>
      </template>

      <v-btn
        v-if="queueTotal > 0"
        size="small"
        variant="text"
        color="error"
        @click="emit('discardQueue')"
      >
        <template #prepend><CircleX :size="14" :stroke-width="2" aria-hidden="true" /></template>
        Descartar cola
      </v-btn>

      <v-btn
        v-if="isCancelled"
        size="small"
        variant="text"
        @click="onReopen"
      >
        <template #prepend><Undo :size="14" :stroke-width="2" aria-hidden="true" /></template>
        Reabrir cita
      </v-btn>
    </div>
  </section>
</template>

<script setup lang="ts">

function formatTimeRemaining(expiresAt: string | Date): string {
  const date = new Date(expiresAt);
  const now = new Date();
  const diff = date.getTime() - now.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes <= 0) return "Vencida";
  if (minutes < 1) return "Vence en menos de 1 min";
  return `Vence en ${minutes} min`;
}

import { computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useConfirm } from '@/shared/composables/useConfirm';
import {
  CheckCircle,
  CircleX,
  Clock,
  ClockAlert,
  Copy,
  ExternalLink,
  MessageCircle,
  Phone,
  Send,
  SkipForward,
  Undo,
  Unlock,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-vue-next';
import { useNotification } from '@/shared/composables/useNotification';
import type { Booking, WaitlistEntry } from '../../types/booking.types';

const props = defineProps<{
  booking: Booking;
  offer?: WaitlistEntry | null;
  tenantSlug?: string;
  queueCount?: number;
  canManage?: boolean;
  /** El margen configurado permite ofrecer este turno a la cola. */
  canOfferWaitlist?: boolean;
  /** Margen mínimo configurado (minutos), para el texto explicativo. */
  minLeadMinutes?: number | null;
}>();

const emit = defineEmits<{
  offerSlot: [];
  assignFirst: [];
  approveOffer: [entry: WaitlistEntry];
  cancelOffer: [entry: WaitlistEntry];
  rotateOffer: [entry: WaitlistEntry];
  reopen: [];
  discardQueue: [];
}>();

const router = useRouter();
const notification = useNotification();
const { confirm } = useConfirm();

const isCancelled = computed(() => props.booking.status === 'cancelled');

const queueTotal = computed(() => props.queueCount ?? 0);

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

// --- Time remaining (30-min window from offer creation) ---
const offerCreatedAt = computed(() => {
  if (!props.offer?.offer_expires_at) return null;
  // offer_expires_at is now() + 30min, so created_at ≈ now() - epsilon
  // We'll compute remaining from current time to the expires_at
  return new Date(props.offer.offer_expires_at);
});

const timeRemainingMinutes = computed(() => {
  if (!offerCreatedAt.value) return 0;
  const now = new Date();
  const diff = offerCreatedAt.value.getTime() - now.getTime();
  const minutes = Math.max(0, Math.round(diff / 60000));
  return minutes;
});

// Format link for display (truncated)
const formatLink = computed(() => {
  const token = props.offer?.offer_token;
  if (!token || !props.tenantSlug) return '';
  return router.resolve({
    name: 'waitlist-accept',
    params: { slug: props.tenantSlug, token },
  }).href;
});

// WhatsApp href
const whatsappHref = computed(() => {
  const digits = props.offer?.customer_phone?.replace(/\D/g, '');
  if (!digits || !formatLink.value) return undefined;
  const text = `Hola ${props.offer?.customer_name ?? ''}, se liberó un turno. Confirma si aún lo quieres aquí aquí: ${formatLink.value}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
});

// Offer time display
const offerTime = computed(() => {
  const start = props.offer?.offered_slot_time?.slice(0, 5);
  const end = props.offer?.offered_slot_end?.slice(0, 5);
  if (!start) return '—';
  return end ? `${start} – ${end}` : start;
});

// Format date for display
const formatDate = (dateStr: string): string => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
};

const customerName = computed(() => props.offer?.customer_name?.trim() || 'la persona en la cola');

async function onApproveOffer() {
  if (!props.offer) return;
  const ok = await confirm(
    `Se confirmará la cita de ${customerName.value}. El empleado aprueba que el cliente asistirá; se cerrará la oferta y el horario quedará reservado.`,
    'Aprobar cita',
    { confirmText: 'Aprobar cita', cancelText: 'Cancelar' },
  );
  if (ok) emit('approveOffer', props.offer);
}

async function onRotateOffer() {
  if (!props.offer) return;
  const ok = await confirm(
    `Se cancela la oferta actual a ${customerName.value}. Si hay otra persona en la cola, el turno pasará a la siguiente; si no, el horario quedará disponible.`,
    'Pasar al siguiente',
    { confirmText: 'Pasar al siguiente', cancelText: 'Cancelar' },
  );
  if (ok) emit('rotateOffer', props.offer);
}

async function onCancelOffer() {
  if (!props.offer) return;
  const ok = await confirm(
    `Se anula la oferta enviada a ${customerName.value}. El horario quedará disponible y su solicitud vuelve a la cola; no se le confirmará este turno.`,
    'Cancelar oferta',
    { confirmText: 'Cancelar oferta', cancelText: 'Cancelar' },
  );
  if (ok) emit('cancelOffer', props.offer);
}

async function onReopen() {
  const ok = await confirm(
    'La cita cancelada vuelve a estado confirmado para su horario original. Cualquier oferta pendiente vuelve a la cola y los bloqueos automáticos se retiran. Si otra cita ya ocupó el horario, no se podrá reabrir.',
    'Reabrir cita',
    { confirmText: 'Reabrir cita', cancelText: 'Cancelar' },
  );
  if (ok) emit('reopen');
}

// Copy link to clipboard
async function copyLink() {
  if (!formatLink.value) return;
  try {
    await navigator.clipboard.writeText(formatLink.value);
    notification.success('Link copiado');
  } catch {
    notification.error('No se pudo copiar el link');
  }
}

// Watch timer tick
watch(timeRemainingMinutes, () => {
  // Could trigger a notification at certain thresholds if needed
  // For now, just updates the UI reactively
});
</script>

<style scoped>
.woc {
  --woc-line: rgb(var(--v-theme-on-surface), 0.12);
  --woc-accent: rgb(var(--v-theme-info));
  --woc-accent-soft: color-mix(in srgb, rgb(var(--v-theme-info)) 12%, transparent);
  --woc-accent-ring: color-mix(in srgb, rgb(var(--v-theme-info)) 30%, transparent);
  --woc-accent-border: color-mix(in srgb, rgb(var(--v-theme-info)) 28%, var(--woc-line));
  --woc-muted: rgb(var(--v-theme-on-surface), 0.58);
  --woc-info: rgb(var(--v-theme-info));
  --woc-warning: rgb(var(--v-theme-warning));
  --woc-error: rgb(var(--v-theme-error));

  padding: 16px 18px 14px;
  border: 1px solid var(--woc-line);
  border-radius: 18px;
  background: rgb(var(--v-theme-on-surface), 0.03);
  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}

.woc--pending {
  border-color: var(--woc-accent-border);
  background: rgb(var(--v-theme-surface));
  box-shadow: none;
}

.woc--cancelled {
  border-color: rgb(var(--v-theme-on-surface), 0.16);
  background: rgb(var(--v-theme-on-surface), 0.025);
}

.woc__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.woc__status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px 5px 8px;
  border: 1px solid var(--woc-accent-ring);
  border-radius: 999px;
  background: var(--woc-accent-soft);
  color: var(--woc-accent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.woc__status svg {
  flex: 0 0 auto;
}

.woc__timer-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border: 1px solid var(--woc-line);
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: var(--woc-accent);
  font-size: 10px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.woc__timer-chip svg {
  flex: 0 0 auto;
}

/* Body */
.woc__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Identity row (offered side) */
.woc__identity {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.woc__avatar {
  flex-shrink: 0;
  width: 46px;
  height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--woc-accent-ring);
  border-radius: 14px;
  background: var(--woc-accent-soft);
  color: var(--woc-accent);
}

.woc__details {
  flex: 1;
  min-width: 0;
}

.woc__customer-name {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.3;
  color: rgb(var(--v-theme-on-surface), 0.94);
  margin-bottom: 4px;
}

.woc__customer-name-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.woc__phone-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border: 1px solid var(--woc-line);
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  color: var(--woc-muted);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.woc__phone-tag svg {
  flex: 0 0 auto;
}

.woc__offer-time {
  font-size: 11px;
  color: var(--woc-muted);
  line-height: 1.4;
  letter-spacing: 0.01em;
}

.woc__copy {
  margin: 0;
  color: rgb(var(--v-theme-on-surface), 0.72);
  font-size: 12px;
  line-height: 1.55;
}

.woc__copy strong {
  color: rgb(var(--v-theme-on-surface), 0.9);
  font-weight: 700;
}

.woc__copy--blocked {
  color: var(--woc-muted);
}

/* Copy link */
.woc__link {
  margin-top: 4px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid var(--woc-line);
  font-size: 10px;
  overflow: hidden;
}

.woc__link-url {
  display: block;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  line-height: 1.45;
  word-break: break-all;
  color: var(--woc-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.woc__link-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

/* Expiry */
.woc__expiry {
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.4;
  color: var(--v-theme-on-surface, 0.5);
}

/* Actions */
.woc__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--woc-line);
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .woc {
    transition: none;
  }
  .woc__link-url {
    transition: none;
  }
}
</style>