<template>
  <v-dialog
    :model-value="modelValue"
    :fullscreen="!mdAndUp"
    max-width="920"
    transition="dialog-bottom-transition"
    @update:model-value="onDialogUpdate"
  >
    <v-card class="qrc">
      <div class="qrc__head">
        <div class="qrc__head-copy">
          <span class="qrc__kicker">Cierre de cita</span>
          <h2 class="qrc__title">Escanear QR del cliente</h2>
        </div>
        <v-btn
          class="qrc__close"
          icon="mdi-close"
          variant="tonal"
          size="small"
          aria-label="Cerrar escáner"
          @click="closeDialog"
        />
      </div>

      <div class="qrc__body" :class="{ 'qrc__body--poster': view !== 'scan' }">
        <!-- Cartel de cierre -->
        <template v-if="view === 'success' || view === 'already'">
          <div class="qrc__poster" :class="`qrc__poster--${view}`">
            <span class="qrc__badge" :class="`qrc__badge--${view}`">
              <v-icon
                :icon="view === 'success' ? 'mdi-check' : 'mdi-alert-circle-check-outline'"
                size="42"
                :color="view === 'success' ? 'success' : 'warning'"
                aria-hidden="true"
              />
            </span>
            <h2 class="qrc__poster-title">
              {{ view === 'success' ? 'Cita cerrada por QR' : 'Esta cita ya fue cerrada' }}
            </h2>
            <p class="qrc__poster-sub">
              {{
                view === 'success'
                  ? 'La asistencia quedó registrada.'
                  : 'Este código ya fue escaneado anteriormente.'
              }}
            </p>

            <dl v-if="result" class="qrc__poster-details">
              <div class="qrc__poster-row">
                <dt>Cliente</dt>
                <dd>{{ result.customer_name }}</dd>
              </div>
              <div class="qrc__poster-row">
                <dt>Servicio</dt>
                <dd>{{ result.service_name }}</dd>
              </div>
              <div v-if="result.employee_name" class="qrc__poster-row">
                <dt>Con</dt>
                <dd>{{ result.employee_name }}</dd>
              </div>
              <div class="qrc__poster-row">
                <dt>Fecha</dt>
                <dd>{{ resultDateLabel }} · {{ resultTimeLabel }}</dd>
              </div>
            </dl>
          </div>

          <div class="qrc__poster-actions">
            <v-btn
              color="primary"
              variant="flat"
              size="large"
              prepend-icon="mdi-qrcode-scan"
              @click="scanAnother"
            >
              Escanear otra cita
            </v-btn>
            <v-btn variant="outlined" size="large" @click="closeDialog">Cerrar</v-btn>
          </div>
        </template>

        <!-- Escaneo -->
        <template v-else>
          <div class="qrc__scan">
            <div class="qrc__frame">
              <video
                ref="videoRef"
                class="qrc__video"
                autoplay
                muted
                playsinline
              />
              <span class="qrc__guide" aria-hidden="true">
                <span class="qrc__corner qrc__corner--tl" />
                <span class="qrc__corner qrc__corner--tr" />
                <span class="qrc__corner qrc__corner--bl" />
                <span class="qrc__corner qrc__corner--br" />
                <span v-if="cameraActive && !processing" class="qrc__scanline" />
              </span>

              <div v-if="cameraActive && !processing" class="qrc__status-chip" aria-hidden="true">
                <v-icon size="16">mdi-qrcode</v-icon>
                <span>Apunta al código del cliente</span>
              </div>

              <div v-if="!cameraActive && !cameraError" class="qrc__frame-overlay">
                <v-progress-circular indeterminate size="36" width="3" />
                <span>Iniciando cámara…</span>
              </div>

              <div v-else-if="cameraError" class="qrc__frame-overlay qrc__frame-overlay--error">
                <span class="qrc__error-icon">
                  <v-icon size="30" color="error" aria-hidden="true">
                    mdi-camera-off-outline
                  </v-icon>
                </span>
                <p class="qrc__camera-error">{{ cameraError }}</p>
                <v-btn
                  size="small"
                  variant="tonal"
                  prepend-icon="mdi-refresh"
                  @click="startCamera"
                >
                  Reintentar
                </v-btn>
              </div>

              <div v-if="processing" class="qrc__frame-overlay qrc__frame-overlay--processing">
                <v-progress-circular
                  indeterminate
                  size="40"
                  width="3"
                  color="primary"
                />
                <span>Cerrando cita…</span>
              </div>

              <div v-if="errorMsg && !processing" class="qrc__error-chip" role="alert">
                <v-icon size="18" aria-hidden="true">mdi-alert-circle</v-icon>
                <span class="qrc__error-chip-text">{{ errorMsg }}</span>
                <button
                  type="button"
                  class="qrc__error-chip-close"
                  aria-label="Descartar mensaje"
                  @click="errorMsg = null"
                >
                  <v-icon size="16" aria-hidden="true">mdi-close</v-icon>
                </button>
              </div>
            </div>

            <div class="qrc__side">
              <div v-if="cameraActive" class="qrc__controls">
                <v-btn
                  class="qrc__ctrl-btn"
                  variant="tonal"
                  size="small"
                  :color="torchOn ? 'primary' : undefined"
                  :prepend-icon="torchOn ? 'mdi-flashlight-off' : 'mdi-flashlight'"
                  :disabled="!supportsTorch"
                  @click="toggleTorch"
                >
                  {{ torchOn ? 'Linterna no' : 'Linterna' }}
                </v-btn>
                <v-btn
                  v-if="hasMultipleCameras"
                  class="qrc__ctrl-btn"
                  variant="tonal"
                  size="small"
                  prepend-icon="mdi-cameraswitch"
                  @click="switchCamera"
                >
                  Cambiar cámara
                </v-btn>
              </div>

              <div class="qrc__manual">
                <button
                  type="button"
                  class="qrc__manual-toggle"
                  :aria-expanded="manualOpen"
                  @click="manualOpen = !manualOpen"
                >
                  <v-icon size="18" aria-hidden="true">mdi-keyboard-outline</v-icon>
                  <span class="qrc__manual-label">¿Sin cámara? Ingresa el código</span>
                  <v-icon size="18" aria-hidden="true" class="qrc__manual-chevron">
                    {{ manualOpen ? 'mdi-chevron-up' : 'mdi-chevron-down' }}
                  </v-icon>
                </button>
                <div v-if="manualOpen" class="qrc__manual-body">
                  <p class="qrc__manual-desc">
                    Está en el QR del cliente: podés dictarlo o pegarlo acá.
                  </p>
                  <form class="qrc__manual-form" @submit.prevent="submitManual">
                    <v-text-field
                      v-model="manualCode"
                      class="qrc__manual-input"
                      density="comfortable"
                      variant="outlined"
                      hide-details
                      placeholder="Código de la cita"
                      autocomplete="off"
                      autocapitalize="none"
                      spellcheck="false"
                      :disabled="processing"
                    />
                    <v-btn
                      type="submit"
                      color="primary"
                      variant="flat"
                      size="large"
                      prepend-icon="mdi-qrcode"
                      :loading="processing"
                      :disabled="!manualCode.trim()"
                    >
                      Cerrar cita
                    </v-btn>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <canvas ref="canvasRef" class="qrc__canvas" aria-hidden="true" />
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { useBookingStore } from '../stores/booking.store';
import { parseQrPayload } from '../utils/qr';
import { formatDate } from '@/shared/utils/format';
import type { QrCloseResult } from '../types/booking.types';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  closed: [result: QrCloseResult];
}>();

type ScannerView = 'scan' | 'success' | 'already';

const bookingStore = useBookingStore();
const { mdAndUp } = useDisplay();

const view = ref<ScannerView>('scan');
const result = ref<QrCloseResult | null>(null);
const processing = ref(false);
const errorMsg = ref<string | null>(null);
const cameraError = ref<string | null>(null);
const cameraActive = ref(false);
const manualCode = ref('');
const manualOpen = ref(false);
const torchOn = ref(false);
const supportsTorch = ref(false);
const hasMultipleCameras = ref(false);
const facingMode = ref<'environment' | 'user'>('environment');

const videoRef = ref<HTMLVideoElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

type JsQrDecode = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  opts?: { inversionAttempts?: string },
) => { data: string } | null;

let stream: MediaStream | null = null;
let decodeTimer: number | undefined;
let jsQRDecoder: JsQrDecode | null = null;

const resultDateLabel = computed(() => (result.value?.date ? formatDate(result.value.date) : ''));
const resultTimeLabel = computed(() => result.value?.start_time?.slice(0, 5) ?? '');

function onDialogUpdate(value: boolean) {
  if (!value) {
    stopCamera();
  }
  emit('update:modelValue', value);
}

function closeDialog() {
  stopCamera();
  emit('update:modelValue', false);
}

function resetState() {
  view.value = 'scan';
  result.value = null;
  processing.value = false;
  errorMsg.value = null;
  cameraError.value = null;
  manualCode.value = '';
  // En pantallas bajas el ingreso manual arranca colapsado para no
  // tapar el encuadre; en altas/desktop queda abierto.
  manualOpen.value = window.innerHeight >= 720;
  torchOn.value = false;
}

async function loadDecoder() {
  if (!jsQRDecoder) {
    const mod = await import('jsqr');
    jsQRDecoder = mod.default as unknown as JsQrDecode;
  }
  return jsQRDecoder;
}

function stopDecodeLoop() {
  if (decodeTimer !== undefined) {
    window.clearInterval(decodeTimer);
    decodeTimer = undefined;
  }
}

function stopCamera() {
  stopDecodeLoop();
  if (stream) {
    for (const track of stream.getTracks()) track.stop();
    stream = null;
  }
  if (videoRef.value) videoRef.value.srcObject = null;
  cameraActive.value = false;
  supportsTorch.value = false;
  torchOn.value = false;
}

async function startCamera() {
  stopCamera();
  cameraError.value = null;

  if (!window.isSecureContext) {
    cameraError.value =
      'La cámara solo funciona en una conexión segura (HTTPS). Ingresa el código manualmente.';
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.value =
      'Este dispositivo no permite acceder a la cámara. Ingresa el código manualmente.';
    return;
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: facingMode.value },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
  } catch (e) {
    cameraError.value = describeCameraError(e);
    return;
  }

  const video = videoRef.value;
  if (!video) return;
  video.srcObject = stream;
  try {
    await video.play();
  } catch {
    // El stream sigue vivo; el loop de decodificación ignora frames sin video listo.
  }
  cameraActive.value = true;

  const track = stream.getVideoTracks()[0];
  const caps = track?.getCapabilities() as { torch?: boolean } | undefined;
  supportsTorch.value = !!caps?.torch;

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    hasMultipleCameras.value = devices.filter((d) => d.kind === 'videoinput').length > 1;
  } catch {
    hasMultipleCameras.value = false;
  }

  const decode = await loadDecoder().catch(() => null);
  if (!decode) {
    cameraError.value = 'No se pudo cargar el lector de QR. Ingresa el código manualmente.';
    return;
  }

  stopDecodeLoop();
  decodeTimer = window.setInterval(() => decodeFrame(decode), 280);
}

function describeCameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError') {
    return 'Permiso de cámara denegado. Actívalo en los ajustes del navegador o ingresa el código manualmente.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No se encontró una cámara en este dispositivo. Ingresa el código manualmente.';
  }
  if (name === 'NotReadableError') {
    return 'La cámara está siendo usada por otra aplicación. Ciérrala e inténtalo de nuevo.';
  }
  return 'No se pudo acceder a la cámara. Ingresa el código manualmente.';
}

function decodeFrame(decode: JsQrDecode) {
  if (processing.value || view.value !== 'scan') return;
  const video = videoRef.value;
  const canvas = canvasRef.value;
  if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;

  const maxWidth = 720;
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const width = Math.round(video.videoWidth * scale);
  const height = Math.round(video.videoHeight * scale);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(video, 0, 0, width, height);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, width, height);
  } catch {
    return;
  }

  const code = decode(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  if (!code?.data) return;

  const token = parseQrPayload(code.data);
  if (token) {
    void handleToken(token);
  }
  // QR ajenos a Nexo (URLs, Wi-Fi, etc.) se ignoran en silencio.
}

async function handleToken(token: string) {
  if (processing.value) return;
  processing.value = true;
  errorMsg.value = null;
  stopDecodeLoop();

  try {
    const res = await bookingStore.completeBookingByQr(token);
    result.value = res;
    view.value = res.already_completed ? 'already' : 'success';
    stopCamera();
    emit('closed', res);
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : 'No se pudo cerrar la cita.';
  } finally {
    processing.value = false;
  }
}

function submitManual() {
  const token = parseQrPayload(manualCode.value);
  if (!token) {
    errorMsg.value = 'Ingresa un código de cita válido (lo verás en el QR del cliente).';
    return;
  }
  void handleToken(token);
}

function scanAnother() {
  resetState();
  void nextTick(() => startCamera());
}

async function toggleTorch() {
  const track = stream?.getVideoTracks()[0];
  if (!track) return;
  const next = !torchOn.value;
  try {
    await track.applyConstraints({
      advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
    } as MediaTrackConstraints);
    torchOn.value = next;
  } catch {
    supportsTorch.value = false;
  }
}

function switchCamera() {
  facingMode.value = facingMode.value === 'environment' ? 'user' : 'environment';
  void startCamera();
}

function onVisibilityChange() {
  if (!props.modelValue) return;
  if (document.hidden) {
    stopCamera();
  } else if (view.value === 'scan') {
    void startCamera();
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      resetState();
      await nextTick();
      void startCamera();
    } else {
      stopCamera();
    }
  },
);

document.addEventListener('visibilitychange', onVisibilityChange);
onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  stopCamera();
});
</script>

<style scoped>
.qrc {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background:
    linear-gradient(180deg, rgb(var(--v-theme-primary), 0.08), transparent 260px),
    rgb(var(--v-theme-background));
}

.qrc__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: calc(14px + env(safe-area-inset-top, 0px)) 14px 16px 22px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.08);
  flex-shrink: 0;
}

.qrc__head-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.qrc__kicker {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.qrc__title {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.01em;
}

.qrc__close {
  flex-shrink: 0;
  margin-top: 2px;
}

.qrc__body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  padding: 18px 20px calc(20px + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.qrc__body--poster {
  overflow-y: auto;
  justify-content: center;
}

/* Vista de escaneo: columna sin scroll en móvil (el encuadre absorbe
   el espacio libre; controles e ingreso manual quedan fijos abajo). */
.qrc__scan {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.qrc__side {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}

.qrc__frame {
  position: relative;
  flex: 1 1 auto;
  min-height: 170px;
  border-radius: 24px;
  overflow: hidden;
  background: #000;
  box-shadow:
    inset 0 0 0 1px rgb(255 255 255 / 0.1),
    0 18px 44px rgb(0 0 0 / 0.28);
}

.qrc__video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Guía por esquinas: oscurece el exterior y marca el encuadre. */
.qrc__guide {
  position: absolute;
  inset: 13% 11%;
  box-shadow: 0 0 0 999px rgb(0 0 0 / 0.38);
  pointer-events: none;
}

.qrc__corner {
  position: absolute;
  width: 30px;
  height: 30px;
  border: 3px solid rgb(255 255 255 / 0.95);
  filter: drop-shadow(0 1px 3px rgb(0 0 0 / 0.45));
}

.qrc__corner--tl {
  top: 0;
  left: 0;
  border-right: 0;
  border-bottom: 0;
  border-top-left-radius: 14px;
}

.qrc__corner--tr {
  top: 0;
  right: 0;
  border-left: 0;
  border-bottom: 0;
  border-top-right-radius: 14px;
}

.qrc__corner--bl {
  bottom: 0;
  left: 0;
  border-right: 0;
  border-top: 0;
  border-bottom-left-radius: 14px;
}

.qrc__corner--br {
  bottom: 0;
  right: 0;
  border-left: 0;
  border-top: 0;
  border-bottom-right-radius: 14px;
}

.qrc__scanline {
  position: absolute;
  left: 10%;
  right: 10%;
  top: 12%;
  height: 3px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgb(var(--v-theme-primary)), transparent);
  box-shadow: 0 0 14px rgb(var(--v-theme-primary), 0.85);
  animation: qrc-scan 2.2s ease-in-out infinite alternate;
}

@keyframes qrc-scan {
  from {
    top: 10%;
    opacity: 0.55;
  }
  to {
    top: 88%;
    opacity: 1;
  }
}

.qrc__status-chip {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 999px;
  border: 1px solid rgb(255 255 255 / 0.16);
  background: rgb(0 0 0 / 0.55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
}

.qrc__frame-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 20px;
  text-align: center;
  color: #fff;
  background: rgb(0 0 0 / 0.55);
}

.qrc__frame-overlay--processing {
  background: rgb(0 0 0 / 0.45);
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
}

.qrc__error-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgb(var(--v-theme-error), 0.16);
  border: 1px solid rgb(var(--v-theme-error), 0.35);
}

.qrc__camera-error {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  max-width: 340px;
}

.qrc__controls {
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
}

.qrc__ctrl-btn.v-btn {
  border-radius: 999px;
  min-height: 38px;
  padding: 0 16px;
  font-weight: 600;
}

/* Error como chip sobre el video: no empuja el layout. */
.qrc__error-chip {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 12px;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 8px 10px 12px;
  border-radius: 14px;
  border: 1px solid rgb(255 255 255 / 0.18);
  background: color-mix(in srgb, rgb(var(--v-theme-error)) 88%, black);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  box-shadow: 0 10px 24px rgb(0 0 0 / 0.35);
}

.qrc__error-chip-text {
  flex: 1;
  min-width: 0;
}

.qrc__error-chip-close {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 0;
  display: grid;
  place-items: center;
  background: rgb(255 255 255 / 0.16);
  color: #fff;
  cursor: pointer;
}

.qrc__manual {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.1);
  border-radius: 18px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.06);
}

.qrc__manual-toggle {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  color: rgb(var(--v-theme-on-surface), 0.82);
  cursor: pointer;
}

.qrc__manual-label {
  font-size: 13px;
  font-weight: 700;
}

.qrc__manual-chevron {
  margin-left: auto;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.qrc__manual-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 2px;
}

.qrc__manual-desc {
  margin: 0 0 6px;
  font-size: 12px;
  line-height: 1.45;
  color: rgb(var(--v-theme-on-surface), 0.6);
}

/* Input y botón a todo el ancho, apilados: el código es largo
   (48 caracteres) y necesita una línea completa para leerse/pegar. */
.qrc__manual-form {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  width: 100%;
}

.qrc__manual-input {
  flex: 1 1 auto;
  width: 100%;
  max-width: 100%;
}

.qrc__manual-input :deep(.v-input__control),
.qrc__manual-input :deep(.v-field) {
  width: 100%;
}

.qrc__manual-input :deep(.v-field) {
  min-height: 60px;
  border-radius: 14px;
}

.qrc__manual-input :deep(input) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 16px;
  letter-spacing: 0.02em;
}

.qrc__manual-form .v-btn {
  align-self: stretch;
  width: 100%;
  max-width: 100%;
  border-radius: 999px;
  min-height: 52px;
  font-weight: 700;
}

.qrc__canvas {
  display: none;
}

.qrc__poster {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
  padding: 36px 8px 8px;
}

.qrc__badge {
  width: 92px;
  height: 92px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  margin-bottom: 8px;
  animation: qrc-pop 0.45s cubic-bezier(0.2, 1.4, 0.3, 1) both;
}

.qrc__badge--success {
  background: rgb(var(--v-theme-success), 0.14);
  border: 2px solid rgb(var(--v-theme-success), 0.45);
  box-shadow: 0 0 0 8px rgb(var(--v-theme-success), 0.07);
}

.qrc__badge--already {
  background: rgb(var(--v-theme-warning), 0.16);
  border: 2px solid rgb(var(--v-theme-warning), 0.45);
  box-shadow: 0 0 0 8px rgb(var(--v-theme-warning), 0.07);
}

@keyframes qrc-pop {
  from {
    transform: scale(0.55);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.qrc__poster-title {
  margin: 0;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.015em;
  line-height: 1.15;
}

.qrc__poster-sub {
  margin: 0;
  color: rgb(var(--v-theme-on-surface), 0.65);
  font-size: 14px;
}

.qrc__poster-details {
  width: 100%;
  max-width: 380px;
  margin-top: 14px;
  padding: 4px 0;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.1);
  border-radius: 18px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 10px 28px rgb(0 0 0 / 0.07);
  overflow: hidden;
  text-align: left;
}

.qrc__poster-row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  font-size: 14px;
  padding: 11px 18px;
}

.qrc__poster-row + .qrc__poster-row {
  border-top: 1px solid rgb(var(--v-theme-on-surface), 0.08);
}

.qrc__poster-row dt {
  color: rgb(var(--v-theme-on-surface), 0.6);
}

.qrc__poster-row dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
}

.qrc__poster-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 380px;
  width: 100%;
  margin: 0 auto;
}

.qrc__poster-actions .v-btn {
  border-radius: 999px;
  min-height: 52px;
  font-weight: 700;
}

@media (prefers-reduced-motion: reduce) {
  .qrc__scanline,
  .qrc__badge {
    animation: none;
  }
}

@media (max-width: 520px) {
  .qrc__manual-form {
    flex-direction: column;
  }

  .qrc__manual-form .v-btn {
    width: 100%;
  }
}

/* Horizontal apaisado (celular acostado): cámara a la izquierda,
   controles/manual en riel derecho con scroll propio. */
@media (min-width: 600px) and (max-height: 540px) {
  .qrc__body {
    max-width: none;
  }

  .qrc__scan {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(280px, 1fr);
    gap: 16px;
  }

  .qrc__frame {
    flex: none;
    min-height: 0;
    height: 100%;
  }

  .qrc__side {
    overflow-y: auto;
    padding-right: 2px;
  }
}

/* Desktop: diálogo centrado (no fullscreen) en dos columnas. */
@media (min-width: 960px) {
  .qrc {
    max-height: 92dvh;
  }

  .qrc__body {
    max-width: none;
  }

  .qrc__scan {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(300px, 0.85fr);
    gap: 20px;
    align-items: stretch;
  }

  .qrc__frame {
    flex: none;
    min-height: 340px;
  }

  .qrc__side {
    overflow-y: auto;
    min-height: 0;
    padding-right: 2px;
  }
}
</style>
