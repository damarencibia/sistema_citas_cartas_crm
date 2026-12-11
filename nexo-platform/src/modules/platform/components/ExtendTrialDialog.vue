<template>
  <v-dialog v-model="open" max-width="420">
    <v-card class="platform-dialog">
      <div class="platform-dialog__head">
        <span class="platform-dialog__icon">
          <v-icon size="22">mdi-calendar-plus</v-icon>
        </span>
        <div class="min-width-0">
          <div class="text-h6 font-weight-bold platform-dialog__title">Extender prueba</div>
          <div v-if="tenantName" class="text-body-2 text-medium-emphasis text-truncate">
            {{ tenantName }}
          </div>
        </div>
      </div>

      <v-card-text class="platform-dialog__body">
        <v-text-field
          v-model.number="days"
          type="number"
          min="1"
          step="1"
          label="Días a agregar"
          hint="Se suman a partir de hoy o del vencimiento actual del trial."
          persistent-hint
        />
        <div class="d-flex ga-2 mt-4">
          <v-btn
            v-for="preset in presets"
            :key="preset"
            size="small"
            variant="tonal"
            rounded="pill"
            @click="days = preset"
          >
            +{{ preset }} días
          </v-btn>
        </div>
      </v-card-text>

      <v-card-actions class="platform-dialog__actions">
        <v-spacer />
        <v-btn variant="text" :disabled="saving" @click="open = false">Cancelar</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          prepend-icon="mdi-check"
          :loading="saving"
          :disabled="!days || days <= 0 || saving"
          @click="submit"
        >
          Extender
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { usePlatformStore } from '../stores/platform.store';
import { useNotification } from '@/shared/composables/useNotification';

const props = withDefaults(
  defineProps<{
    tenantId: string;
    tenantName?: string;
    defaultDays?: number;
  }>(),
  {
    tenantName: '',
    defaultDays: 15,
  },
);

const emit = defineEmits<{ saved: [] }>();

const open = defineModel<boolean>({ default: false });
const store = usePlatformStore();
const notify = useNotification();
const days = ref(props.defaultDays);
const presets = [7, 15, 30];

const saving = computed(() => store.saving);

watch(open, (isOpen) => {
  if (isOpen) days.value = props.defaultDays;
});

async function submit() {
  if (!days.value || days.value <= 0) return;
  try {
    await store.extendTrial(props.tenantId, Math.trunc(days.value));
    notify.success(`Prueba extendida ${Math.trunc(days.value)} días`);
    emit('saved');
    open.value = false;
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo extender la prueba');
  }
}
</script>
