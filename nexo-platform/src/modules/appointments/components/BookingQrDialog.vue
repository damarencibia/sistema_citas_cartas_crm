<template>
  <v-dialog
    :model-value="modelValue"
    max-width="440"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="xl">
      <div class="bqd__head">
        <span class="bqd__title">Código QR de tu cita</span>
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          aria-label="Cerrar"
          @click="emit('update:modelValue', false)"
        />
      </div>
      <v-card-text class="bqd__body">
        <BookingQrCard
          v-if="token"
          :token="token"
          :customer-name="customerName"
          :service-name="serviceName"
          :date-label="dateLabel"
          :time-label="timeLabel"
        />
      </v-card-text>
      <v-card-actions class="bqd__actions">
        <v-spacer />
        <v-btn color="primary" variant="flat" @click="emit('update:modelValue', false)">
          Listo
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import BookingQrCard from './BookingQrCard.vue';

withDefaults(
  defineProps<{
    modelValue: boolean;
    token?: string | null;
    customerName?: string;
    serviceName?: string;
    dateLabel?: string;
    timeLabel?: string;
  }>(),
  { token: null, customerName: '', serviceName: '', dateLabel: '', timeLabel: '' },
);

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();
</script>

<style scoped>
.bqd__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 8px 4px 20px;
}

.bqd__title {
  font-weight: 700;
  font-size: 16px;
}

.bqd__body {
  padding-top: 8px;
}

.bqd__actions {
  padding: 0 16px 14px;
}
</style>
