<template>
  <v-dialog
    :model-value="visible"
    max-width="560"
    persistent
    :fullscreen="$vuetify.display.smAndDown"
    @update:model-value="emit('close')"
  >
    <v-card class="service-form">
      <!-- Header (mismo estilo que Nueva Categoría) -->
      <div class="form-header">
        <span class="form-header__icon">
          <v-icon>mdi-content-cut</v-icon>
        </span>
        <div class="flex-grow-1">
          <h3 class="form-header__title">
            {{ editing ? 'Editar Servicio' : 'Nuevo Servicio' }}
          </h3>
          <p class="form-header__subtitle">
            {{ editing ? 'Actualiza los datos del servicio' : 'Datos básicos del servicio' }}
          </p>
        </div>
        <v-btn
          icon="mdi-close"
          size="small"
          variant="text"
          aria-label="Cerrar"
          @click="emit('close')"
        />
      </div>

      <v-form
        ref="formRef"
        class="service-form__form"
        @submit.prevent="onSubmit"
      >
        <div class="form-body">
          <v-text-field
            v-model="localForm.name"
            label="Nombre del servicio"
            prepend-inner-icon="mdi-tag-outline"
            :rules="[(v) => !!v?.trim() || 'Requerido']"
            maxlength="255"
            counter
            autofocus
          />
          <v-textarea
            v-model="localForm.description"
            label="Descripción (opcional)"
            prepend-inner-icon="mdi-text-short"
            rows="2"
            auto-grow
          />
          <v-select
            v-model="localForm.category_id"
            :items="categoryOptions"
            item-title="text"
            item-value="value"
            label="Categoría"
            prepend-inner-icon="mdi-shape-outline"
            :rules="[(v) => !!v || 'Requerido']"
          />
          <v-row class="service-form__row">
            <v-col cols="6">
              <v-text-field
                v-model="durationHours"
                label="Horas"
                prepend-inner-icon="mdi-clock-outline"
                type="number"
                step="1"
                min="0"
                :rules="[(v) => v == null || v === '' || Number(v) >= 0 || 'Mínimo 0']"
              />
            </v-col>
            <v-col cols="6">
              <v-text-field
                v-model="durationMinutesPart"
                label="Minutos"
                prepend-inner-icon="mdi-timer-outline"
                type="number"
                step="5"
                min="0"
                :rules="[
                  (v) => v == null || v === '' || Number(v) >= 0 || 'Mínimo 0',
                  () =>
                    (localForm.duration_minutes >= 5 && localForm.duration_minutes <= 480) ||
                    'Entre 5 min y 8 h en total',
                ]"
              />
            </v-col>
            <v-col cols="12" sm="8">
              <v-text-field
                v-model="priceAmount"
                :label="`Precio (${localForm.currency ?? 'CUP'})`"
                prepend-inner-icon="mdi-cash-outline"
                type="number"
                step="0.01"
                min="0"
                :rules="[(v) => v == null || v === '' || Number(v) >= 0 || 'Mínimo 0']"
              />
            </v-col>
            <v-col cols="12" sm="4">
              <v-select
                v-model="localForm.currency"
                :items="currencyOptions"
                item-title="text"
                item-value="value"
                label="Moneda"
                prepend-inner-icon="mdi-cash-multiple"
                :rules="[(v) => !!v || 'Requerido']"
              />
            </v-col>
          </v-row>
          <div class="service-form__duration">
            <div class="service-form__duration-head">
              <span class="service-form__duration-label">
                <v-icon size="18">mdi-clock-outline</v-icon>
                Duración aproximada
              </span>
              <span class="service-form__duration-total font-numeric">
                {{ durationLabel }}
              </span>
            </div>
            <div class="service-form__duration-presets">
              <v-chip
                v-for="preset in durationPresets"
                :key="preset"
                clickable
                size="small"
                :color="localForm.duration_minutes === preset ? 'primary' : undefined"
                :variant="localForm.duration_minutes === preset ? 'flat' : 'tonal'"
                @click="localForm.duration_minutes = preset"
              >
                {{ formatDuration(preset) }}
              </v-chip>
            </div>
          </div>
          <div class="service-form__color">
            <span class="service-form__color-label">
              <v-icon size="18">mdi-palette-outline</v-icon>
              Color
            </span>
            <input
              v-model="localForm.color"
              type="color"
              class="service-form__swatch"
              aria-label="Color del servicio"
            >
            <span class="service-form__hex font-numeric">
              {{ localForm.color?.toUpperCase() }}
            </span>
          </div>
        </div>

        <div class="form-actions">
          <v-btn variant="outlined" type="button" @click="emit('close')">Cancelar</v-btn>
          <v-btn
            color="primary"
            variant="flat"
            class="service-form__submit"
            type="submit"
            :prepend-icon="editing ? 'mdi-content-save-outline' : 'mdi-plus'"
            :loading="submitting"
            :disabled="!localForm.name?.trim()"
          >
            {{ editing ? 'Guardar' : 'Crear' }}
          </v-btn>
        </div>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { useServiceCategoryStore } from '../stores/service-category.store';
import type { Service, ServiceCurrency, CreateServiceDTO } from '../types/service.types';

const props = defineProps<{
  visible: boolean;
  service?: Service | null;
  /** Si se pasa, solo esas categorías son seleccionables (p.ej. las del empleado) */
  allowedCategoryIds?: string[];
}>();

const emit = defineEmits<{
  close: [];
  save: [dto: CreateServiceDTO];
}>();

const categoryStore = useServiceCategoryStore();

const editing = ref(false);
const submitting = ref(false);
const formRef = ref();

const localForm = reactive<CreateServiceDTO>({
  name: '',
  description: '',
  duration_minutes: 30,
  price: 0,
  currency: 'CUP',
  color: '#FC4C13',
  category_id: '',
  max_participants: 1,
});

const categoryOptions = computed(() =>
  categoryStore.activeCategories
    .filter((c) => !props.allowedCategoryIds?.length || props.allowedCategoryIds.includes(c.id))
    .map((c) => ({
      value: c.id,
      text: c.name,
    })),
);

const currencyOptions: { value: ServiceCurrency; text: string }[] = [
  { value: 'CUP', text: 'CUP' },
  { value: 'USD', text: 'USD' },
];

/** Monto en unidades de la moneda elegida; `localForm.price` guarda centavos. */
const priceAmount = computed<number>({
  get: () => localForm.price / 100,
  set: (value: number) => {
    const amount = Number(value);
    localForm.price = Number.isFinite(amount) ? Math.round(amount * 100) : 0;
  },
});

/**
 * La duración se elige en horas + minutos, pero se sigue guardando como
 * total en `localForm.duration_minutes`. Escribir 75 en minutos se lleva
 * automáticamente a horas (1 h 15 min).
 */
const durationHours = computed<number>({
  get: () => Math.floor(localForm.duration_minutes / 60),
  set: (value: number) => {
    const hours = Math.max(0, Math.floor(Number(value) || 0));
    localForm.duration_minutes = hours * 60 + (localForm.duration_minutes % 60);
  },
});

const durationMinutesPart = computed<number>({
  get: () => localForm.duration_minutes % 60,
  set: (value: number) => {
    const minutes = Math.max(0, Math.floor(Number(value) || 0));
    localForm.duration_minutes = Math.floor(localForm.duration_minutes / 60) * 60 + minutes;
  },
});

function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

const durationLabel = computed(() => formatDuration(localForm.duration_minutes));

const durationPresets = [15, 30, 45, 60, 90, 120, 180];

watch(
  () => props.service,
  (s) => {
    if (s) {
      editing.value = true;
      localForm.name = s.name;
      localForm.description = s.description ?? '';
      localForm.duration_minutes = s.duration_minutes;
      localForm.price = s.price;
      localForm.currency = s.currency ?? 'CUP';
      localForm.color = s.color;
      localForm.category_id = s.category_id;
      localForm.max_participants = s.max_participants;
    } else {
      editing.value = false;
      localForm.name = '';
      localForm.description = '';
      localForm.duration_minutes = 30;
      localForm.price = 0;
      localForm.currency = 'CUP';
      localForm.color = '#FC4C13';
      localForm.category_id = '';
      localForm.max_participants = 1;
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (!categoryStore.categories.length) categoryStore.fetchCategories();
});

async function onSubmit() {
  if (submitting.value) return;
  const { valid } = await formRef.value.validate();
  if (!valid) return;
  const name = (localForm.name ?? '').trim();
  if (!name) return;
  submitting.value = true;
  const payload: CreateServiceDTO = { ...localForm, name };
  emit('save', payload);
  submitting.value = false;
}
</script>

<style scoped>
/* Mismo lenguaje visual que CategoryForm */
.service-form {
  padding: 24px;
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
  color: rgb(var(--v-theme-on-surface));
}

.service-form :deep(.v-field) {
  border-radius: 12px;
}

.service-form__form :deep(.v-label),
.service-form__form :deep(.v-field-label) {
  font-weight: 600;
}

/* Header */
.form-header {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 20px;
}

.form-header__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex: 0 0 42px;
  border-radius: 12px;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 14%, transparent);
  color: rgb(var(--v-theme-primary));
  border: 1px solid color-mix(in srgb, rgb(var(--v-theme-primary)) 30%, transparent);
}

.form-header__title {
  font-size: 17px;
  font-weight: 600;
  margin: 0;
  letter-spacing: -0.01em;
}

.form-header__subtitle {
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.62);
  margin: 4px 0 0;
}

/* Body */
.form-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.service-form__form {
  display: flex;
  flex-direction: column;
}

.service-form__row {
  margin: 0 -6px;
}

.service-form__row :deep(.v-col) {
  padding: 0 6px;
}

.service-form__duration {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  background: rgb(var(--v-theme-on-surface), 0.03);
  border: 1px solid rgb(var(--v-theme-on-surface), 0.06);
}

.service-form__duration-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.service-form__duration-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface), 0.72);
}

.service-form__duration-total {
  font-size: 13px;
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
  font-variant-numeric: tabular-nums;
}

.service-form__duration-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.service-form__duration-presets :deep(.v-chip) {
  height: 34px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.service-form__color {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  background: rgb(var(--v-theme-on-surface), 0.03);
  border: 1px solid rgb(var(--v-theme-on-surface), 0.06);
}

.service-form__color-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 auto;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface), 0.72);
}

.service-form__swatch {
  flex: 0 0 auto;
  width: 56px;
  height: 40px;
  padding: 2px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.14);
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
}

.service-form__swatch::-webkit-color-swatch-wrapper {
  padding: 0;
}

.service-form__swatch::-webkit-color-swatch {
  border: none;
  border-radius: 7px;
}

.service-form__swatch::-moz-color-swatch {
  border: none;
  border-radius: 7px;
}

.service-form__hex {
  min-width: 76px;
  padding: 5px 8px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.1);
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-align: center;
  color: rgb(var(--v-theme-on-surface), 0.72);
}

/* Actions */
.form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid rgb(var(--v-border));
}

.service-form__submit {
  min-width: 136px;
  font-weight: 700;
}

@media (max-width: 600px) {
  .service-form {
    padding: 16px;
  }
  .form-actions :deep(.v-btn) {
    flex: 1;
    min-height: 46px;
  }
}
</style>
