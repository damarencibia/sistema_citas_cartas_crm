<template>
  <div class="details-step">
    <div class="details-recap">
      <div class="details-recap__copy">
        <span class="details-recap__service">{{ service.name }}</span>
        <span class="details-recap__meta">
          <v-icon size="14">mdi-calendar-outline</v-icon>
          {{ dateLabel }}
        </span>
        <span class="details-recap__meta">
          <v-icon size="14">mdi-clock-outline</v-icon>
          {{ waitlistMode ? waitlistLabel : timeLabel }}
        </span>
        <span class="details-recap__meta">
          <v-icon size="14">mdi-account-outline</v-icon>
          {{ employeeName }}
        </span>
      </div>
      <span class="details-recap__price portal-display">
        {{ formatMoney(service.price, service.currency) }}
      </span>
    </div>

    <v-alert
      v-if="waitlistMode"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-4"
      icon="mdi-clock-outline"
    >
      Estás pidiendo un lugar en la lista de espera. Te avisaremos si alguno de los horarios
      elegidos se libera.
    </v-alert>
    <v-alert
      v-else-if="service.requires_approval"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-4"
      icon="mdi-shield-check-outline"
    >
      Este servicio requiere que el negocio confirme tu cita. Te avisaremos en cuanto la
      revise.
    </v-alert>

    <v-form @submit.prevent>
      <v-text-field
        v-model="phone"
        label="Teléfono *"
        prepend-inner-icon="mdi-phone-outline"
        type="tel"
        autocomplete="tel"
        :rules="[rules.required, rules.phone]"
        class="mb-3"
      />
      <v-text-field
        v-model="name"
        label="Nombre completo *"
        prepend-inner-icon="mdi-account-outline"
        autocomplete="name"
        :rules="[rules.required]"
        class="mb-3"
      />
      <v-text-field
        v-model="email"
        label="Email *"
        prepend-inner-icon="mdi-email-outline"
        type="email"
        autocomplete="email"
        :rules="[rules.required, rules.email]"
        hint="Lo usamos para enviarte la confirmación y el enlace de tus reservas."
        persistent-hint
        class="mb-5"
      />

      <v-textarea
        v-model="notes"
        label="¿Algo que debamos saber? (opcional)"
        prepend-inner-icon="mdi-note-outline"
        rows="2"
        auto-grow
        class="mb-2"
      />

      <v-checkbox
        v-if="!waitlistMode"
        v-model="consent"
        color="primary"
        density="compact"
        hide-details
        class="mt-1"
      >
        <template #label>
          <span class="text-caption">
            Quiero recibir la confirmación y el recordatorio de mi cita por WhatsApp.
          </span>
        </template>
      </v-checkbox>
      <p v-else class="details-waitlist-note">
        <v-icon size="15">mdi-email-check-outline</v-icon>
        Te escribiremos a {{ email || 'tu email' }} cuando se libere un horario.
      </p>
    </v-form>

    <p v-if="!valid" class="details-hint">
      Completa nombre, email y teléfono válidos para continuar.
    </p>

    <div class="details-business">
      <div v-if="businessAddress" class="details-business__line">
        <v-icon size="16" color="primary">mdi-map-marker-outline</v-icon>
        <a :href="mapsUrl" target="_blank" rel="noopener">{{ businessAddress }}</a>
      </div>
      <div v-if="businessPhone" class="details-business__line">
        <v-icon size="16" color="primary">mdi-phone-outline</v-icon>
        <a :href="`tel:${businessPhone}`">{{ businessPhone }}</a>
      </div>
      <p class="details-policy">
        Si necesitas cambiar o cancelar tu cita, avisa con antelación a
        {{ businessName || 'el negocio' }}. Tus datos solo se usan para gestionar esta reserva.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Service } from '../../types/service.types';
import { formatMoney, formatTime } from '../../utils/booking-date';

const props = defineProps<{
  service: Service;
  employeeName: string;
  dateLabel: string;
  timeLabel: string;
  waitlistMode: boolean;
  waitlistTimes: string[];
  businessName?: string;
  businessAddress?: string;
  businessPhone?: string;
  valid: boolean;
}>();

const name = defineModel<string>('name', { required: true });
const email = defineModel<string>('email', { required: true });
const phone = defineModel<string>('phone', { required: true });
const notes = defineModel<string>('notes', { required: true });
const consent = defineModel<boolean>('consent', { required: true });

const waitlistLabel = computed(() =>
  props.waitlistTimes.map((time) => formatTime(time)).join(', '),
);

const mapsUrl = computed(() =>
  props.businessAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(props.businessAddress)}`
    : '',
);

const rules = {
  required: (value: string) => !!value?.trim() || 'Campo requerido',
  email: (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || 'Email inválido',
  phone: (value: string) =>
    /^\+?[\d\s\-()]{7,15}$/.test(value) || 'Teléfono inválido',
};
</script>

<style scoped>
.details-recap {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 16px;
  margin-bottom: 18px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 14px;
  background: rgb(var(--v-theme-surface-variant), 0.3);
}

.details-recap__copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.details-recap__service {
  font-size: 15px;
  font-weight: 700;
}

.details-recap__meta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.65);
}

.details-recap__price {
  font-size: 1.1rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.details-hint {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.details-waitlist-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0 0;
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.65);
}

.details-business {
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px solid rgb(var(--v-border));
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.details-business__line {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.68);
}

.details-business__line a {
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.details-business__line a:hover {
  color: rgb(var(--v-theme-primary));
}

.details-policy {
  margin: 6px 0 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface), 0.55);
}
</style>
