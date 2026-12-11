<template>
  <section
    v-if="offer || isCancelled"
    class="woc"
    :class="{ 'woc--pending': !!offer, 'woc--cancelled': isCancelled && !offer }"
  >
    <div class="woc__head">
      <span class="woc__status">
        <v-icon :size="15" aria-hidden="true">
          {{ offer ? 'mdi-clock-alert-outline' : 'mdi-lock-open-variant-outline' }}
        </v-icon>
        {{ offer ? 'Esperando confirmación' : 'Turno cancelado' }}
      </span>

      <template v-if="offer">
        <span
          v-if="offer.offer_expires_at"
          class="woc__timer-chip"
          :aria-label="`Oferta vence ${formatTimeRemaining(offer.offer_expires_at)}`"
        >
          <v-icon size="12" aria-hidden="true">mdi-clock-outline</v-icon>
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
          <div class="woc__avatar">
            <v-icon size="20" aria-hidden="true">
              {{ offer.customer_name ? 'mdi-account' : 'mdi-account-remove' }}
            </v-icon>
          </div>
          <div class="woc__details">
            <div class="woc__customer-name">
              {{ offer.customer_name || 'Sin nombre' }}
              <span v-if="offer.customer_phone" class="woc__phone-tag">📞 {{ offer.customer_phone }}</span>
            </div>
            <div class="woc__offer-time">
              <span v-if="offer.offered_slot_date && offer.offered_slot_time">
                {{ formatDate(offer.offered_slot_date)}} {{ offer.offered_slot_time.slice(0, 5) }}
              </span>
              <span v-else>—</span>
            </div>
          </div>
        </div>

        <p class="woc__copy">
          Se envió una oferta a <strong>{{ offer.customer_name }}</strong> para el turno de
          <strong>{{ offerTime }}</strong>. Si rechaza o el link vence, se ofrecerá al siguiente en
          la cola.
        </p>

        <div v-if="formatLink" class="woc__link">
          <span class="woc__link-url">{{ formatLink }}</span>
          <div class="woc__link-actions">
            <v-btn
              size="small"
              variant="flat"
              color="primary"
              :prepend-icon=" 'mdi-content-copy' "
              @click="copyLink"
            >
              Copiar
            </v-btn>
            <v-btn
              v-if="offer.customer_phone"
              size="small"
              variant="tonal"
              color="success"
              :prepend-icon=" 'mdi-whatsapp' "
              :href="whatsappHref"
              target="_blank"
              rel="noopener"
            >
              WhatsApp
            </v-btn>
            <v-btn
              size="small"
              variant="text"
              :prepend-icon=" 'mdi-open-in-new' "
              :href="formatLink"
              target="_blank"
              rel="noopener"
            >
              Abrir
            </v-btn>
          </div>
        </div>

        <p class="woc__expiry">
          <span v-if="timeRemainingMinutes > 0">Vence en {{ timeRemainingMinutes }} min</span>
          <span v-else-if="isCancelled">El horario quedó libre.</span>
          <span v-else>Vencida</span>
        </p>
      </template>

      <template v-else>
        <p class="woc__copy">
          La cita fue cancelada y el horario está libre.
          <template v-if="queueTotal > 0">
            Hay {{ queueTotal }} {{ queueTotal === 1 ? 'persona' : 'personas' }} en la cola para este turno.
          </template>
          <template v-else>No hay nadie en la cola para este turno.</template>
        </p>
        <p v-if="offerBlocked" class="woc__copy woc__copy--blocked">
          Ya no hay margen para ofrecer este turno a la cola
          <template v-if="marginLabel"> (mínimo {{ marginLabel }} antes del inicio)</template>.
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
          variant="tonal"
          color="info"
          :prepend-icon=" 'mdi-skip-next-outline' "
          :disabled="offerBlocked"
          @click="emit('rotateOffer', offer)"
        >
          Pasar al siguiente
        </v-btn>
        <v-btn
          size="small"
          variant="text"
          color="warning"
          :prepend-icon=" 'mdi-link-off' "
          @click="emit('cancelOffer', offer)"
        >
          Cancelar oferta
        </v-btn>
      </template>

      <template v-else>
        <v-btn
          v-if="queueTotal > 0 && !offerBlocked"
          size="small"
          variant="flat"
          color="primary"
          :prepend-icon=" 'mdi-link-variant' "
          @click="emit('offerSlot')"
        >
          Enviar link al primero
        </v-btn>
        <v-btn
          v-if="queueTotal > 0 && !offerBlocked"
          size="small"
          variant="tonal"
          color="info"
          :prepend-icon=" 'mdi-account-check-outline' "
          @click="emit('assignFirst')"
        >
          Asignar al primero
        </v-btn>
      </template>

      <v-btn
        v-if="queueTotal > 0"
        size="small"
        variant="text"
        color="error"
        prepend-icon="mdi-close-circle-outline"
        @click="emit('discardQueue')"
      >
        Descartar cola
      </v-btn>

      <v-btn
        v-if="isCancelled"
        size="small"
        variant="text"
        :prepend-icon=" 'mdi-undo-variant' "
        @click="emit('reopen')"
      >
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
  cancelOffer: [entry: WaitlistEntry];
  rotateOffer: [entry: WaitlistEntry];
  reopen: [];
  discardQueue: [];
}>();

const router = useRouter();
const notification = useNotification();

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
  --woc-line: rgb(var(--v-theme-on-surface), 0.14);
  --woc-info: rgb(var(--v-theme-info));
  --woc-warning: rgb(var(--v-theme-warning));
  --woc-error: rgb(var(--v-theme-error));

  padding: 16px 18px;
  border: 1px solid var(--woc-line);
  border-radius: 16px;
  background: rgb(var(--v-theme-on-surface), 0.03);
  transition: background 0.2s, border-color 0.2s;
}

.woc--pending {
  border-color: var(--woc-info);
  background: rgb(var(--v-theme-on-surface), 0.07);
}

.woc--cancelled {
  border-color: var(--v-theme-on-surface, var(--v-theme-error));
  background: rgb(var(--v-theme-on-surface), 0.025);
}

.woc__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.woc__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--woc-info);
}

.woc__status .mdi {
  font-size: 13px;
}

.woc__timer-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  color: var(--woc-info);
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
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  flex-shrink: 0;
}

.woc__avatar v-icon {
  color: var(--v-theme-on-surface, var(--v-theme-primary));
  font-size: 20px;
}

.woc__details {
  flex: 1;
  min-width: 0;
}

.woc__customer-name {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--v-theme-on-surface, var(--v-theme-primary));
  margin-bottom: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.woc__customer-name span {
  font-size: 10px;
  font-weight: 400;
  color: var(--v-theme-on-surface, 0.5);
  margin-left: 4px;
}

.woc__offer-time {
  font-size: 11px;
  color: var(--v-theme-on-surface, 0.45);
  line-height: 1.4;
}

/* Copy link */
.woc__link {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 10px;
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
  color: var(--v-theme-on-surface, 0.55);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 220px;
}

.woc__link-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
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
  margin-top: 12px;
  padding-top: 10px;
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