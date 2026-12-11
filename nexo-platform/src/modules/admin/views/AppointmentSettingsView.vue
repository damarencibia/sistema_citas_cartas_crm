<template>
  <div class="appointments-settings">
    <PageHeader title="Cola de espera" subtitle="Tiempo mínimo de antelación para ofrecer un turno liberado">
      <template #actions>
        <v-btn
          color="primary"
          :loading="saving"
          :disabled="!hasChanges"
          @click="save"
        >
          <v-icon start>mdi-content-save</v-icon>
          Guardar Cambios
        </v-btn>
      </template>
    </PageHeader>

    <v-card class="pa-6 mt-4 rounded-lg">
      <div class="d-flex align-center justify-space-between mb-5">
        <div>
          <div class="text-subtitle-1 font-weight-medium">Margen mínimo de antelación</div>
          <div class="text-caption text-medium-emphasis">
            Tiempo mínimo antes del inicio de la cita para poder ofrecer el turno liberado a la
            cola de espera. Si se cancela con menos margen, solo se podrá registrar asistencia /
            no asistencia.
          </div>
        </div>
        <v-chip
          :color="currentTotalMinutes >= 60 ? 'success' : 'warning'"
          variant="tonal"
          size="small"
        >
          <v-icon start size="16" color="white">
            {{ currentTotalMinutes >= 60 ? 'mdi-check-circle' : 'mdi-clock-alert-outline' }}
          </v-icon>
          {{ currentLabel }} antes del inicio
        </v-chip>
      </div>

      <!-- Inputs días / horas / minutos -->
      <v-row dense align="center">
        <v-col cols="12" sm="4" class="mb-4">
          <v-text-field
            v-model.number="waitlistLead.days"
            label="Días"
            type="number"
            min="0"
            max="30"
            hide-details
            prefix="Días"
          />
        </v-col>
        <v-col cols="12" sm="4" class="mb-4">
          <v-text-field
            v-model.number="waitlistLead.hours"
            label="Horas"
            type="number"
            min="0"
            max="23"
            hide-details
            prefix="Horas"
          />
        </v-col>
        <v-col cols="12" sm="4" class="mb-4">
          <v-text-field
            v-model.number="waitlistLead.minutes"
            label="Minutos"
            type="number"
            min="0"
            max="59"
            hide-details
            prefix="Minutos"
          />
        </v-col>
        <v-col cols="12" sm="4" class="mb-4 d-flex flex-column justify-end">
          <div class="text-body-2 font-weight-semibold">
            Total: {{ currentLabel }}
          </div>
          <div class="text-caption text-medium-emphasis">
            Mínimo permitido: 15 minutos
          </div>
        </v-col>
      </v-row>

      <!-- Presets -->
      <div class="mb-5">
        <span class="text-caption text-medium-emphasis mr-3">Márgenes rápidos</span>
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
      <div class="settings-home__preview">
        <div class="d-flex align-center justify-space-between mb-2">
          <div class="text-caption text-medium-emphasis">Ejemplo de aplicación</div>
          <span class="text-body-1 font-weight-semibold">Cita a las 13:00</span>
        </div>
        <div class="timeline">
          <div class="timeline__item">
            <span class="timeline__label">12:00 o antes</span>
            <span class="timeline__status text-success font-weight-semibold">✓ Se ofrece a la cola</span>
          </div>
          <div class="timeline__item">
            <span class="timeline__label">12:01 a 12:59</span>
            <span class="timeline__status text-warning font-weight-semibold">⚠ Se bloquea la oferta</span>
          </div>
          <div class="timeline__item">
            <span class="timeline__label">13:00 en adelante</span>
            <span class="timeline__status text-secondary font-weight-semibold">Solo asistencia / no asistencia</span>
          </div>
        </div>
      </div>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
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
  if (total > 0 && total < MIN_WAITLIST_LEAD) {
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

const hasChanges = computed(() => {
  const config = (tenantStore.tenant as any)?.config?.appointments;
  const lead = config?.waitlist_policy?.min_lead_minutes;
  const current = typeof lead === 'number' ? lead : DEFAULT_WAITLIST_LEAD;
  return currentTotalMinutes.value !== current;
});

function load() {
  const config = (tenantStore.tenant as any)?.config?.appointments;
  const lead = config?.waitlist_policy?.min_lead_minutes;
  setWaitlistLead(typeof lead === 'number' ? lead : DEFAULT_WAITLIST_LEAD);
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

watch(currentTotalMinutes, () => {
  // Forzar mínimo visual si el usuario escribe un valor inválido.
  if (currentTotalMinutes.value > 0 && currentTotalMinutes.value < MIN_WAITLIST_LEAD) {
    setWaitlistLead(MIN_WAITLIST_LEAD);
  }
});

// Carga inicial.
load();
</script>

<style scoped lang="scss">
.appointments-settings {
  max-width: 900px;
  margin: 0 auto;
  padding: 0 16px 48px;
}

.settings-home__preview {
  margin-top: 20px;
  padding: 16px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--sb-brand) 6%, transparent);
  border: 1px solid color-mix(in srgb, var(--sb-brand) 20%, transparent);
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
  padding: 8px 12px;
  border-radius: 8px;
  background: #fff;
  border: 1px solid rgb(var(--v-border));
  font-size: 13px;
}

.timeline__label {
  font-weight: 600;
  color: var(--text-primary);
}

.timeline__status {
  font-size: 12px;
}
</style>
