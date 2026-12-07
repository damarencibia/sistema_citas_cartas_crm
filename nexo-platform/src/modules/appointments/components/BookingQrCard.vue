<template>
  <div class="bqr">
    <div class="bqr__head">
      <v-icon size="20" aria-hidden="true">mdi-qrcode</v-icon>
      <span>Tu código de llegada</span>
    </div>

    <img
      v-if="qrDataUrl"
      :src="qrDataUrl"
      alt="Código QR de tu cita"
      class="bqr__img"
      width="220"
      height="220"
    />
    <div v-else class="bqr__fallback" role="img" aria-label="Código QR de tu cita">
      <v-progress-circular indeterminate size="28" width="3" />
    </div>

    <p class="bqr__hint">
      Muestra este código al llegar a tu cita: el personal lo escaneará para cerrar tu asistencia.
    </p>

    <dl v-if="detailLines.length" class="bqr__details">
      <div v-for="line in detailLines" :key="line.label" class="bqr__detail">
        <dt>{{ line.label }}</dt>
        <dd>{{ line.value }}</dd>
      </div>
    </dl>

    <div class="bqr__code">
      <span class="bqr__code-label">Código</span>
      <code class="bqr__code-value">{{ token }}</code>
      <v-btn
        size="x-small"
        variant="tonal"
        prepend-icon="mdi-content-copy"
        :aria-label="copied ? 'Código copiado' : 'Copiar código'"
        @click="copyCode"
      >
        {{ copied ? 'Copiado' : 'Copiar' }}
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import QRCode from 'qrcode';
import { buildQrPayload } from '../utils/qr';

const props = withDefaults(
  defineProps<{
    /** Token opaco de la cita (bookings.qr_token). */
    token: string;
    customerName?: string;
    serviceName?: string;
    dateLabel?: string;
    timeLabel?: string;
  }>(),
  { customerName: '', serviceName: '', dateLabel: '', timeLabel: '' },
);

const qrDataUrl = ref('');
const copied = ref(false);
let copyTimer: number | undefined;

const detailLines = computed(() => {
  const lines: { label: string; value: string }[] = [];
  if (props.serviceName) lines.push({ label: 'Servicio', value: props.serviceName });
  if (props.customerName) lines.push({ label: 'Cliente', value: props.customerName });
  if (props.dateLabel) lines.push({ label: 'Fecha', value: props.dateLabel });
  if (props.timeLabel) lines.push({ label: 'Hora', value: props.timeLabel });
  return lines;
});

async function generateQr() {
  qrDataUrl.value = '';
  if (!props.token) return;
  try {
    qrDataUrl.value = await QRCode.toDataURL(buildQrPayload(props.token), {
      width: 640,
      // Zona silenciosa mínima de la norma QR: sin ella muchos lectores
      // (incluido el escáner de la app) no logran localizar el código.
      margin: 4,
      errorCorrectionLevel: 'M',
    });
  } catch {
    qrDataUrl.value = '';
  }
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(props.token);
    copied.value = true;
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    copied.value = false;
  }
}

watch(() => props.token, generateQr, { immediate: true });
</script>

<style scoped>
.bqr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.bqr__head {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  font-size: 15px;
}

.bqr__img,
.bqr__fallback {
  width: min(220px, 64vw);
  height: auto;
  aspect-ratio: 1;
  border-radius: 16px;
  background: #fff;
  padding: 10px;
  box-shadow: 0 8px 28px rgb(0 0 0 / 0.14);
}

.bqr__fallback {
  display: grid;
  place-items: center;
}

.bqr__hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface), 0.68);
  max-width: 320px;
}

.bqr__details {
  width: 100%;
  max-width: 340px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgb(var(--v-theme-on-surface), 0.05);
  text-align: left;
}

.bqr__detail {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
}

.bqr__detail dt {
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.bqr__detail dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
}

.bqr__code {
  width: 100%;
  max-width: 340px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px 8px 14px;
  border: 1px dashed rgb(var(--v-theme-on-surface), 0.28);
  border-radius: 12px;
}

.bqr__code-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.55);
  flex-shrink: 0;
}

.bqr__code-value {
  flex: 1;
  min-width: 0;
  font-size: 11px;
  word-break: break-all;
  text-align: left;
  user-select: all;
}
</style>
