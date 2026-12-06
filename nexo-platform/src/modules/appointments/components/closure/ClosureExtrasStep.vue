<template>
  <section class="ce" aria-labelledby="closure-extras-title">
    <header class="ce__head">
      <div>
        <span id="closure-extras-title" class="ce__kicker">Extras</span>
        <p class="ce__copy">
          Atenciones sin reserva que suman al cierre del día.
        </p>
      </div>

      <div class="ce__head-actions">
        <button
          v-if="!composerOpen"
          type="button"
          class="ce__action"
          :disabled="closed || isFutureDate"
          @click="openComposer('single')"
        >
          <v-icon size="15" aria-hidden="true">mdi-plus</v-icon>
          Agregar
        </button>
        <button
          v-if="!composerOpen"
          type="button"
          class="ce__action"
          :disabled="closed || isFutureDate"
          @click="openComposer('batch')"
        >
          <v-icon size="15" aria-hidden="true">mdi-layers-outline</v-icon>
          Por lote
        </button>
        <button
          v-if="composerOpen"
          type="button"
          class="ce__action ce__action--quiet"
          @click="closeComposer"
        >
          Cerrar
        </button>
      </div>
    </header>

    <Transition name="ce-expand">
      <form
        v-if="composerOpen"
        class="ce__composer"
        @submit.prevent="submit"
      >
        <div class="ce__modes" role="group" aria-label="Tipo de extra">
          <button
            type="button"
            class="ce__mode"
            :class="{ 'ce__mode--active': mode === 'single' }"
            :aria-pressed="mode === 'single'"
            @click="switchMode('single')"
          >
            Individual
          </button>
          <button
            type="button"
            class="ce__mode"
            :class="{ 'ce__mode--active': mode === 'batch' }"
            :aria-pressed="mode === 'batch'"
            @click="switchMode('batch')"
          >
            Por lote
          </button>
        </div>

        <div v-if="mode === 'single'" class="ce__form-grid">
          <label class="ce__field">
            <span class="ce__label">Nombre del cliente</span>
            <input
              ref="nameInput"
              v-model="singleForm.customer_name"
              class="ce__input"
              type="text"
              placeholder="Ej. Ana Ruiz"
              autocomplete="off"
              @keydown.enter.prevent="submit"
            >
          </label>

          <label class="ce__field">
            <span class="ce__label">Servicio <span class="ce__optional">(opcional)</span></span>
            <span class="ce__select-wrap">
              <select v-model="singleForm.service_id" class="ce__input ce__select">
                <option value="">Sin servicio</option>
                <option
                  v-for="service in serviceOptions"
                  :key="service.value"
                  :value="service.value"
                >
                  {{ service.text }}
                </option>
              </select>
              <v-icon class="ce__select-icon" size="16" aria-hidden="true">
                mdi-chevron-down
              </v-icon>
            </span>
          </label>

          <button
            type="submit"
            class="ce__submit"
            :disabled="submitting || !singleForm.customer_name.trim()"
          >
            {{ submitting ? 'Agregando…' : 'Agregar extra' }}
          </button>
        </div>

        <div v-else class="ce__form-grid ce__form-grid--batch">
          <label class="ce__field">
            <span class="ce__label">Servicio</span>
            <span class="ce__select-wrap">
              <select v-model="batchForm.service_id" class="ce__input ce__select" required>
                <option value="" disabled>Elige un servicio</option>
                <option
                  v-for="service in serviceOptions"
                  :key="service.value"
                  :value="service.value"
                >
                  {{ service.text }}
                </option>
              </select>
              <v-icon class="ce__select-icon" size="16" aria-hidden="true">
                mdi-chevron-down
              </v-icon>
            </span>
          </label>

          <div class="ce__field">
            <span class="ce__label">Cantidad</span>
            <div class="ce__stepper">
              <button
                type="button"
                class="ce__step"
                aria-label="Quitar un cliente"
                :disabled="batchForm.count <= 1"
                @click="stepCount(-1)"
              >
                <v-icon size="16" aria-hidden="true">mdi-minus</v-icon>
              </button>
              <input
                v-model.number="batchForm.count"
                class="ce__step-value"
                type="number"
                inputmode="numeric"
                min="1"
                aria-label="Número de clientes atendidos"
                @blur="normalizeCount"
              >
              <button
                type="button"
                class="ce__step"
                aria-label="Agregar un cliente"
                @click="stepCount(1)"
              >
                <v-icon size="16" aria-hidden="true">mdi-plus</v-icon>
              </button>
            </div>
          </div>

          <div class="ce__batch-total">
            <span>{{ batchForm.count || 1 }} × {{ batchServiceName || 'Servicio' }}</span>
            <strong>{{ formatCurrency(batchTotal, batchService?.currency ?? 'CUP') }}</strong>
          </div>

          <button
            type="submit"
            class="ce__submit"
            :disabled="submitting || !batchForm.service_id || !!countError"
          >
            {{ submitting ? 'Agregando…' : `Agregar ${batchForm.count || 1}` }}
          </button>
        </div>

        <p v-if="error" class="ce__error" role="alert">{{ error }}</p>
      </form>
    </Transition>

    <div v-if="extras.length === 0" class="ce__empty">
      <v-icon size="26" aria-hidden="true">mdi-account-plus-outline</v-icon>
      <p>Sin extras registrados. Agrega una atención si llegó alguien sin reserva.</p>
    </div>

    <div v-else class="ce__rows">
      <article v-for="extra in extras" :key="extra.id" class="ce__row">
        <span class="ce__row-mark" aria-hidden="true">
          <v-icon size="15">mdi-plus</v-icon>
        </span>
        <div class="ce__row-main">
          <span class="ce__row-name">{{ extra.customer_name }}</span>
          <span class="ce__row-meta">{{ extra.service?.name || 'Sin servicio' }}</span>
        </div>
        <span v-if="extra.service?.price" class="ce__row-amount">
          {{ formatCurrency(extra.service.price, extra.service.currency ?? 'CUP') }}
        </span>
        <button
          type="button"
          class="ce__remove"
          :disabled="closed || isFutureDate"
          :aria-label="`Eliminar extra de ${extra.customer_name}`"
          @click="emit('removeExtra', extra)"
        >
          <v-icon size="17" aria-hidden="true">mdi-close</v-icon>
        </button>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { dailyExtrasRepository } from '../../repositories/daily-extras.repository';
import { formatCurrency } from '@/shared/utils/format';
import type { DailyExtra } from '../../types/booking.types';
import type { ServiceCurrency } from '../../types/service.types';

type ComposerMode = 'single' | 'batch';

const props = defineProps<{
  extras: DailyExtra[];
  serviceOptions: { value: string; text: string; price: number; currency: ServiceCurrency }[];
  employeeId: string | null;
  tenantId: string;
  date: string;
  closed: boolean;
  isFutureDate: boolean;
}>();

const emit = defineEmits<{
  removeExtra: [extra: DailyExtra];
  changed: [];
  busy: [value: boolean];
}>();

const composerOpen = ref(false);
const mode = ref<ComposerMode>('single');
const submitting = ref(false);
const error = ref('');
const nameInput = ref<HTMLInputElement | null>(null);

const singleForm = ref({ customer_name: '', service_id: '' as string });
const batchForm = ref({ service_id: '' as string, count: 1 as number });

const batchService = computed(() =>
  props.serviceOptions.find((service) => service.value === batchForm.value.service_id),
);

const batchServiceName = computed(() => batchService.value?.text.split(' (')[0] ?? '');

const batchTotal = computed(
  () => (batchService.value?.price ?? 0) * Math.max(1, Math.floor(Number(batchForm.value.count)) || 1),
);

const countError = computed(() => {
  const value = Number(batchForm.value.count);
  return Number.isFinite(value) && Math.floor(value) >= 1 ? '' : 'Ingresa al menos 1';
});

function openComposer(nextMode: ComposerMode) {
  mode.value = nextMode;
  error.value = '';
  composerOpen.value = true;
  nextTick(() => {
    if (nextMode === 'single') nameInput.value?.focus();
  });
}

function closeComposer() {
  composerOpen.value = false;
  error.value = '';
  singleForm.value = { customer_name: '', service_id: '' };
  batchForm.value = { service_id: '', count: 1 };
}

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

async function submit() {
  if (!props.employeeId || props.closed || props.isFutureDate) return;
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
.ce {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.ce__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.ce__kicker {
  display: block;
  margin-bottom: 5px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.ce__copy {
  max-width: 46ch;
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.68));
}

.ce__head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.ce__action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 40px;
  padding: 0 11px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.14));
  border-radius: 6px;
  background: transparent;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.72));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.12s ease, border-color 0.12s ease;
}

.ce__action:not(:disabled):active {
  background: rgb(var(--v-theme-on-surface), 0.07);
}

.ce__action:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.ce__action--quiet {
  border-color: transparent;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.ce__composer {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  background: rgb(var(--v-theme-on-surface), 0.018);
}

.ce__modes {
  display: inline-flex;
  align-self: flex-start;
  padding: 2px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.ce__mode {
  min-height: 32px;
  padding: 0 12px;
  border: 0;
  background: transparent;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}

.ce__mode--active {
  background: rgb(var(--v-theme-on-surface), 0.9);
  color: rgb(var(--v-theme-surface));
}

.ce__form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) auto;
  align-items: end;
  gap: 14px;
}

.ce__form-grid--batch {
  grid-template-columns: minmax(0, 1fr) 150px minmax(0, 0.8fr) auto;
}

.ce__field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.ce__label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.ce__optional {
  font-weight: 400;
  letter-spacing: 0.02em;
  text-transform: none;
  color: rgb(var(--v-theme-on-surface), 0.38);
}

.ce__input {
  box-sizing: border-box;
  width: 100%;
  height: 42px;
  padding: 0 1px;
  border: 0;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.2);
  border-radius: 0;
  background: transparent;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
  font: inherit;
  font-size: 15px;
  outline: none;
}

.ce__input::placeholder {
  color: rgb(var(--v-theme-on-surface), 0.3);
}

.ce__input:focus-visible {
  border-bottom-color: rgb(var(--v-theme-on-surface), 0.75);
  box-shadow: inset 0 -1px 0 rgb(var(--v-theme-on-surface), 0.75);
}

.ce__select {
  appearance: none;
  padding-right: 24px;
  cursor: pointer;
}

.ce__select-wrap {
  position: relative;
  display: block;
}

.ce__select-icon {
  position: absolute;
  top: 50%;
  right: 0;
  pointer-events: none;
  color: rgb(var(--v-theme-on-surface), 0.45);
  transform: translateY(-50%);
}

.ce__submit {
  min-height: 42px;
  padding: 0 16px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.85);
  border-radius: 6px;
  background: rgb(var(--v-theme-on-surface), 0.9);
  color: rgb(var(--v-theme-surface));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
  transition: opacity 0.12s ease;
}

.ce__submit:not(:disabled):active {
  opacity: 0.78;
}

.ce__submit:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

.ce__stepper {
  display: flex;
  align-items: center;
  height: 42px;
}

.ce__step {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.14));
  border-radius: 6px;
  background: transparent;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.72));
  cursor: pointer;
}

.ce__step:not(:disabled):active {
  background: rgb(var(--v-theme-on-surface), 0.07);
}

.ce__step:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.ce__step-value {
  width: 58px;
  height: 42px;
  padding: 0;
  border: 0;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.2);
  background: transparent;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
  font: inherit;
  font-size: 17px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: center;
  outline: none;
  appearance: textfield;
  -moz-appearance: textfield;
}

.ce__step-value:focus-visible {
  border-bottom-color: rgb(var(--v-theme-on-surface), 0.75);
}

.ce__step-value::-webkit-outer-spin-button,
.ce__step-value::-webkit-inner-spin-button {
  margin: 0;
  -webkit-appearance: none;
}

.ce__batch-total {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding-bottom: 8px;
  font-size: 10px;
  line-height: 1.4;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.ce__batch-total span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ce__batch-total strong {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
}

.ce__error {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: rgb(var(--v-theme-error));
}

.ce__rows {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.ce__row {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) auto 42px;
  align-items: center;
  gap: 10px;
  min-height: 58px;
  padding: 8px 0;
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.ce__row-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.14));
  border-radius: 50%;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.ce__row-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ce__row-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
}

.ce__row-meta {
  overflow: hidden;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.ce__row-amount {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.75));
}

.ce__remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: rgb(var(--v-theme-on-surface), 0.4);
  cursor: pointer;
}

.ce__remove:not(:disabled):active {
  background: rgb(var(--v-theme-on-surface), 0.07);
  color: rgb(var(--v-theme-on-surface), 0.8);
}

.ce__remove:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

.ce__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 16px;
  border-top: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  text-align: center;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.5));
}

.ce__empty p {
  max-width: 38ch;
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
}

.ce-expand-enter-active,
.ce-expand-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.ce-expand-enter-from,
.ce-expand-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (pointer: coarse) {
  .ce__action,
  .ce__mode,
  .ce__submit,
  .ce__remove {
    min-height: 44px;
  }

  .ce__remove {
    width: 44px;
    height: 44px;
  }
}

@media (max-width: 760px) {
  .ce__head {
    flex-direction: column;
    align-items: stretch;
  }

  .ce__head-actions {
    align-self: flex-start;
  }

  .ce__form-grid,
  .ce__form-grid--batch {
    grid-template-columns: minmax(0, 1fr);
  }

  .ce__submit {
    width: 100%;
    min-height: 44px;
  }

  .ce__batch-total {
    padding-bottom: 2px;
  }
}

@media (max-width: 480px) {
  .ce__row {
    grid-template-columns: 28px minmax(0, 1fr) auto 40px;
    gap: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ce-expand-enter-active,
  .ce-expand-leave-active,
  .ce__action,
  .ce__submit {
    transition: none;
  }
}
</style>
