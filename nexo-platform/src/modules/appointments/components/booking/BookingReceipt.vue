<template>
  <aside class="receipt" aria-label="Resumen de tu cita">
    <div class="receipt__brand">
      <v-avatar v-if="tenant?.logo_url" :image="tenant.logo_url" size="36" />
      <v-avatar v-else color="primary" size="36">
        <span class="text-white text-body-2 font-weight-bold">
          {{ (tenant?.name || 'N')[0] }}
        </span>
      </v-avatar>
      <div class="receipt__brand-copy">
        <strong>{{ tenant?.name }}</strong>
        <small>Reserva en línea</small>
      </div>
    </div>

    <div class="receipt__rows">
      <button
        type="button"
        class="receipt__row"
        :disabled="!service"
        @click="emit('edit', 1)"
      >
        <v-icon size="18" class="receipt__icon">mdi-spa-outline</v-icon>
        <span class="receipt__copy">
          <small>Servicio</small>
          <strong>{{ service?.name || 'Por elegir' }}</strong>
        </span>
        <v-icon size="15" class="receipt__edit">mdi-pencil-outline</v-icon>
      </button>

      <button
        type="button"
        class="receipt__row"
        :disabled="!service"
        @click="emit('edit', 2)"
      >
        <v-icon size="18" class="receipt__icon">mdi-account-outline</v-icon>
        <span class="receipt__copy">
          <small>Especialista</small>
          <strong>{{ employeeName || 'Por elegir' }}</strong>
        </span>
        <v-icon size="15" class="receipt__edit">mdi-pencil-outline</v-icon>
      </button>

      <button
        type="button"
        class="receipt__row"
        :disabled="!service"
        @click="emit('edit', 2)"
      >
        <v-icon size="18" class="receipt__icon">mdi-calendar-outline</v-icon>
        <span class="receipt__copy">
          <small>Fecha</small>
          <strong>{{ dateLabel || 'Por elegir' }}</strong>
        </span>
        <v-icon size="15" class="receipt__edit">mdi-pencil-outline</v-icon>
      </button>

      <button
        type="button"
        class="receipt__row"
        :disabled="!service"
        @click="emit('edit', 2)"
      >
        <v-icon size="18" class="receipt__icon">mdi-clock-outline</v-icon>
        <span class="receipt__copy">
          <small>{{ waitlistTimes.length ? 'Lista de espera' : 'Hora' }}</small>
          <strong>
            {{
              waitlistTimes.length
                ? waitlistTimes.map((time) => formatTime(time)).join(', ')
                : timeLabel || 'Por elegir'
            }}
          </strong>
        </span>
        <v-icon size="15" class="receipt__edit">mdi-pencil-outline</v-icon>
      </button>
    </div>

    <div v-if="service" class="receipt__total">
      <span>
        Total
        <small>{{ service.duration_minutes }} min</small>
      </span>
      <strong class="portal-display">{{ totalLabel }}</strong>
    </div>

    <p v-if="requiresApproval" class="receipt__note">
      <v-icon size="14">mdi-clock-alert-outline</v-icon>
      Sujeto a aprobación del negocio
    </p>

    <div v-if="tenant?.address" class="receipt__business">
      <v-icon size="15">mdi-map-marker-outline</v-icon>
      <span>{{ tenant.address }}</span>
    </div>

    <p class="receipt__secure">
      <v-icon size="14">mdi-lock-outline</v-icon>
      Tus datos están seguros
    </p>
  </aside>
</template>

<script setup lang="ts">
import type { Tenant } from '@/shared/types/tenant.types';
import type { Service } from '../../types/service.types';
import { formatTime } from '../../utils/booking-date';

defineProps<{
  tenant: Tenant | null;
  service: Service | null;
  employeeName: string;
  dateLabel: string;
  timeLabel: string;
  waitlistTimes: string[];
  requiresApproval: boolean;
  totalLabel: string;
}>();

const emit = defineEmits<{
  edit: [step: 1 | 2 | 3];
}>();
</script>

<style scoped>
.receipt {
  position: sticky;
  top: 88px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 20px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 12px 34px rgba(29, 29, 29, 0.06);
  overflow: hidden;
}

.receipt__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 18px;
  border-bottom: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface-variant), 0.3);
}

.receipt__brand-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.receipt__brand-copy strong {
  font-size: 13.5px;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.receipt__brand-copy small {
  font-size: 11px;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.receipt__rows {
  padding: 10px 8px;
}

.receipt__row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.receipt__row:hover:not(:disabled) {
  background: rgb(var(--v-theme-surface-variant), 0.45);
}

.receipt__row:disabled {
  cursor: default;
  opacity: 0.6;
}

.receipt__row:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}

.receipt__icon {
  color: rgb(var(--v-theme-primary));
  flex-shrink: 0;
}

.receipt__copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.receipt__copy small {
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.receipt__copy strong {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.35;
}

.receipt__edit {
  color: rgb(var(--v-theme-on-surface), 0.3);
  flex-shrink: 0;
}

.receipt__total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 14px;
  padding: 14px 4px;
  border-top: 1px solid rgb(var(--v-border));
}

.receipt__total span {
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface), 0.68);
}

.receipt__total small {
  display: block;
  font-size: 11px;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.receipt__total strong {
  font-size: 1.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.receipt__note {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0 14px 10px;
  padding: 7px 9px;
  border-radius: 8px;
  background: rgb(var(--v-theme-warning), 0.1);
  color: rgb(var(--v-theme-warning));
  font-size: 11px;
  font-weight: 600;
}

.receipt__business {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 18px;
  padding-top: 10px;
  border-top: 1px solid rgb(var(--v-border));
  font-size: 11.5px;
  line-height: 1.45;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.receipt__business .v-icon {
  margin-top: 1px;
  flex-shrink: 0;
}

.receipt__secure {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 12px 18px 16px;
  font-size: 10.5px;
  color: rgb(var(--v-theme-on-surface), 0.45);
}

@media (prefers-reduced-motion: reduce) {
  .receipt__row {
    transition: none;
  }
}
</style>
