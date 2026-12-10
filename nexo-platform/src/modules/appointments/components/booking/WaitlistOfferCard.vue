<template>
  <section v-if="offer || isCancelled" class="woc" :class="{ 'woc--pending': !!offer }">
    <div class="woc__head">
      <span class="woc__status">
        <v-icon size="15" aria-hidden="true">{{ offer ? 'mdi-clock-alert-outline' : 'mdi-lock-open-variant-outline' }}</v-icon>
        {{ offer ? 'Esperando confirmación del cliente' : 'Turno cancelado' }}
      </span>
      <span v-if="offer" class="woc__chip">Link activo</span>
    </div>

    <template v-if="offer">
      <p class="woc__copy">
        Se envió una oferta a <strong>{{ offer.customer_name }}</strong> para el turno de
        <strong>{{ offerTime }}</strong>. Si rechaza o el link vence, se ofrecerá al siguiente en
        la cola.
      </p>

      <div v-if="link" class="woc__link">
        <span class="woc__link-url">{{ link }}</span>
        <div class="woc__link-actions">
          <v-btn
            size="small"
            variant="flat"
            color="primary"
            prepend-icon="mdi-content-copy"
            @click="copyLink"
          >
            Copiar
          </v-btn>
          <v-btn
            v-if="offer.customer_phone"
            size="small"
            variant="tonal"
            color="success"
            prepend-icon="mdi-whatsapp"
            :href="whatsappHref"
            target="_blank"
            rel="noopener"
          >
            WhatsApp
          </v-btn>
          <v-btn
            size="small"
            variant="text"
            prepend-icon="mdi-open-in-new"
            :href="link"
            target="_blank"
            rel="noopener"
          >
            Abrir
          </v-btn>
        </div>
      </div>

      <p class="woc__expiry">Vence {{ expiryLabel }}.</p>
    </template>

    <template v-else>
      <p class="woc__copy">
        La cita fue cancelada y el horario está libre.
        <template v-if="queueTotal > 0">
          Hay {{ queueTotal }} {{ queueTotal === 1 ? 'persona' : 'personas' }} en la cola para
          este turno.
        </template>
        <template v-else> No hay nadie en la cola para este turno. </template>
      </p>
    </template>

    <div v-if="canManage" class="woc__actions">
      <template v-if="offer">
        <v-btn
          size="small"
          variant="tonal"
          color="info"
          prepend-icon="mdi-skip-next-outline"
          @click="emit('rotateOffer', offer)"
        >
          Pasar al siguiente
        </v-btn>
        <v-btn
          size="small"
          variant="text"
          color="warning"
          prepend-icon="mdi-link-off"
          @click="emit('cancelOffer', offer)"
        >
          Cancelar oferta
        </v-btn>
      </template>

      <template v-else>
        <v-btn
          v-if="queueTotal > 0"
          size="small"
          variant="flat"
          color="primary"
          prepend-icon="mdi-link-variant"
          @click="emit('offerSlot')"
        >
          Enviar link al primero
        </v-btn>
        <v-btn
          v-if="queueTotal > 0"
          size="small"
          variant="tonal"
          color="info"
          prepend-icon="mdi-account-check-outline"
          @click="emit('assignFirst')"
        >
          Asignar al primero
        </v-btn>
      </template>

      <v-btn
        v-if="isCancelled"
        size="small"
        variant="text"
        prepend-icon="mdi-undo-variant"
        @click="emit('reopen')"
      >
        Reabrir cita
      </v-btn>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useNotification } from '@/shared/composables/useNotification';
import type { Booking, WaitlistEntry } from '../../types/booking.types';

const props = defineProps<{
  booking: Booking;
  offer?: WaitlistEntry | null;
  tenantSlug?: string;
  queueCount?: number;
  canManage?: boolean;
}>();

const emit = defineEmits<{
  offerSlot: [];
  assignFirst: [];
  cancelOffer: [entry: WaitlistEntry];
  rotateOffer: [entry: WaitlistEntry];
  reopen: [];
}>();

const router = useRouter();
const notification = useNotification();

const isCancelled = computed(() => props.booking.status === 'cancelled');
const queueTotal = computed(() => props.queueCount ?? 0);

const offerTime = computed(() => {
  const start = props.offer?.offered_slot_time?.slice(0, 5);
  const end = props.offer?.offered_slot_end?.slice(0, 5);
  if (!start) return '—';
  return end ? `${start} – ${end}` : start;
});

const link = computed(() => {
  const token = props.offer?.offer_token;
  if (!token || !props.tenantSlug) return '';
  return router.resolve({
    name: 'waitlist-accept',
    params: { slug: props.tenantSlug, token },
  }).href;
});

const absoluteLink = computed(() => {
  if (!link.value) return '';
  if (typeof window === 'undefined') return link.value;
  return new URL(link.value, window.location.origin).toString();
});

const whatsappHref = computed(() => {
  const digits = props.offer?.customer_phone?.replace(/\D/g, '');
  if (!digits || !absoluteLink.value) return undefined;
  const text = `Hola ${props.offer?.customer_name ?? ''}, se liberó un turno. Confirma si aún lo quieres aquí: ${absoluteLink.value}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
});

const expiryLabel = computed(() => {
  const iso = props.offer?.offer_expires_at;
  if (!iso) return 'pronto';
  return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
});

async function copyLink() {
  if (!absoluteLink.value) return;
  try {
    await navigator.clipboard.writeText(absoluteLink.value);
    notification.success('Link copiado');
  } catch {
    notification.error('No se pudo copiar el link');
  }
}
</script>

<style scoped>
.woc {
  --woc-line: rgb(var(--v-theme-on-surface), 0.14);
  padding: 13px 14px;
  border: 1px solid var(--woc-line);
  border-radius: 14px;
  background: rgb(var(--v-theme-on-surface), 0.035);
}

.woc--pending {
  border-color: rgb(var(--v-theme-info), 0.35);
  background: rgb(var(--v-theme-info), 0.08);
}

.woc__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.woc__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-info));
}

.woc__chip {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgb(var(--v-theme-info), 0.16);
  color: rgb(var(--v-theme-info));
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.woc__copy {
  margin: 8px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface), 0.72);
}

.woc__link {
  margin-top: 10px;
  padding: 8px 9px;
  border-radius: 9px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid var(--woc-line);
}

.woc__link-url {
  display: block;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  line-height: 1.45;
  word-break: break-all;
  color: rgb(var(--v-theme-on-surface), 0.62);
}

.woc__link-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.woc__expiry {
  margin: 7px 0 0;
  font-size: 11px;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.woc__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 11px;
}
</style>
