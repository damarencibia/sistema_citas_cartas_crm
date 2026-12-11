<template>
  <v-dialog v-model="open" max-width="520">
    <v-card class="platform-dialog">
      <div class="platform-dialog__head">
        <span class="platform-dialog__icon">
          <v-icon size="22">mdi-cash-plus</v-icon>
        </span>
        <div class="min-width-0">
          <div class="text-h6 font-weight-bold platform-dialog__title">Registrar pago</div>
          <div v-if="tenantName" class="text-body-2 text-medium-emphasis text-truncate">
            {{ tenantName }}
          </div>
        </div>
      </div>

      <v-card-text class="platform-dialog__body">
        <v-alert
          v-if="!plans.length"
          type="warning"
          variant="tonal"
          density="comfortable"
          class="mb-4"
        >
          No hay planes activos. Creá o activá uno antes de registrar pagos.
        </v-alert>

        <v-select
          v-model="form.planCode"
          :items="planItems"
          item-title="label"
          item-value="code"
          label="Plan"
          class="mb-2"
        />
        <div class="d-flex ga-2">
          <v-text-field
            v-model.number="form.amount"
            type="number"
            min="0"
            step="0.01"
            label="Monto"
            prefix="$"
            class="flex-grow-1"
          />
          <v-text-field
            :model-value="form.currency"
            label="Moneda"
            readonly
            style="max-width: 110px"
          />
        </div>
        <div class="d-flex ga-2">
          <v-select
            v-model="form.method"
            :items="methodItems"
            label="Método"
            class="flex-grow-1"
          />
          <v-text-field
            v-model="form.paidAt"
            type="date"
            label="Fecha de pago"
            class="flex-grow-1"
          />
        </div>
        <v-textarea
          v-model="form.notes"
          label="Notas (opcional)"
          rows="2"
          auto-grow
          class="mt-2"
        />

        <v-alert
          v-if="previewEnd"
          type="info"
          variant="tonal"
          density="compact"
          class="mt-2"
        >
          La suscripción quedará activa hasta el
          <strong>{{ formatDate(previewEnd, 'dd/MM/yyyy') }}</strong>.
        </v-alert>
      </v-card-text>

      <v-card-actions class="platform-dialog__actions">
        <v-spacer />
        <v-btn variant="text" :disabled="saving" @click="open = false">Cancelar</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          prepend-icon="mdi-check"
          :loading="saving"
          :disabled="!form.planCode || saving"
          @click="submit"
        >
          Registrar pago
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { usePlatformStore } from '../stores/platform.store';
import { useNotification } from '@/shared/composables/useNotification';
import { formatDate } from '@/shared/utils/format';
import type { PaymentMethod, PlatformPlan } from '../types/platform.types';

const props = withDefaults(
  defineProps<{
    tenantId: string;
    tenantName?: string;
    plans: PlatformPlan[];
    currentEnd?: string | null;
  }>(),
  {
    tenantName: '',
    currentEnd: null,
  },
);

const emit = defineEmits<{ saved: [] }>();

const open = defineModel<boolean>({ default: false });
const store = usePlatformStore();
const notify = useNotification();

const form = reactive({
  planCode: '',
  amount: 0,
  currency: 'USD',
  method: 'efectivo' as PaymentMethod,
  paidAt: todayIso(),
  notes: '',
});

const saving = computed(() => store.saving);

const planItems = computed(() =>
  props.plans.map((plan) => ({
    code: plan.code,
    label: `${plan.name} · $${Number(plan.price).toFixed(2)} ${plan.currency}`,
  })),
);

const methodItems = [
  { title: 'Efectivo', value: 'efectivo' },
  { title: 'Transferencia', value: 'transferencia' },
  { title: 'Otro', value: 'otro' },
];

const previewEnd = computed(() => {
  const plan = props.plans.find((item) => item.code === form.planCode);
  if (!plan) return null;
  const now = new Date();
  const current = props.currentEnd ? new Date(props.currentEnd) : now;
  const base = current.getTime() > now.getTime() ? current : now;
  const end = new Date(base);
  end.setMonth(end.getMonth() + plan.duration_months);
  return end;
});

watch(open, (isOpen) => {
  if (isOpen) reset();
});

watch(
  () => form.planCode,
  (code) => {
    const plan = props.plans.find((item) => item.code === code);
    if (plan) {
      form.amount = Number(plan.price);
      form.currency = plan.currency;
    }
  },
);

function todayIso(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function reset() {
  const first = props.plans[0];
  form.planCode = first?.code ?? '';
  form.amount = Number(first?.price ?? 0);
  form.currency = first?.currency ?? 'USD';
  form.method = 'efectivo';
  form.paidAt = todayIso();
  form.notes = '';
}

async function submit() {
  if (!form.planCode) return;
  const amount = Number(form.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    notify.error('Monto inválido');
    return;
  }
  try {
    await store.recordPayment({
      tenantId: props.tenantId,
      planCode: form.planCode,
      amount,
      currency: form.currency,
      method: form.method,
      paidAt: new Date(`${form.paidAt}T12:00:00`).toISOString(),
      notes: form.notes.trim() || null,
    });
    notify.success('Pago registrado y suscripción extendida');
    emit('saved');
    open.value = false;
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo registrar el pago');
  }
}
</script>
