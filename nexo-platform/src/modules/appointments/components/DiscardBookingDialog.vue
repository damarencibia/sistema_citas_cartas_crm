<template>
  <v-dialog
    :model-value="modelValue"
    max-width="560"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="dbd" rounded="xl">
      <div class="dbd__head">
        <div>
          <span class="dbd__kicker">Agenda</span>
          <h2 class="dbd__title">Descartar turno</h2>
          <p v-if="booking" class="dbd__meta">
            {{ booking.customer_name || 'Cliente' }} ·
            {{ booking.start_time?.slice(0, 5) }}–{{ booking.end_time?.slice(0, 5) }}
          </p>
        </div>
        <v-btn
          icon
          variant="text"
          aria-label="Cerrar"
          :disabled="processing"
          @click="close"
        >
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </div>

      <v-card-text class="dbd__body">
        <div v-if="loading" class="dbd__center">
          <v-progress-circular indeterminate color="primary" size="36" />
          <p class="dbd__hint">Buscando opciones para este turno…</p>
        </div>

        <template v-else-if="error">
          <v-alert type="error" variant="tonal" density="comfortable" class="mb-4">
            {{ error }}
          </v-alert>
          <div class="dbd__actions">
            <v-btn variant="text" :disabled="processing" @click="close">Cancelar</v-btn>
            <v-btn color="primary" variant="flat" :loading="loading" @click="load">Reintentar</v-btn>
          </div>
        </template>

        <template v-else-if="result">
          <div class="dbd__result">
            <span class="dbd__result-icon" :class="`dbd__result-icon--${resultTone}`">
              <v-icon size="26">{{ resultIcon }}</v-icon>
            </span>
            <h3 class="dbd__result-title">{{ resultTitle }}</h3>
            <p class="dbd__result-text">{{ result.message }}</p>
          </div>

          <v-card v-if="result.action === 'offer' && offerLink" variant="outlined" class="dbd__link">
            <span class="dbd__kicker">Link para el cliente</span>
            <p class="dbd__link-name">{{ result.customer_name }}</p>
            <p class="dbd__link-url">{{ offerLink }}</p>
            <div class="dbd__link-actions">
              <v-btn
                size="small"
                variant="flat"
                color="primary"
                prepend-icon="mdi-content-copy"
                @click="copyLink"
              >
                Copiar link
              </v-btn>
              <v-btn
                v-if="result.customer_phone"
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
                :href="offerLink"
                target="_blank"
                rel="noopener"
              >
                Abrir
              </v-btn>
            </div>
            <p class="dbd__link-expiry">
              Vence {{ expiryLabel }}. Si rechaza o vence, se ofrecerá al siguiente en la cola.
            </p>
          </v-card>

          <div class="dbd__actions">
            <v-btn color="primary" variant="flat" block @click="close">Listo</v-btn>
          </div>
        </template>

        <template v-else>
          <p class="dbd__lead">
            Elige qué hacer con el hueco. La cita quedará marcada como “No asistió”.
          </p>

          <div v-if="options && options.candidates_count > 0" class="dbd__queue-note">
            <v-icon size="16" aria-hidden="true">mdi-account-clock-outline</v-icon>
            {{ options.candidates_count }}
            {{ options.candidates_count === 1 ? 'persona espera' : 'personas esperan' }}
            este turno.
          </div>
          <div v-else class="dbd__queue-note dbd__queue-note--muted">
            <v-icon size="16" aria-hidden="true">mdi-account-off-outline</v-icon>
            No hay nadie en la cola para este turno.
          </div>

          <div v-if="options && !options.can_offer && options.candidates_count > 0" class="dbd__warn">
            <v-icon size="16" aria-hidden="true">mdi-clock-alert-outline</v-icon>
            Ya no queda tiempo suficiente para ofrecer este turno por link.
          </div>

          <div class="dbd__choices" role="radiogroup" aria-label="Opciones para el turno">
            <button
              v-if="options?.can_offer"
              type="button"
              class="dbd__choice"
              :class="{ 'dbd__choice--active': choice === 'offer' }"
              role="radio"
              :aria-checked="choice === 'offer'"
              @click="choice = 'offer'"
            >
              <v-icon size="22" aria-hidden="true">mdi-link-variant</v-icon>
              <span class="dbd__choice-copy">
                <strong>Enviar link a {{ options.first_customer_name }}</strong>
                <small>
                  Turno de {{ timeLabel(options.offer_start) }} a
                  {{ timeLabel(options.offer_end) }} · 30 min para confirmar
                </small>
              </span>
            </button>

            <button
              v-if="options?.can_offer"
              type="button"
              class="dbd__choice"
              :class="{ 'dbd__choice--active': choice === 'assign' }"
              role="radio"
              :aria-checked="choice === 'assign'"
              @click="choice = 'assign'"
            >
              <v-icon size="22" aria-hidden="true">mdi-account-check-outline</v-icon>
              <span class="dbd__choice-copy">
                <strong>Asignar directamente a {{ options.first_customer_name }}</strong>
                <small>Sin link: la cita se crea en este momento.</small>
              </span>
            </button>

            <button
              v-if="options?.can_keep_available"
              type="button"
              class="dbd__choice"
              :class="{ 'dbd__choice--active': choice === 'available' }"
              role="radio"
              :aria-checked="choice === 'available'"
              @click="choice = 'available'"
            >
              <v-icon size="22" aria-hidden="true">mdi-calendar-blank-outline</v-icon>
              <span class="dbd__choice-copy">
                <strong>Mantener disponible</strong>
                <small>El turno vuelve a aparecer para nuevas reservas.</small>
              </span>
            </button>

            <button
              type="button"
              class="dbd__choice"
              :class="{ 'dbd__choice--active': choice === 'closed' }"
              role="radio"
              :aria-checked="choice === 'closed'"
              @click="choice = 'closed'"
            >
              <v-icon size="22" aria-hidden="true">mdi-lock-outline</v-icon>
              <span class="dbd__choice-copy">
                <strong>Cerrar turno</strong>
                <small>El hueco no se ofrece a nadie.</small>
              </span>
            </button>
          </div>

          <div class="dbd__actions">
            <v-btn variant="text" :disabled="processing" @click="close">Cancelar</v-btn>
            <v-btn
              color="error"
              variant="flat"
              :loading="processing"
              :disabled="!choice"
              @click="confirm"
            >
              {{ confirmLabel }}
            </v-btn>
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useNotification } from '@/shared/composables/useNotification';
import { useBookingStore } from '../stores/booking.store';
import type { Booking, NoShowAction, NoShowOptions, NoShowResolution } from '../types/booking.types';

const props = defineProps<{
  modelValue: boolean;
  booking: Booking | null;
  tenantSlug?: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  resolved: [result: NoShowResolution];
}>();

const bookingStore = useBookingStore();
const notification = useNotification();
const router = useRouter();

const loading = ref(false);
const processing = ref(false);
const error = ref<string | null>(null);
const options = ref<NoShowOptions | null>(null);
const choice = ref<NoShowAction | null>(null);
const result = ref<NoShowResolution | null>(null);

const confirmLabels: Record<NoShowAction, string> = {
  offer: 'Descartar y enviar link',
  assign: 'Descartar y asignar',
  available: 'Descartar y liberar',
  closed: 'Descartar y cerrar',
};
const confirmLabel = computed(() =>
  choice.value ? confirmLabels[choice.value] : 'Confirmar',
);

const offerLink = computed(() => {
  if (!result.value?.offer_token || !props.tenantSlug) return '';
  return router.resolve({
    name: 'waitlist-accept',
    params: { slug: props.tenantSlug, token: result.value.offer_token },
  }).href;
});

const whatsappHref = computed(() => {
  const digits = result.value?.customer_phone?.replace(/\D/g, '');
  if (!digits || !offerLink.value) return undefined;
  const text = `Hola ${result.value?.customer_name ?? ''}, se liberó un turno. Confirma si aún lo quieres aquí: ${absoluteLink.value}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
});

const absoluteLink = computed(() => {
  if (!offerLink.value) return '';
  if (typeof window === 'undefined') return offerLink.value;
  return new URL(offerLink.value, window.location.origin).toString();
});

const expiryLabel = computed(() => {
  const iso = result.value?.offer_expires_at;
  if (!iso) return 'en 30 minutos';
  const date = new Date(iso);
  return date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
});

const resultTone = computed(() => {
  if (!result.value) return 'info';
  return result.value.action === 'closed' ? 'warning' : 'success';
});

const resultIcon = computed(() => {
  if (!result.value) return 'mdi-information-outline';
  if (result.value.action === 'offer') return 'mdi-link-variant';
  if (result.value.action === 'assign') return 'mdi-account-check-outline';
  if (result.value.action === 'closed') return 'mdi-lock-outline';
  return 'mdi-calendar-blank-outline';
});

const resultTitle = computed(() => {
  if (!result.value) return '';
  if (result.value.action === 'offer') return 'Link generado';
  if (result.value.action === 'assign') return 'Turno asignado';
  if (result.value.action === 'closed') return 'Turno cerrado';
  return 'Turno disponible';
});

function reset() {
  loading.value = false;
  processing.value = false;
  error.value = null;
  options.value = null;
  choice.value = null;
  result.value = null;
}

async function load() {
  if (!props.booking) return;
  loading.value = true;
  error.value = null;
  try {
    const found = await bookingStore.getNoShowOptions(props.booking.id);
    options.value = found;
    choice.value = found.can_offer
      ? 'offer'
      : found.can_keep_available
        ? 'available'
        : 'closed';
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No pudimos consultar el turno.';
  } finally {
    loading.value = false;
  }
}

async function confirm() {
  if (!props.booking || !choice.value || processing.value) return;
  processing.value = true;
  error.value = null;
  try {
    const resolution = await bookingStore.resolveNoShow(props.booking.id, choice.value);
    result.value = resolution;
    emit('resolved', resolution);
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No pudimos descartar el turno.';
  } finally {
    processing.value = false;
  }
}

async function copyLink() {
  if (!absoluteLink.value) return;
  try {
    await navigator.clipboard.writeText(absoluteLink.value);
    notification.success('Link copiado');
  } catch {
    notification.error('No se pudo copiar el link');
  }
}

function timeLabel(value: string | null): string {
  return value?.slice(0, 5) || '—';
}

function close() {
  if (processing.value) return;
  emit('update:modelValue', false);
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      reset();
      void load();
    }
  },
);

watch(
  () => props.booking?.id,
  () => {
    if (props.modelValue) {
      reset();
      void load();
    }
  },
);
</script>

<style scoped>
.dbd {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}

.dbd__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 8px;
}

.dbd__kicker {
  display: block;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.dbd__title {
  margin: 2px 0 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.dbd__meta {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.dbd__body {
  padding: 12px 22px 22px !important;
}

.dbd__center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 28px 0;
}

.dbd__hint {
  margin: 0;
  font-size: 13px;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.dbd__lead {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface), 0.72);
}

.dbd__queue-note,
.dbd__warn {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgb(var(--v-theme-info), 0.1);
  color: rgb(var(--v-theme-info));
  font-size: 12px;
  font-weight: 600;
}

.dbd__queue-note--muted {
  background: rgb(var(--v-theme-on-surface), 0.05);
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.dbd__warn {
  background: rgb(var(--v-theme-warning), 0.12);
  color: rgb(var(--v-theme-warning));
}

.dbd__choices {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 4px 0 18px;
}

.dbd__choice {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  width: 100%;
  padding: 12px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.14);
  border-radius: 12px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.12s ease,
    background-color 0.12s ease;
}

.dbd__choice:hover {
  border-color: rgb(var(--v-theme-on-surface), 0.3);
  background: rgb(var(--v-theme-on-surface), 0.03);
}

.dbd__choice--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.08);
}

.dbd__choice-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.dbd__choice-copy strong {
  font-size: 13px;
  line-height: 1.35;
  font-weight: 700;
}

.dbd__choice-copy small {
  font-size: 11.5px;
  line-height: 1.4;
  color: rgb(var(--v-theme-on-surface), 0.58);
}

.dbd__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

.dbd__result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
  padding: 8px 0 16px;
}

.dbd__result-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgb(var(--v-theme-success), 0.14);
  color: rgb(var(--v-theme-success));
}

.dbd__result-icon--warning {
  background: rgb(var(--v-theme-warning), 0.14);
  color: rgb(var(--v-theme-warning));
}

.dbd__result-title {
  margin: 2px 0 0;
  font-size: 18px;
  font-weight: 700;
}

.dbd__result-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface), 0.65);
}

.dbd__link {
  padding: 12px;
  margin-bottom: 14px;
}

.dbd__link-name {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 700;
}

.dbd__link-url {
  margin: 6px 0 10px;
  padding: 7px 9px;
  border-radius: 8px;
  background: rgb(var(--v-theme-on-surface), 0.05);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
  line-height: 1.5;
  word-break: break-all;
  color: rgb(var(--v-theme-on-surface), 0.7);
}

.dbd__link-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.dbd__link-expiry {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.45;
  color: rgb(var(--v-theme-on-surface), 0.55);
}
</style>
