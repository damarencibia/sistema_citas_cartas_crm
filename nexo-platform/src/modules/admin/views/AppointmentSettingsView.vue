<template>
  <div class="appointments-settings">
    <PageHeader title="Cola de espera" subtitle="Tiempo mínimo de antelación para ofrecer un turno liberado">
      <template #actions>
        <v-btn
          color="primary"
          :loading="saving"
          :disabled="!hasChanges || !!validationError"
          @click="save"
        >
          <v-icon start>mdi-content-save</v-icon>
          Guardar Cambios
        </v-btn>
      </template>
    </PageHeader>

    <v-card class="nexo-card mt-4">
      <!-- Section header -->
      <header class="section-header">
        <span class="section-header__icon">
          <v-icon>mdi-account-clock-outline</v-icon>
        </span>
        <div class="flex-grow-1">
          <div class="section-header__title">Margen mínimo de antelación</div>
          <div class="section-header__desc">
            Tiempo mínimo antes del inicio de la cita para poder ofrecer el turno liberado a la
            cola de espera. Si se cancela con menos margen, solo se podrá registrar asistencia /
            no asistencia.
          </div>
        </div>
        <v-chip
          :color="currentTotalMinutes >= 60 ? 'success' : 'warning'"
          variant="tonal"
          size="small"
          class="section-header__chip"
        >
          <v-icon start size="16">
            {{ currentTotalMinutes >= 60 ? 'mdi-check-circle' : 'mdi-clock-alert-outline' }}
          </v-icon>
          {{ currentLabel }} antes del inicio
        </v-chip>
      </header>

      <!-- Inputs días / horas / minutos -->
      <div class="duration-grid">
        <v-text-field
          v-model.number="waitlistLead.days"
          label="Días"
          type="number"
          min="0"
          max="30"
          hide-details
        />
        <v-text-field
          v-model.number="waitlistLead.hours"
          label="Horas"
          type="number"
          min="0"
          max="23"
          hide-details
        />
        <v-text-field
          v-model.number="waitlistLead.minutes"
          label="Minutos"
          type="number"
          min="0"
          max="59"
          hide-details
        />
      </div>

      <!-- Total + mínimo -->
      <div class="duration-summary">
        <span class="duration-summary__total">Total: {{ currentLabel }}</span>
        <span class="duration-summary__min">Mínimo permitido: 15 minutos</span>
      </div>

      <!-- Presets -->
      <div class="presets">
        <span class="presets__label">Márgenes rápidos</span>
        <div class="presets__chips">
          <v-chip
            v-for="preset in waitlistPresets"
            :key="preset.minutes"
            size="small"
            variant="tonal"
            :color="currentTotalMinutes === preset.minutes ? 'primary' : undefined"
            :disabled="currentTotalMinutes === preset.minutes"
            @click="applyWaitlistPreset(preset.minutes)"
          >
            {{ preset.label }}
          </v-chip>
        </div>
      </div>

      <!-- Validación -->
      <v-alert
        v-if="validationError"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-4"
      >
        {{ validationError }}
      </v-alert>

      <v-alert
        v-else-if="currentTotalMinutes < 30"
        type="warning"
        variant="tonal"
        density="compact"
        class="mb-4"
      >
        Con menos de 30 minutos, el cliente podría no tener tiempo suficiente para confirmar el
        link de la cola.
      </v-alert>

      <!-- Vista previa / ejemplo -->
      <div class="waitlist-preview">
        <div class="waitlist-preview__header">
          <div class="waitlist-preview__title">
            <v-icon size="18" color="primary">mdi-clock-time-one-outline</v-icon>
            Ejemplo de aplicación
          </div>
          <span class="waitlist-preview__appointment">Cita a las 13:00</span>
        </div>

        <p class="waitlist-preview__lead">
          Con un margen de <strong>{{ currentLabel }}</strong> antes del inicio, el límite para
          ofrecer la cola es <strong>{{ currentLabel }}</strong> antes de las 13:00.
        </p>

        <div class="timeline">
          <div class="timeline__item timeline__item--ok">
            <span class="timeline__label">Con más de {{ currentLabel }} de antelación</span>
            <span class="timeline__status timeline__status--ok">Se ofrece a la cola</span>
          </div>
          <div class="timeline__item timeline__item--warn">
            <span class="timeline__label">Con menos de {{ currentLabel }} de antelación</span>
            <span class="timeline__status timeline__status--warn">No se ofrece; queda bloqueado</span>
          </div>
          <div class="timeline__item timeline__item--muted">
            <span class="timeline__label">Desde 13:00 en adelante</span>
            <span class="timeline__status timeline__status--muted">Solo asistencia / no asistencia</span>
          </div>
        </div>
      </div>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useNotification } from '@/shared/composables/useNotification';
import PageHeader from '@/shared/components/PageHeader.vue';

const tenantStore = useTenantStore();
const authStore = useAuthStore();
const notification = useNotification();

const saving = ref(false);

const DEFAULT_WAITLIST_LEAD = 60;
const MIN_WAITLIST_LEAD = 15;

const waitlistLead = reactive({ days: 0, hours: 1, minutes: 0 });

const waitlistPresets = [
  { label: '30 min', minutes: 30 },
  { label: '1 h', minutes: 60 },
  { label: '2 h', minutes: 120 },
  { label: '6 h', minutes: 360 },
  { label: '1 día', minutes: 1440 },
  { label: '2 días', minutes: 2880 },
];

const currentTotalMinutes = computed(() => {
  const days = Number(waitlistLead.days) || 0;
  const hours = Number(waitlistLead.hours) || 0;
  const minutes = Number(waitlistLead.minutes) || 0;
  return days * 1440 + hours * 60 + minutes;
});

const currentLabel = computed(() => {
  const total = currentTotalMinutes.value;
  if (total <= 0) return 'sin margen';
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} ${days === 1 ? 'día' : 'días'}`);
  if (hours) parts.push(`${hours} h`);
  if (mins) parts.push(`${mins} min`);
  return parts.join(' ');
});

const validationError = computed(() => {
  const total = currentTotalMinutes.value;
  if (total < MIN_WAITLIST_LEAD) {
    return `El margen mínimo es ${MIN_WAITLIST_LEAD} minutos.`;
  }
  return '';
});

function setWaitlistLead(totalMinutes: number) {
  const safe = Math.max(0, Math.round(Number(totalMinutes) || 0));
  waitlistLead.days = Math.floor(safe / 1440);
  waitlistLead.hours = Math.floor((safe % 1440) / 60);
  waitlistLead.minutes = safe % 60;
}

function applyWaitlistPreset(totalMinutes: number) {
  setWaitlistLead(totalMinutes);
}

const savedLeadMinutes = computed(() => {
  const config = (tenantStore.tenant as any)?.config?.appointments;
  const lead = config?.waitlist_policy?.min_lead_minutes;
  return typeof lead === 'number' ? Math.max(MIN_WAITLIST_LEAD, lead) : DEFAULT_WAITLIST_LEAD;
});

const hasChanges = computed(() => currentTotalMinutes.value !== savedLeadMinutes.value);

function load() {
  setWaitlistLead(savedLeadMinutes.value);
}

async function save() {
  if (validationError.value) return;
  const tenantId = authStore.user?.tenant_id;
  if (!tenantId) return;

  saving.value = true;
  try {
    const currentConfig = (tenantStore.tenant as any)?.config ?? {};
    const appointments = { ...currentConfig.appointments };
    await tenantStore.updateTenant({
      config: {
        ...currentConfig,
        appointments: {
          ...appointments,
          waitlist_policy: {
            ...appointments.waitlist_policy,
            min_lead_minutes: currentTotalMinutes.value,
          },
        },
      },
    } as any);
    notification.success('Cola de espera guardada correctamente');
  } catch {
    notification.error('Error al guardar la configuración de la cola de espera');
  } finally {
    saving.value = false;
  }
}

// Carga inicial.
load();
</script>

<style scoped lang="scss">
.appointments-settings {
  max-width: 900px;
  margin: 0 auto;
  padding: 0 16px 48px;
}

/* Section header */
.section-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.section-header__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border-radius: 10px;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 12%, transparent);
  color: rgb(var(--v-theme-primary));
}

.section-header__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.section-header__desc {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 4px;
  line-height: 1.45;
  max-width: 560px;
}

.section-header__chip {
  flex-shrink: 0;
}

/* Duration inputs */
.duration-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 12px;
}

.duration-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgb(var(--v-theme-surface-variant));
  border: 1px solid rgb(var(--v-border));
  margin-bottom: 20px;
  font-size: 13px;
}

.duration-summary__total {
  font-weight: 600;
  color: var(--text-primary);
}

.duration-summary__min {
  color: var(--text-muted);
}

/* Presets */
.presets {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}

.presets__label {
  font-size: 12px;
  color: var(--text-muted);
  padding-top: 4px;
}

.presets__chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/* Preview */
.waitlist-preview {
  margin-top: 20px;
  padding: 16px;
  border-radius: 12px;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 6%, transparent);
  border: 1px solid color-mix(in srgb, rgb(var(--v-theme-primary)) 20%, transparent);
}

.waitlist-preview__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.waitlist-preview__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
}

.waitlist-preview__appointment {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
}

.waitlist-preview__lead {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0 0 12px;
  line-height: 1.5;
}

.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.timeline__item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
  font-size: 13px;
}

.timeline__label {
  font-weight: 600;
  color: var(--text-primary);
}

.timeline__status {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.timeline__status--ok {
  color: rgb(var(--v-theme-success));
}

.timeline__status--warn {
  color: rgb(var(--v-theme-warning));
}

.timeline__status--muted {
  color: var(--text-secondary, var(--text-muted));
}

.timeline__item--muted .timeline__label {
  color: var(--text-muted);
}

@media (max-width: 600px) {
  .duration-grid {
    grid-template-columns: 1fr;
  }
  .timeline__item {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
