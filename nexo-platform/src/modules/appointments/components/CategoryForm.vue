<template>
  <v-dialog
    :model-value="visible"
    max-width="560"
    persistent
    @update:model-value="emit('close')"
  >
    <v-card class="category-form">
      <!-- Header -->
      <div class="form-header">
        <span class="form-header__icon">
          <v-icon>{{ localForm.icon || 'mdi-shape-outline' }}</v-icon>
        </span>
        <div class="flex-grow-1">
          <h3 class="form-header__title">
            {{ editing ? 'Editar Categoría' : 'Nueva Categoría' }}
          </h3>
          <p class="form-header__subtitle">
            {{ editing ? 'Actualiza nombre, descripción e icono.' : 'Crea una categoría para organizar servicios.' }}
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

      <v-form ref="formRef" @submit.prevent="onSubmit">
        <div class="form-body">
          <v-text-field
            v-model="localForm.name"
            label="Nombre de la categoría"
            placeholder="Ej. Cortes, Color, Tratamientos"
            :rules="[(v) => !!v?.trim() || 'Requerido']"
            maxlength="60"
            counter
            autofocus
          />
          <v-textarea
            v-model="localForm.description"
            label="Descripción (opcional)"
            placeholder="Qué servicios incluye esta categoría…"
            rows="2"
            auto-grow
            maxlength="240"
            counter
          />

          <div class="form-section">
            <label class="form-label">Icono</label>
            <div class="icon-grid">
              <button
                v-for="option in iconOptions"
                :key="option.value"
                type="button"
                class="icon-option"
                :class="{ 'icon-option--active': localForm.icon === option.value }"
                :title="option.title"
                @click="localForm.icon = option.value"
              >
                <v-icon size="20">{{ option.value }}</v-icon>
                <span>{{ option.title }}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="form-actions">
          <v-btn variant="outlined" type="button" @click="emit('close')">
            Cancelar
          </v-btn>
          <v-btn
            color="primary"
            variant="flat"
            type="submit"
            :loading="submitting"
            :disabled="!localForm.name?.trim()"
          >
            <v-icon start size="18">{{ editing ? 'mdi-check' : 'mdi-plus' }}</v-icon>
            {{ editing ? 'Guardar' : 'Crear' }}
          </v-btn>
        </div>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue';
import type { ServiceCategory, CreateServiceCategoryDTO } from '../types/service-category.types';

const props = defineProps<{
  visible: boolean;
  category?: ServiceCategory | null;
}>();

const emit = defineEmits<{
  close: [];
  save: [dto: CreateServiceCategoryDTO];
}>();

const editing = ref(false);
const submitting = ref(false);
const formRef = ref();

const localForm = reactive<CreateServiceCategoryDTO>({
  name: '',
  description: '',
  icon: 'mdi-tag-outline',
});

const iconOptions = [
  { title: 'Etiqueta', value: 'mdi-tag-outline' },
  { title: 'Estrella', value: 'mdi-star-outline' },
  { title: 'Tijeras', value: 'mdi-content-cut' },
  { title: 'Peine', value: 'mdi-comb' },
  { title: 'Gotas', value: 'mdi-water' },
  { title: 'Mano', value: 'mdi-hand-back-right-outline' },
  { title: 'Rostro', value: 'mdi-face-man-outline' },
  { title: 'Cepillo', value: 'mdi-brush' },
  { title: 'Sparkles', value: 'mdi-sparkles' },
];

watch(
  () => props.category,
  (c) => {
    if (c) {
      editing.value = true;
      localForm.name = c.name;
      localForm.description = c.description ?? '';
      localForm.icon = c.icon || 'mdi-tag-outline';
    } else {
      editing.value = false;
      localForm.name = '';
      localForm.description = '';
      localForm.icon = 'mdi-tag-outline';
    }
  },
  { immediate: true },
);

watch(
  () => props.visible,
  (v) => {
    if (!v) submitting.value = false;
  },
);

async function onSubmit() {
  if (submitting.value) return;
  const { valid } = await formRef.value.validate();
  if (!valid) return;
  const name = (localForm.name ?? '').trim();
  if (!name) return;
  submitting.value = true;
  emit('save', {
    ...localForm,
    name,
    description: (localForm.description ?? '').trim(),
    icon: localForm.icon || 'mdi-tag-outline',
  });
  // El padre cierra/await; no bloqueamos permanentemente el botón.
  submitting.value = false;
}
</script>

<style scoped lang="scss">
.category-form {
  padding: 24px;
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
  color: var(--text-primary);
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
  color: var(--text-muted);
  margin: 4px 0 0;
}

/* Body */
.form-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
}

.icon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 8px;
}

.icon-option {
  all: unset;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  border-radius: 10px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
  color: var(--text-muted);
  cursor: pointer;
  transition:
    border-color 0.12s ease,
    background 0.12s ease,
    color 0.12s ease;
  font-size: 11px;
  font-weight: 600;
  text-align: center;
}

.icon-option:hover {
  border-color: rgb(var(--v-border-strong));
  color: var(--text-primary);
}

.icon-option--active {
  border-color: rgb(var(--v-theme-primary));
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 12%, transparent);
  color: rgb(var(--v-theme-primary));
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

@media (max-width: 600px) {
  .form-actions :deep(.v-btn) {
    flex: 1;
  }
}
</style>
