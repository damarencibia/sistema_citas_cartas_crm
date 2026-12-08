<template>
  <div class="public-layout">
    <v-container class="py-8" max-width="520">
      <div v-if="loading" class="text-center pa-8">
        <v-progress-circular indeterminate color="primary" size="48" />
        <p class="text-body-2 text-medium-emphasis mt-4">Verificando disponibilidad...</p>
      </div>

      <template v-else-if="error">
        <div class="text-center pa-8">
          <v-icon size="64" color="error">mdi-alert-circle-outline</v-icon>
          <h2 class="text-h6 font-weight-bold mt-4">Oferta no disponible</h2>
          <p class="text-body-2 text-medium-emphasis mt-2">{{ error }}</p>
          <v-btn color="primary" variant="flat" class="mt-6" @click="goToBooking">
            Reservar una cita
          </v-btn>
        </div>
      </template>

      <template v-else-if="declined">
        <div class="text-center pa-8">
          <v-icon size="64" color="info">mdi-check-circle-outline</v-icon>
          <h2 class="text-h6 font-weight-bold mt-4">Oferta rechazada</h2>
          <p class="text-body-2 text-medium-emphasis mt-2">
            {{ declinedMessage }}
          </p>
          <v-btn color="primary" variant="flat" class="mt-6" @click="goToBooking">
            Reservar una cita
          </v-btn>
        </div>
      </template>

      <template v-else-if="accepted">
        <div class="text-center pa-8">
          <v-icon size="64" color="success">mdi-check-circle-outline</v-icon>
          <h2 class="text-h6 font-weight-bold mt-4">¡Reserva confirmada!</h2>
          <p class="text-body-2 text-medium-emphasis mt-2">
            Tu cita ha sido reservada exitosamente. Recibirás un email de confirmación.
          </p>
          <v-card v-if="summary" variant="outlined" class="mt-4 pa-4">
            <div class="d-flex flex-column ga-2">
              <div class="d-flex justify-space-between">
                <span class="text-body-2 text-medium-emphasis">Servicio</span>
                <span class="text-body-2 font-weight-medium">{{ summary.service_name }}</span>
              </div>
              <v-divider />
              <div class="d-flex justify-space-between">
                <span class="text-body-2 text-medium-emphasis">Fecha</span>
                <span class="text-body-2 font-weight-medium">{{
                  formatDate(summary.offered_slot_date)
                }}</span>
              </div>
              <v-divider />
              <div class="d-flex justify-space-between">
                <span class="text-body-2 text-medium-emphasis">Hora</span>
                <span class="text-body-2 font-weight-medium">{{ timeLabel }}</span>
              </div>
            </div>
          </v-card>
          <v-btn color="primary" variant="flat" class="mt-6" @click="goToBooking">
            Reservar otra cita
          </v-btn>
        </div>
      </template>

      <template v-else-if="summary">
        <div class="text-center mb-6">
          <v-icon size="48" color="primary">mdi-clock-alert-outline</v-icon>
          <h1 class="text-h5 font-weight-bold mt-2">Espacio disponible</h1>
          <p class="text-body-2 text-medium-emphasis mt-1">
            Tienes un tiempo limitado para confirmar
          </p>
        </div>

        <v-card variant="outlined" class="mb-4">
          <v-card-text class="pa-5">
            <div class="d-flex flex-column ga-3">
              <div class="d-flex justify-space-between align-center">
                <span class="text-body-2 text-medium-emphasis">Servicio</span>
                <div class="text-right">
                  <span class="text-body-2 font-weight-medium">{{ summary.service_name }}</span>
                  <span v-if="summary.service_duration" class="text-caption text-medium-emphasis d-block">
                    {{ summary.service_duration }} min
                  </span>
                </div>
              </div>
              <v-divider />
              <div class="d-flex justify-space-between align-center">
                <span class="text-body-2 text-medium-emphasis">Profesional</span>
                <span v-if="summary.employee_name" class="text-body-2 font-weight-medium">
                  {{ summary.employee_name }}
                </span>
                <span v-else class="text-body-2 text-medium-emphasis">Cualquier disponible</span>
              </div>
              <v-divider />
              <div class="d-flex justify-space-between align-center">
                <span class="text-body-2 text-medium-emphasis">Fecha</span>
                <span class="text-body-2 font-weight-medium">{{
                  formatDate(summary.offered_slot_date)
                }}</span>
              </div>
              <v-divider />
              <div class="d-flex justify-space-between align-center">
                <span class="text-body-2 text-medium-emphasis">Hora</span>
                <span class="text-body-2 font-weight-medium">{{ timeLabel }}</span>
              </div>
              <template v-if="priceLabel">
                <v-divider />
                <div class="d-flex justify-space-between align-center">
                  <span class="text-body-2 text-medium-emphasis">Precio</span>
                  <span class="text-body-2 font-weight-medium">{{ priceLabel }}</span>
                </div>
              </template>
            </div>
          </v-card-text>
        </v-card>

        <v-card variant="tonal" :color="urgencyColor" class="mb-5 text-center pa-4">
          <div class="text-h4 font-weight-bold">
            {{ minutesLeft }}:{{ secondsLeft.toString().padStart(2, '0') }}
          </div>
          <div class="text-body-2">minutos restantes para confirmar</div>
        </v-card>

        <v-alert
          v-if="actionError"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
        >
          {{ actionError }}
        </v-alert>

        <v-card variant="outlined" class="mb-4">
          <v-card-text class="pa-5">
            <p class="text-subtitle-2 font-weight-bold mb-3">Tus datos de contacto</p>
            <v-text-field
              v-model="form.name"
              label="Nombre completo"
              variant="outlined"
              density="comfortable"
              class="mb-2"
              :disabled="processing || expired"
            />
            <v-text-field
              v-model="form.phone"
              label="Teléfono"
              variant="outlined"
              density="comfortable"
              class="mb-2"
              :disabled="processing || expired"
            />
            <v-text-field
              v-model="form.email"
              label="Email"
              type="email"
              variant="outlined"
              density="comfortable"
              :disabled="processing || expired"
            />
            <p class="text-caption text-medium-emphasis mt-2">
              Puedes corregir tus datos antes de confirmar. Los usaremos para tu cita.
            </p>
          </v-card-text>
        </v-card>

        <v-btn
          block
          color="success"
          size="large"
          variant="flat"
          :loading="processing"
          :disabled="processing || expired || !canAccept"
          class="mb-3"
          @click="onAccept"
        >
          Confirmar reserva
        </v-btn>
        <v-btn
          block
          color="grey"
          size="large"
          variant="outlined"
          :disabled="processing || expired"
          @click="onDecline"
        >
          No me interesa
        </v-btn>
      </template>
    </v-container>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useBookingStore } from '../stores/booking.store';
import { useTenantStore } from '@/shared/stores/tenant.store';
import type { WaitlistOfferSummary } from '../types/booking.types';

const route = useRoute();
const router = useRouter();
const bookingStore = useBookingStore();
const tenantStore = useTenantStore();

const loading = ref(true);
const processing = ref(false);
const error = ref<string | null>(null);
const actionError = ref<string | null>(null);
const summary = ref<WaitlistOfferSummary | null>(null);
const accepted = ref(false);
const declined = ref(false);
const declinedMessage = ref('Has rechazado esta oferta.');
const expired = ref(false);
const remainingSeconds = ref(0);
const form = reactive({
  name: '',
  phone: '',
  email: '',
});

let countdownTimer: ReturnType<typeof setInterval> | null = null;

const minutesLeft = computed(() => Math.floor(Math.max(0, remainingSeconds.value) / 60));
const secondsLeft = computed(() => Math.max(0, remainingSeconds.value) % 60);
const canAccept = computed(() => form.name.trim().length > 1);

const urgencyColor = computed(() => {
  if (remainingSeconds.value <= 60) return 'error';
  if (remainingSeconds.value <= 300) return 'warning';
  return 'info';
});

const timeLabel = computed(() => {
  const start = summary.value?.offered_slot_time?.slice(0, 5);
  const end = summary.value?.offered_slot_end?.slice(0, 5);
  if (!start) return '—';
  return end ? `${start} – ${end}` : start;
});

const priceLabel = computed(() => {
  const price = summary.value?.service_price;
  if (price === null || price === undefined) return '';
  const currency = summary.value?.service_currency || 'MXN';
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(price);
  } catch {
    return `${price} ${currency}`;
  }
});

onMounted(async () => {
  const slug = route.params.slug as string;
  const token = route.params.token as string;
  const isDecline = route.name === 'waitlist-decline';

  await tenantStore.fetchTenantBySlug(slug).catch(() => {
    // La oferta trae sus propios datos del negocio; no bloquea el link.
  });

  let found: WaitlistOfferSummary | null = null;
  try {
    found = await bookingStore.getWaitlistOfferByToken(token);
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No pudimos consultar la oferta.';
    loading.value = false;
    return;
  }

  if (!found) {
    error.value = 'Esta oferta no existe o ya fue procesada.';
    loading.value = false;
    return;
  }

  summary.value = found;
  form.name = found.customer_name ?? '';
  form.phone = found.customer_phone ?? '';
  form.email = found.customer_email ?? '';

  if (found.status === 'converted') {
    accepted.value = true;
    loading.value = false;
    return;
  }

  if (found.status !== 'notified' || !found.offer_expires_at) {
    error.value = getInactiveMessage(found.status);
    loading.value = false;
    return;
  }

  const expiresAt = new Date(found.offer_expires_at).getTime();
  const now = Date.now();
  if (expiresAt <= now) {
    error.value = 'Esta oferta ha expirado.';
    expired.value = true;
    loading.value = false;
    return;
  }

  if (isDecline) {
    loading.value = false;
    await onDecline();
    return;
  }

  remainingSeconds.value = Math.floor((expiresAt - now) / 1000);
  loading.value = false;

  countdownTimer = setInterval(() => {
    remainingSeconds.value--;
    if (remainingSeconds.value <= 0) {
      expired.value = true;
      error.value = 'Esta oferta ha expirado.';
      if (countdownTimer) clearInterval(countdownTimer);
    }
  }, 1000);
});

onUnmounted(() => {
  if (countdownTimer) clearInterval(countdownTimer);
});

function getInactiveMessage(status: string): string {
  const messages: Record<string, string> = {
    waiting: 'Esta oferta aún no está activa.',
    expired: 'Esta oferta ha expirado y ya no está disponible.',
    cancelled: 'Esta oferta fue cancelada.',
    converted: 'Esta oferta ya fue canjeada.',
  };
  return messages[status] ?? 'Esta oferta no está disponible.';
}

async function onAccept() {
  const token = route.params.token as string;
  if (!token || processing.value || !canAccept.value) return;
  processing.value = true;
  actionError.value = null;
  try {
    const result = await bookingStore.acceptWaitlistOffer(token, {
      customer_name: form.name.trim(),
      customer_phone: form.phone.trim(),
      customer_email: form.email.trim(),
    });
    if (result.error) {
      actionError.value = result.error;
    } else if (result.booking_id) {
      accepted.value = true;
      if (countdownTimer) clearInterval(countdownTimer);
    } else {
      actionError.value = 'No pudimos confirmar la reserva. Intenta de nuevo.';
    }
  } catch (e: unknown) {
    actionError.value = e instanceof Error ? e.message : 'Error al procesar la reserva.';
  } finally {
    processing.value = false;
  }
}

async function onDecline() {
  const token = route.params.token as string;
  if (!token || processing.value) return;
  processing.value = true;
  actionError.value = null;
  try {
    const result = await bookingStore.declineWaitlistOffer(token);
    if (result.error) {
      actionError.value = result.error;
      return;
    }
    declinedMessage.value = result.rotated
      ? 'La siguiente persona en la fila será notificada.'
      : 'El turno quedó disponible para otra persona.';
    declined.value = true;
    if (countdownTimer) clearInterval(countdownTimer);
  } catch (e: unknown) {
    actionError.value = e instanceof Error ? e.message : 'Error al procesar.';
  } finally {
    processing.value = false;
  }
}

function goToBooking() {
  const slug = route.params.slug as string;
  router.push({ name: 'public-booking', params: { slug } });
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('es-MX', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
</script>

<style scoped>
.public-layout {
  min-height: 100vh;
  background:
    radial-gradient(80% 60% at 12% 0%, rgba(var(--v-theme-primary), 0.1), transparent 60%),
    rgb(var(--v-theme-background));
}
</style>
