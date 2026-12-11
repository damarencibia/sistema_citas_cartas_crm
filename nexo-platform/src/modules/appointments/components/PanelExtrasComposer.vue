<template>
  <div class="pec">
    <button
      type="button"
      class="pec__toggle"
      :disabled="disabled"
      :aria-expanded="open"
      @click="open = !open"
    >
      <v-icon size="17" aria-hidden="true">mdi-plus</v-icon>
      <span>Agregar cliente</span>
      <v-icon size="18" aria-hidden="true" class="pec__chevron">
        {{ open ? 'mdi-chevron-up' : 'mdi-chevron-down' }}
      </v-icon>
    </button>

    <form v-if="open" class="pec__form" @submit.prevent="submit">
      <div class="pec__modes" role="group" aria-label="Tipo de extra">
        <button
          type="button"
          class="pec__mode"
          :class="{ 'pec__mode--active': mode === 'single' }"
          :aria-pressed="mode === 'single'"
          @click="switchMode('single')"
        >
          Individual
        </button>
        <button
          type="button"
          class="pec__mode"
          :class="{ 'pec__mode--active': mode === 'batch' }"
          :aria-pressed="mode === 'batch'"
          @click="switchMode('batch')"
        >
          Por lote
        </button>
      </div>

      <template v-if="mode === 'single'">
        <label class="pec__field">
          <span class="pec__label">Nombre del cliente</span>
          <input
            ref="nameInput"
            v-model="singleForm.customer_name"
            class="pec__input"
            type="text"
            placeholder="Ej. Ana Ruiz"
            autocomplete="off"
            @keydown.enter.prevent="submit"
          >
        </label>

        <div class="pec__field">
          <span class="pec__label">Servicio <span class="pec__optional">(opcional)</span></span>
          <v-select
            v-model="singleForm.service_id"
            :items="singleServiceItems"
            item-title="title"
            item-value="value"
            density="comfortable"
            variant="outlined"
            hide-details
            placeholder="Sin servicio"
            class="pec__service-select"
            menu-content-class="pec__service-menu"
            aria-label="Servicio opcional"
          >
            <template #item="{ props: itemProps, item }">
              <v-list-item v-bind="itemProps" class="pec__service-option">
                <template v-if="item.raw.duration" #append>
                  <span class="pec__service-append">{{ item.raw.duration }}m</span>
                </template>
              </v-list-item>
            </template>
            <template #selection="{ item }">
              <span v-if="!item.raw.value" class="pec__service-selection pec__service-selection--muted">
                Sin servicio
              </span>
              <span v-else class="pec__service-selection">
                <span class="pec__service-selection-name">{{ item.raw.title }}</span>
                <span v-if="item.raw.duration" class="pec__service-selection-meta">{{ item.raw.duration }}m</span>
              </span>
            </template>
          </v-select>
        </div>
      </template>

      <template v-else>
        <div class="pec__field">
          <span class="pec__label">Servicio</span>
          <v-select
            v-model="batchForm.service_id"
            :items="batchServiceItems"
            item-title="title"
            item-value="value"
            density="comfortable"
            variant="outlined"
            hide-details
            placeholder="Elige un servicio"
            class="pec__service-select"
            menu-content-class="pec__service-menu"
            aria-label="Servicio"
          >
            <template #item="{ props: itemProps, item }">
              <v-list-item v-bind="itemProps" class="pec__service-option">
                <template v-if="item.raw.duration" #append>
                  <span class="pec__service-append">{{ item.raw.duration }}m</span>
                </template>
              </v-list-item>
            </template>
            <template #selection="{ item }">
              <span v-if="!item.raw.value" class="pec__service-selection pec__service-selection--muted">
                Elige un servicio
              </span>
              <span v-else class="pec__service-selection">
                <span class="pec__service-selection-name">{{ item.raw.title }}</span>
                <span v-if="item.raw.duration" class="pec__service-selection-meta">{{ item.raw.duration }}m</span>
              </span>
            </template>
          </v-select>
        </div>

        <div class="pec__field">
          <span class="pec__label">Cantidad</span>
          <div class="pec__stepper">
            <button
              type="button"
              class="pec__step"
              aria-label="Quitar un cliente"
              :disabled="batchForm.count <= 1"
              @click="stepCount(-1)"
            >
              <v-icon size="16" aria-hidden="true">mdi-minus</v-icon>
            </button>
            <input
              v-model.number="batchForm.count"
              class="pec__step-value"
              type="number"
              inputmode="numeric"
              min="1"
              aria-label="Número de clientes en el lote"
              @blur="normalizeCount"
            >
            <button
              type="button"
              class="pec__step"
              aria-label="Agregar un cliente"
              @click="stepCount(1)"
            >
              <v-icon size="16" aria-hidden="true">mdi-plus</v-icon>
            </button>
          </div>
        </div>

        <div class="pec__batch-total">
          <span>{{ batchForm.count || 1 }} × {{ batchServiceName || 'Servicio' }}</span>
          <strong>{{ formatCurrency(batchTotal, batchService?.currency ?? 'CUP') }}</strong>
        </div>
      </template>

      <p v-if="error" class="pec__error" role="alert">{{ error }}</p>

      <button
        type="submit"
        class="pec__submit"
        :disabled="
          submitting ||
            (mode === 'single'
              ? !singleForm.customer_name.trim()
              : !batchForm.service_id || !!countError)
        "
      >
        <v-icon size="16" aria-hidden="true">mdi-account-plus-outline</v-icon>
        {{
          submitting
            ? 'Agregando…'
            : mode === 'single'
              ? 'Agregar extra'
              : `Agregar ${batchForm.count || 1}`
        }}
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useEmployeeStore } from '../stores/employee.store';
import { dailyExtrasRepository } from '../repositories/daily-extras.repository';
import { formatCurrency } from '@/shared/utils/format';
import type { ServiceCurrency } from '../types/service.types';

/**
 * Alta rápida de clientes extra (sin reserva) desde el panel del día.
 * Individual: nombre + servicio opcional. Por lote: servicio × cantidad.
 * Misma lógica de persistencia que el paso de extras del cierre.
 */
const props = withDefaults(
  defineProps<{
    employeeId: string | null;
    tenantId: string;
    date: string;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  changed: [];
  busy: [value: boolean];
}>();

type ComposerMode = 'single' | 'batch';

const employeeStore = useEmployeeStore();

// Servicios del empleado para el selector (igual que en el cierre del día).
watch(
  () => props.employeeId,
  (id) => {
    if (id) void employeeStore.fetchEmployeeServices(id);
  },
  { immediate: true },
);

const open = ref(false);
const mode = ref<ComposerMode>('single');
const submitting = ref(false);
const error = ref('');
const nameInput = ref<HTMLInputElement | null>(null);

const singleForm = ref({ customer_name: '', service_id: '' });
const batchForm = ref({ service_id: '', count: 1 });

const serviceOptions = computed(() =>
  employeeStore.employeeServices.map((service) => ({
    value: service.id,
    title: service.name,
    name: service.name,
    text: `${service.name} (${service.duration_minutes}m)`,
    duration: service.duration_minutes,
    color: service.color || '',
    category: service.category_name || '',
    meta: [service.category_name, `${service.duration_minutes}m`].filter(Boolean).join(' · '),
    price: service.price ?? 0,
    currency: (service.currency ?? 'CUP') as ServiceCurrency,
  })),
);

const singleServiceItems = computed(() => [
  { value: '', title: 'Sin servicio', name: 'Sin servicio', kind: 'none', color: '', duration: 0 },
  ...serviceOptions.value,
]);

const batchServiceItems = computed(() => [
  { value: '', title: 'Elige un servicio', name: 'Elige un servicio', kind: 'placeholder', color: '', duration: 0, disabled: true },
  ...serviceOptions.value,
]);

const batchService = computed(() =>
  serviceOptions.value.find((service) => service.value === batchForm.value.service_id),
);

const batchServiceName = computed(() => batchService.value?.name ?? batchService.value?.title ?? '');

const batchTotal = computed(
  () =>
    (batchService.value?.price ?? 0) * Math.max(1, Math.floor(Number(batchForm.value.count)) || 1),
);

const countError = computed(() => {
  const value = Number(batchForm.value.count);
  return Number.isFinite(value) && Math.floor(value) >= 1 ? '' : 'Ingresa al menos 1';
});

function switchMode(nextMode: ComposerMode) {
  mode.value = nextMode;
  error.value = '';
  if (nextMode === 'single') {
    nextTick(() => nameInput.value?.focus());
  }
}

function stepCount(delta: number) {
  const current = Math.floor(Number(batchForm.value.count)) || 1;
  batchForm.value.count = Math.max(1, current + delta);
}

function normalizeCount() {
  const next = Math.floor(Number(batchForm.value.count));
  batchForm.value.count = Number.isFinite(next) && next >= 1 ? next : 1;
}

function closeComposer() {
  open.value = false;
  error.value = '';
  singleForm.value = { customer_name: '', service_id: '' };
  batchForm.value = { service_id: '', count: 1 };
}

async function submit() {
  if (!props.employeeId || props.disabled) return;
  error.value = '';

  if (mode.value === 'single' && !singleForm.value.customer_name.trim()) {
    error.value = 'Ingresa el nombre del cliente.';
    return;
  }
  if (mode.value === 'batch' && !batchForm.value.service_id) {
    error.value = 'Elige un servicio para el lote.';
    return;
  }

  submitting.value = true;
  emit('busy', true);
  try {
    if (mode.value === 'single') {
      await dailyExtrasRepository.create(props.tenantId, {
        employee_id: props.employeeId,
        date: props.date,
        customer_name: singleForm.value.customer_name.trim(),
        service_id: singleForm.value.service_id || undefined,
      });
    } else {
      const count = Math.max(1, Math.floor(Number(batchForm.value.count)) || 1);
      for (let index = 1; index <= count; index += 1) {
        await dailyExtrasRepository.create(props.tenantId, {
          employee_id: props.employeeId,
          date: props.date,
          customer_name: `Cliente extra ${index}`,
          service_id: batchForm.value.service_id,
        });
      }
    }
    emit('changed');
    closeComposer();
  } catch {
    error.value = 'No se pudo agregar el extra. Intenta de nuevo.';
  } finally {
    submitting.value = false;
    emit('busy', false);
  }
}
</script>

<style scoped>
.pec {
  flex-shrink: 0;
  border-top: 1px solid var(--panel-hairline);
  padding-top: 14px;
}

.pec__toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 46px;
  padding: 0 14px;
  border: 1px dashed var(--panel-hairline);
  border-radius: 14px;
  background: transparent;
  color: var(--panel-soft);
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  margin-bottom: 12px;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.pec__toggle:active:not(:disabled) {
  background: var(--panel-hover);
}

.pec__toggle:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pec__chevron {
  margin-left: auto;
}

.pec__form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 14px;
}

.pec__modes {
  display: flex;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
}

.pec__mode {
  flex: 1;
  min-height: 36px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--panel-soft);
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.pec__mode--active {
  background: rgb(var(--v-theme-on-surface), 0.12);
  color: inherit;
}

.pec__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pec__label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--panel-faint);
}

.pec__optional {
  text-transform: none;
  letter-spacing: 0;
  font-weight: 500;
}

.pec__input {
  width: 100%;
  min-height: 48px;
  padding: 0 12px;
  border: 1px solid var(--panel-hairline);
  border-radius: 12px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  color: inherit;
  font: inherit;
  font-size: 14px;
  outline: none;
}

.pec__input:focus {
  border-color: rgb(var(--v-theme-on-surface), 0.45);
}

.pec__service-select {
  width: 100%;
  color: inherit;
}

.pec__service-select :deep(.v-field) {
  min-height: 48px;
  border-radius: 12px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  box-shadow: none;
}

.pec__service-select :deep(.v-field__outline) {
  color: var(--panel-hairline);
}

.pec__service-select :deep(.v-field--focused .v-field__outline) {
  color: rgb(var(--v-theme-on-surface), 0.45);
}

.pec__service-select :deep(.v-field__input) {
  min-height: 48px;
  padding-top: 0;
  padding-bottom: 0;
  color: inherit;
  font-size: 14px;
}

.pec__service-select :deep(.v-select__selection-text),
.pec__service-select :deep(.v-field__append-inner) {
  color: inherit;
}

.pec__service-select :deep(.v-field__append-inner) {
  color: var(--panel-faint);
}

.pec__service-selection {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}

.pec__service-selection--muted {
  color: var(--panel-faint);
}

.pec__service-selection-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.pec__service-selection-meta,
.pec__service-append {
  flex-shrink: 0;
  padding: 2px 7px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.05);
  color: var(--panel-soft);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.pec__stepper {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pec__step {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--panel-hairline);
  background: transparent;
  color: inherit;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.pec__step:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.pec__step-value {
  flex: 1;
  min-width: 0;
  min-height: 46px;
  text-align: center;
  border: 1px solid var(--panel-hairline);
  border-radius: 12px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  color: inherit;
  font: inherit;
  font-size: 15px;
  font-weight: 700;
}

.pec__batch-total {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--panel-soft);
}

.pec__error {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--v-theme-error));
}

.pec__submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 48px;
  border: 0;
  border-radius: 999px;
  background: rgb(var(--v-theme-primary));
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition:
    transform 0.12s ease,
    opacity 0.15s ease;
}

.pec__submit:active:not(:disabled) {
  transform: scale(0.98);
}

.pec__submit:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
