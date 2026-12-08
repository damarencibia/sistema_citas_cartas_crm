<template>
  <v-dialog
    :model-value="modelValue"
    :fullscreen="!mdAndUp"
    :max-width="mdAndUp ? 620 : 920"
    transition="dialog-bottom-transition"
    @update:model-value="onDialogUpdate"
  >
    <v-card class="qrc">
      <div class="qrc__head">
        <div class="qrc__head-copy">
          <span class="qrc__kicker">Cierre de cita</span>
          <h2 class="qrc__title">
            {{ mdAndUp ? 'Cerrar cita con código' : 'Escanear QR del cliente' }}
          </h2>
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
              {{
                view === 'success'
                  ? mdAndUp
                    ? 'Cita cerrada con código'
                    : 'Cita cerrada por QR'
                  : 'Esta cita ya fue cerrada'
              }}
            </h2>
            <p class="qrc__poster-sub">
              {{
                view === 'success'
                  ? 'La asistencia quedó registrada.'
                  : 'Este código ya fue utilizado anteriormente.'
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
              :prepend-icon="mdAndUp ? 'mdi-keyboard-outline' : 'mdi-qrcode-scan'"
              @click="scanAnother"
            >
              {{ mdAndUp ? 'Cerrar otra cita' : 'Escanear otra cita' }}
            </v-btn>
            <v-btn variant="outlined" size="large" @click="closeDialog">Cerrar</v-btn>
          </div>
        </template>

        <!-- Confirmación: resumen de la cita antes de cerrar -->
        <template v-else-if="view === 'confirm' && preview">
          <div class="qrc__poster qrc__poster--confirm">
            <span class="qrc__badge qrc__badge--confirm">
              <v-icon size="42" color="primary" aria-hidden="true">mdi-qrcode-check</v-icon>
            </span>
            <h2 class="qrc__poster-title">Confirmar cierre</h2>
            <p class="qrc__poster-sub">
              Revisa que el cliente y el especialista coincidan antes de cerrar.
            </p>

            <dl class="qrc__poster-details">
              <div class="qrc__poster-row">
                <dt>Cliente</dt>
                <dd>{{ preview.customer_name }}</dd>
              </div>
              <div class="qrc__poster-row">
                <dt>Servicio</dt>
                <dd>{{ preview.service_name }}</dd>
              </div>
              <div v-if="preview.employee_name" class="qrc__poster-row">
                <dt>Con</dt>
                <dd>{{ preview.employee_name }}</dd>
              </div>
              <div class="qrc__poster-row">
                <dt>Fecha</dt>
                <dd>{{ previewDateLabel }} · {{ previewTimeLabel }}</dd>
              </div>
            </dl>

            <p v-if="errorMsg" class="qrc__code-error" role="alert">
              <v-icon size="18" aria-hidden="true">mdi-alert-circle</v-icon>
              <span>{{ errorMsg }}</span>
            </p>
          </div>

          <div class="qrc__poster-actions">
            <v-btn
              color="primary"
              variant="flat"
              size="large"
              prepend-icon="mdi-check-decagram"
              :loading="processing"
              :disabled="processing"
              @click="confirmClose"
            >
              Confirmar cierre
            </v-btn>
            <v-btn variant="outlined" size="large" :disabled="processing" @click="scanAnother">
              Cancelar
            </v-btn>
          </div>
        </template>

        <!-- Bloqueo: el QR no es del especialista que escanea -->
        <template v-else-if="view === 'blocked'">
          <div class="qrc__poster qrc__poster--blocked">
            <span class="qrc__badge qrc__badge--blocked">
              <v-icon size="42" color="error" aria-hidden="true">mdi-account-cancel-outline</v-icon>
            </span>
            <h2 class="qrc__poster-title">No puedes cerrar esta cita</h2>
            <p class="qrc__poster-sub">{{ blockReason }}</p>

            <dl v-if="preview" class="qrc__poster-details">
              <div class="qrc__poster-row">
                <dt>Cliente</dt>
                <dd>{{ preview.customer_name }}</dd>
              </div>
              <div class="qrc__poster-row">
                <dt>Servicio</dt>
                <dd>{{ preview.service_name }}</dd>
              </div>
              <div v-if="preview.employee_name" class="qrc__poster-row">
                <dt>Con</dt>
                <dd>{{ preview.employee_name }}</dd>
              </div>
              <div class="qrc__poster-row">
                <dt>Fecha</dt>
                <dd>{{ previewDateLabel }} · {{ previewTimeLabel }}</dd>
              </div>
            </dl>
          </div>

          <div class="qrc__poster-actions">
            <v-btn
              color="primary"
              variant="flat"
              size="large"
              :prepend-icon="mdAndUp ? 'mdi-keyboard-outline' : 'mdi-qrcode-scan'"
              @click="scanAnother"
            >
              {{ mdAndUp ? 'Probar otro código' : 'Escanear otro código' }}
            </v-btn>
            <v-btn variant="outlined" size="large" @click="closeDialog">Cerrar</v-btn>
          </div>
        </template>

        <!-- Escaneo por QR (solo móvil) -->
        <template v-else-if="!mdAndUp">
          <div class="qrc__scan">
            <div ref="frameRef" class="qrc__frame">
              <video ref="videoRef" class="qrc__video" autoplay muted playsinline />
              <span class="qrc__guide" aria-hidden="true">
                <span class="qrc__corner qrc__corner--tl" />
                <span class="qrc__corner qrc__corner--tr" />
                <span class="qrc__corner qrc__corner--bl" />
                <span class="qrc__corner qrc__corner--br" />
              </span>

              <div v-if="cameraActive && !processing" class="qrc__status-chip" aria-hidden="true">
                <v-icon size="16">
                  {{ slowHint ? 'mdi-image-filter-center-focus' : 'mdi-qrcode' }}
                </v-icon>
                <span>
                  {{
                    slowHint ? 'Acerca el código y evita reflejos' : 'Apunta al código del cliente'
                  }}
                </span>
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
                <v-btn size="small" variant="tonal" prepend-icon="mdi-refresh" @click="startCamera">
                  Reintentar
                </v-btn>
              </div>

              <div v-if="processing" class="qrc__frame-overlay qrc__frame-overlay--processing">
                <v-progress-circular indeterminate size="40" width="3" color="primary" />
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
                <div
                  v-if="zoomOptions.length > 1"
                  class="qrc__zoom"
                  role="group"
                  aria-label="Lente de la cámara"
                >
                  <button
                    v-for="option in zoomOptions"
                    :key="option"
                    type="button"
                    class="qrc__zoom-btn"
                    :class="{ 'qrc__zoom-btn--on': isActiveZoom(option) }"
                    :aria-pressed="isActiveZoom(option)"
                    :aria-label="`Lente ${formatZoom(option)}`"
                    @click="setZoom(option)"
                  >
                    {{ formatZoom(option) }}
                  </button>
                </div>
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

        <!-- Código (desktop): sin cámara, solo ingreso manual -->
        <div v-else class="qrc__code">
          <span class="qrc__code-icon" aria-hidden="true">
            <v-icon size="30">mdi-keyboard-outline</v-icon>
          </span>
          <div class="qrc__code-head">
            <h3 class="qrc__code-title">Ingresa el código de la cita</h3>
            <p class="qrc__code-desc">
              Está en el QR del cliente. Escríbelo o pégalo tal cual: la cita se cerrará y la
              asistencia quedará registrada.
            </p>
          </div>
          <form class="qrc__manual-form qrc__code-form" @submit.prevent="submitManual">
            <v-text-field
              ref="codeInputRef"
              v-model="manualCode"
              class="qrc__manual-input"
              density="comfortable"
              variant="outlined"
              hide-details
              placeholder="Código de la cita"
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              autofocus
              :disabled="processing"
              @keydown.enter.prevent="submitManual"
            />
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              size="large"
              prepend-icon="mdi-check"
              :loading="processing"
              :disabled="!manualCode.trim()"
            >
              Cerrar cita
            </v-btn>
          </form>
          <p v-if="errorMsg && !processing" class="qrc__code-error" role="alert">
            <v-icon size="18" aria-hidden="true">mdi-alert-circle</v-icon>
            <span>{{ errorMsg }}</span>
          </p>
        </div>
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
import type { QrClosePreview, QrCloseResult } from '../types/booking.types';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  closed: [result: QrCloseResult];
}>();

type ScannerView = 'scan' | 'confirm' | 'blocked' | 'success' | 'already';

interface ZoomRange {
  min: number;
  max: number;
  step: number;
}

/** Lentes que suelen exponer los teléfonos vía la capacidad de zoom. */
const ZOOM_PRESETS = [0.5, 0.6, 1, 2] as const;
const ZOOM_STORAGE_KEY = 'nexo.qr.zoom';

const bookingStore = useBookingStore();
const { mdAndUp } = useDisplay();

const view = ref<ScannerView>('scan');
const result = ref<QrCloseResult | null>(null);
/** Resumen validado antes de cerrar (RPC preview_booking_by_qr). */
const preview = ref<QrClosePreview | null>(null);
/** Token leído, pendiente de confirmación. */
const pendingToken = ref<string | null>(null);
/** Motivo por el que este usuario no puede cerrar la cita escaneada. */
const blockReason = ref<string | null>(null);
const processing = ref(false);
const errorMsg = ref<string | null>(null);
const cameraError = ref<string | null>(null);
const cameraActive = ref(false);
/** Tras varios segundos sin lecturas, cambia la guía por un consejo útil. */
const slowHint = ref(false);
const manualCode = ref('');
const manualOpen = ref(false);
const torchOn = ref(false);
const supportsTorch = ref(false);
const hasMultipleCameras = ref(false);
const facingMode = ref<'environment' | 'user'>('environment');
/** Rango de zoom (lentes) que reporta la cámara activa, si lo soporta. */
const zoomRange = ref<ZoomRange | null>(null);
const zoomValue = ref(1);

const videoRef = ref<HTMLVideoElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const frameRef = ref<HTMLElement | null>(null);
const codeInputRef = ref<{ focus: () => void } | null>(null);

function focusCodeInput() {
  void nextTick(() => codeInputRef.value?.focus?.());
}

type JsQrDecode = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  opts?: { inversionAttempts?: string },
) => { data: string } | null;

type NativeBarcodeDetector = {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
};

type BarcodeDetectorCtor = {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
};

let stream: MediaStream | null = null;
let decodeTimer: number | undefined;
let jsQRDecoder: JsQrDecode | null = null;
let nativeDetector: NativeBarcodeDetector | null = null;
/** Evita solapar lecturas si una decodificación tarda más que el intervalo. */
let decoding = false;
let scanStartedAt = 0;

const resultDateLabel = computed(() => (result.value?.date ? formatDate(result.value.date) : ''));
const resultTimeLabel = computed(() => result.value?.start_time?.slice(0, 5) ?? '');
const previewDateLabel = computed(() => (preview.value?.date ? formatDate(preview.value.date) : ''));
const previewTimeLabel = computed(() => preview.value?.start_time?.slice(0, 5) ?? '');

/** Lentes disponibles: el más amplio que reporte la cámara + presets en rango. */
const zoomOptions = computed<number[]>(() => {
  const range = zoomRange.value;
  if (!range) return [];

  const options = new Set<number>([snapZoom(range.min, range)]);
  for (const preset of ZOOM_PRESETS) {
    const value = snapZoom(preset, range);
    // Solo si el preset cae dentro del rango real (sin quedar pegado al mínimo).
    if (preset <= range.max + 0.001 && Math.abs(value - preset) <= 0.051) {
      options.add(value);
    }
  }
  return [...options].sort((a, b) => a - b);
});

function formatZoom(value: number): string {
  return `${value}×`;
}

function isActiveZoom(value: number): boolean {
  return Math.abs(zoomValue.value - value) < 0.001;
}

/** Ajusta el valor al rango y al paso que acepta el track. */
function snapZoom(value: number, range: ZoomRange | null = zoomRange.value): number {
  if (!range) return value;
  const clamped = Math.min(range.max, Math.max(range.min, value));
  if (range.step <= 0) return clamped;
  const steps = Math.round((clamped - range.min) / range.step);
  const snapped = range.min + steps * range.step;
  return Math.round(Math.min(range.max, Math.max(range.min, snapped)) * 100) / 100;
}

function readStoredZoom(): number | null {
  try {
    const raw = window.localStorage.getItem(ZOOM_STORAGE_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function storeZoom(value: number) {
  try {
    window.localStorage.setItem(ZOOM_STORAGE_KEY, String(value));
  } catch {
    // Preferencia opcional: si el navegador bloquea storage, seguimos sin persistir.
  }
}

async function applyZoom(value: number, options: { persist?: boolean } = {}) {
  const track = stream?.getVideoTracks()[0];
  const range = zoomRange.value;
  if (!track || !range) return;

  const next = snapZoom(value, range);
  try {
    await track.applyConstraints({
      advanced: [{ zoom: next } as unknown as MediaTrackConstraintSet],
    } as MediaTrackConstraints);
    zoomValue.value = next;
    if (options.persist !== false) storeZoom(next);
  } catch {
    // El dispositivo rechazó el zoom: ocultamos los lentes y seguimos con la cámara normal.
    zoomRange.value = null;
    zoomValue.value = 1;
  }
}

function setZoom(value: number) {
  void applyZoom(value);
}

/** Lee las capacidades de zoom del track y aplica el lente inicial. */
async function setupZoom(
  track: MediaStreamTrack | undefined,
  zoom?: { min?: number; max?: number; step?: number },
) {
  const cap = zoom;
  const min = cap?.min;
  const max = cap?.max;
  if (!track || typeof min !== 'number' || typeof max !== 'number' || max <= min) {
    zoomRange.value = null;
    zoomValue.value = 1;
    return;
  }

  const range: ZoomRange = {
    min,
    max,
    step: typeof cap?.step === 'number' && cap.step > 0 ? cap.step : 0.1,
  };
  zoomRange.value = range;

  // Recordamos el último lente elegido; si no hay, arrancamos en el más amplio
  // (útil en cámaras donde solo el ultra gran angular enfoca bien el QR).
  const stored = readStoredZoom();
  const fallback = min < 1 ? min : 1;
  const preferred = stored !== null && stored >= min && stored <= max ? stored : fallback;
  zoomValue.value = snapZoom(preferred, range);
  await applyZoom(zoomValue.value, { persist: false });
}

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
  preview.value = null;
  pendingToken.value = null;
  blockReason.value = null;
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
  slowHint.value = false;
  nativeDetector = null;
  supportsTorch.value = false;
  torchOn.value = false;
  zoomRange.value = null;
  zoomValue.value = 1;
}

/** Fija el visor con su altura medida para que no se contraiga al abrir el ingreso manual. */
function syncFrameHeight() {
  const el = frameRef.value;
  if (!el) return;
  if (manualOpen.value) {
    const height = el.offsetHeight;
    if (height > 0) {
      el.style.flex = '0 0 auto';
      el.style.height = `${height}px`;
    }
  } else {
    el.style.flex = '';
    el.style.height = '';
  }
}

async function startCamera() {
  // En desktop este diálogo es solo de código: nunca se abre la cámara.
  if (mdAndUp.value) return;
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
  const caps = track?.getCapabilities() as
    { torch?: boolean; zoom?: { min?: number; max?: number; step?: number } } | undefined;
  supportsTorch.value = !!caps?.torch;
  await setupZoom(track, caps?.zoom);

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    hasMultipleCameras.value = devices.filter((d) => d.kind === 'videoinput').length > 1;
  } catch {
    hasMultipleCameras.value = false;
  }

  const decode = await loadDecoder().catch(() => null);
  nativeDetector = await createNativeDetector();
  if (!decode && !nativeDetector) {
    cameraError.value = 'No se pudo cargar el lector de QR. Ingresa el código manualmente.';
    return;
  }

  scanStartedAt = Date.now();
  slowHint.value = false;
  stopDecodeLoop();
  decodeTimer = window.setInterval(() => void decodeFrame(decode), 180);
}

/**
 * Detector nativo del navegador (Chrome/Edge Android lo incluyen):
 * es mucho más tolerante a desenfoque, ángulo y reflejos que jsQR.
 */
async function createNativeDetector(): Promise<NativeBarcodeDetector | null> {
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  if (!ctor) return null;
  try {
    const formats = await ctor.getSupportedFormats?.();
    if (formats && !formats.includes('qr_code')) return null;
    return new ctor({ formats: ['qr_code'] });
  } catch {
    return null;
  }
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

async function decodeFrame(decode: JsQrDecode | null) {
  if (decoding || processing.value || view.value !== 'scan') return;
  const video = videoRef.value;
  const canvas = canvasRef.value;
  if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;

  decoding = true;
  try {
    // Más resolución que antes: los QR pequeños en pantalla se leen mejor.
    const maxWidth = 1024;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);

    let raw: string | null = null;

    // 1) Detector nativo del navegador, si está disponible.
    if (nativeDetector) {
      try {
        const codes = await nativeDetector.detect(canvas);
        raw = codes[0]?.rawValue ?? null;
      } catch {
        // El navegador lo rechazó: seguimos solo con jsQR.
        nativeDetector = null;
      }
    }

    // 2) Fallback en JS puro (jsQR).
    if (!raw && decode) {
      let imageData: ImageData;
      try {
        imageData = ctx.getImageData(0, 0, width, height);
      } catch {
        return;
      }
      const code = decode(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      });
      raw = code?.data ?? null;
    }

    slowHint.value = !raw && Date.now() - scanStartedAt > 10000;
    if (!raw) return;

    const token = parseQrPayload(raw);
    if (!token) return;
    // QR ajenos a Nexo (URLs, Wi-Fi, etc.) se ignoran en silencio.
    slowHint.value = false;
    await handleToken(token);
  } finally {
    decoding = false;
  }
}

async function handleToken(token: string) {
  if (processing.value) return;
  processing.value = true;
  errorMsg.value = null;
  stopDecodeLoop();

  try {
    // La RPC de vista previa valida negocio/asignación/estado/fecha sin
    // mutar nada: una cita ajena se bloquea antes de cualquier cambio.
    const p = await bookingStore.previewBookingByQr(token);
    preview.value = p;
    pendingToken.value = token;

    if (p.already_completed) {
      result.value = previewToResult(p);
      view.value = 'already';
      stopCamera();
      emit('closed', result.value);
      return;
    }

    if (!p.can_close) {
      blockReason.value =
        p.block_reason ?? 'Esta cita no puede cerrarse desde este dispositivo.';
      view.value = 'blocked';
      stopCamera();
      return;
    }

    // Cita válida y asignada a este especialista: pedir confirmación.
    view.value = 'confirm';
    stopCamera();
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : 'No se pudo validar la cita.';
  } finally {
    processing.value = false;
    // Si la validación falló (red, token inválido…), la cámara sigue
    // abierta: reanudamos la lectura para poder reintentar sin reiniciar.
    if (view.value === 'scan' && cameraActive.value) {
      restartDecodeLoop();
    }
  }
}

/** Cierra la cita tras la confirmación del especialista. */
async function confirmClose() {
  const token = pendingToken.value;
  if (!token || processing.value) return;
  processing.value = true;
  errorMsg.value = null;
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

function previewToResult(p: QrClosePreview): QrCloseResult {
  return {
    booking_id: p.booking_id,
    status: p.status,
    already_completed: p.already_completed,
    customer_name: p.customer_name,
    service_name: p.service_name,
    employee_name: p.employee_name,
    date: p.date,
    start_time: p.start_time,
    end_time: p.end_time,
  };
}

function restartDecodeLoop() {
  if (view.value !== 'scan' || !cameraActive.value) return;
  stopDecodeLoop();
  decodeTimer = window.setInterval(() => void decodeFrame(jsQRDecoder), 180);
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
  if (mdAndUp.value) {
    focusCodeInput();
    return;
  }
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
  } else if (view.value === 'scan' && !mdAndUp.value) {
    void startCamera();
  }
}

watch(manualOpen, syncFrameHeight);

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      resetState();
      await nextTick();
      if (mdAndUp.value) focusCodeInput();
      else void startCamera();
      syncFrameHeight();
    } else {
      stopCamera();
    }
  },
);

// Si la ventana cambia de tamaño mientras el diálogo está abierto:
// desktop apaga la cámara; móvil la enciende si toca mostrar el escáner.
watch(mdAndUp, (desktop) => {
  if (desktop) {
    stopCamera();
  } else if (props.modelValue && view.value === 'scan') {
    void startCamera();
  }
});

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
  max-width: 620px;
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

/* Vista de escaneo: columna que aprovecha el alto disponible. Si el
   contenido no entra (móvil corto o ingreso manual abierto), el cuerpo
   scrollea para que controles e ingreso manual sigan accesibles. */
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

/* Lentes (zoom) disponibles en la cámara. Ocupan una fila completa. */
.qrc__zoom {
  display: flex;
  flex-basis: 100%;
  justify-content: center;
  gap: 6px;
}

.qrc__zoom-btn {
  min-width: 48px;
  height: 34px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.16);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease,
    color 140ms ease;
}

.qrc__zoom-btn:hover {
  border-color: rgb(var(--v-theme-primary), 0.55);
}

.qrc__zoom-btn--on {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}

.qrc__zoom-btn:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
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
  min-height: 44px;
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

/* ═══ Modo código (desktop, sin cámara) ═══ */
.qrc__code {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-top: 6px;
}

.qrc__code-icon {
  width: 58px;
  height: 58px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: rgb(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-primary));
}

.qrc__code-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.qrc__code-title {
  margin: 0;
  font-size: 18px;
  line-height: 1.3;
  font-weight: 700;
}

.qrc__code-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: rgb(var(--v-theme-on-surface), 0.65);
}

.qrc__code-form {
  gap: 12px;
}

.qrc__code-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0;
  padding: 12px 14px;
  border: 1px solid rgb(var(--v-theme-error), 0.35);
  border-radius: 14px;
  background: rgb(var(--v-theme-error), 0.1);
  color: rgb(var(--v-theme-error));
  font-size: 13px;
  line-height: 1.45;
}

/* Más aire en desktop: el diálogo ya no es un escáner a pantalla. */
@media (min-width: 960px) {
  .qrc__head {
    padding: 20px 20px 20px 28px;
  }

  .qrc__title {
    font-size: 22px;
  }

  .qrc__body {
    gap: 22px;
    padding: 26px 28px 30px;
  }

  .qrc__poster {
    padding-top: 22px;
  }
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

.qrc__badge--confirm {
  background: rgb(var(--v-theme-primary), 0.12);
  border: 2px solid rgb(var(--v-theme-primary), 0.4);
  box-shadow: 0 0 0 8px rgb(var(--v-theme-primary), 0.06);
}

.qrc__badge--blocked {
  background: rgb(var(--v-theme-error), 0.12);
  border: 2px solid rgb(var(--v-theme-error), 0.4);
  box-shadow: 0 0 0 8px rgb(var(--v-theme-error), 0.06);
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
  .qrc__badge {
    animation: none;
  }
}

@media (max-width: 959px) {
  /* Móvil: el encuadre puede encogerse y el cuerpo scrollea para que el
     ingreso manual nunca quede fuera de la pantalla. */
  .qrc__body {
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }

  .qrc__body::-webkit-scrollbar {
    display: none;
  }

  .qrc__frame {
    min-height: 140px;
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
