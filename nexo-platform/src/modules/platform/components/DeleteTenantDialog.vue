<template>
  <v-dialog v-model="open" max-width="540">
    <v-card class="platform-dialog">
      <div class="platform-dialog__head">
        <span class="platform-dialog__icon platform-dialog__icon--danger">
          <v-icon size="22">mdi-delete-outline</v-icon>
        </span>
        <div class="min-width-0">
          <div class="text-h6 font-weight-bold platform-dialog__title">Eliminar tenant</div>
          <div class="text-body-2 text-medium-emphasis text-truncate">
            {{ tenantName }}
            <span class="platform-dialog__slug">/{{ slug }}</span>
          </div>
        </div>
      </div>

      <v-card-text class="platform-dialog__body">
        <v-alert
          type="error"
          variant="tonal"
          density="comfortable"
          icon="mdi-alert-octagon-outline"
          class="mb-4"
        >
          <strong>Esta acción es permanente.</strong>
          No se puede deshacer: el negocio, sus usuarios y sus archivos se eliminan para siempre.
        </v-alert>

        <div v-if="summaryRows.length" class="delete-summary mb-4">
          <div v-for="row in summaryRows" :key="row.label" class="delete-summary__row">
            <v-icon size="18" color="medium-emphasis">{{ row.icon }}</v-icon>
            <span class="text-body-2">{{ row.label }}</span>
            <span class="delete-summary__value">{{ row.value }}</span>
          </div>
        </div>

        <div class="text-body-2 font-weight-medium mb-2">Se eliminará para siempre:</div>
        <ul class="delete-list text-body-2 text-medium-emphasis mb-5">
          <li>
            <v-icon size="16" color="error">mdi-close-circle-outline</v-icon>
            Las cuentas de acceso de <strong>todos los usuarios</strong> del negocio
          </li>
          <li>
            <v-icon size="16" color="error">mdi-close-circle-outline</v-icon>
            El logo y las imágenes almacenadas del negocio
          </li>
          <li>
            <v-icon size="16" color="error">mdi-close-circle-outline</v-icon>
            Citas, clientes, servicios, eventos, pagos y actividad registrados
          </li>
        </ul>

        <div class="text-body-2 mb-2">
          Para confirmar, escribe exactamente
          <code class="delete-confirm-code">Borrar {{ slug }}</code>
        </div>
        <v-text-field
          v-model="confirmInput"
          :placeholder="`Borrar ${slug}`"
          variant="outlined"
          density="comfortable"
          autocomplete="off"
          spellcheck="false"
          :error="confirmInput.trim().length > 0 && !matches"
          :error-messages="
            confirmInput.trim().length > 0 && !matches ? 'El texto no coincide con el slug del negocio' : undefined
          "
          @keydown.enter="matches && submit()"
        />
      </v-card-text>

      <v-card-actions class="platform-dialog__actions">
        <v-spacer />
        <v-btn variant="text" :disabled="saving" @click="open = false">Cancelar</v-btn>
        <v-btn
          color="error"
          variant="flat"
          prepend-icon="mdi-delete-outline"
          :loading="saving"
          :disabled="!matches || saving"
          @click="submit"
        >
          Eliminar tenant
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
    slug: string;
    usersCount?: number;
    bookingsCount?: number;
    customersCount?: number;
  }>(),
  {
    tenantName: '',
    usersCount: undefined,
    bookingsCount: undefined,
    customersCount: undefined,
  },
);

const emit = defineEmits<{ deleted: [] }>();

const open = defineModel<boolean>({ default: false });
const store = usePlatformStore();
const notify = useNotification();
const saving = computed(() => store.saving);

const confirmInput = ref('');
const matches = computed(
  () => confirmInput.value.trim().toLowerCase() === `borrar ${props.slug}`.trim().toLowerCase(),
);

const summaryRows = computed(() => {
  const rows: { icon: string; label: string; value: number }[] = [];
  if (props.usersCount !== undefined) {
    rows.push({ icon: 'mdi-account-group-outline', label: 'Usuarios a eliminar', value: props.usersCount });
  }
  if (props.bookingsCount !== undefined) {
    rows.push({ icon: 'mdi-calendar-check-outline', label: 'Citas registradas', value: props.bookingsCount });
  }
  if (props.customersCount !== undefined) {
    rows.push({ icon: 'mdi-account-multiple-outline', label: 'Clientes registrados', value: props.customersCount });
  }
  return rows;
});

watch(open, (isOpen) => {
  if (isOpen) confirmInput.value = '';
});

async function submit() {
  if (!matches.value || saving.value) return;
  try {
    const result = await store.deleteTenant(props.tenantId, `Borrar ${props.slug}`);
    emit('deleted');
    notify.success(`"${result.name}" eliminado definitivamente`);
    open.value = false;
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo eliminar el tenant');
  }
}
</script>

<style scoped>
.delete-summary {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.09);
  border-radius: 14px;
  padding: 6px 14px;
  background: rgba(var(--v-theme-on-surface), 0.025);
}

.delete-summary__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
}

.delete-summary__row + .delete-summary__row {
  border-top: 1px dashed rgba(var(--v-theme-on-surface), 0.08);
}

.delete-summary__value {
  margin-left: auto;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.delete-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}

.delete-list li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  line-height: 1.45;
}

.delete-confirm-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-error), 0.1);
  color: rgb(var(--v-theme-error));
  white-space: nowrap;
}
</style>
