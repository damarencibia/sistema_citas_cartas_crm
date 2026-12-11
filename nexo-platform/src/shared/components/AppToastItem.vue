<template>
  <article
    class="app-toast"
    :class="`app-toast--${variant}`"
    :style="cardStyle"
    :role="variant === 'error' || variant === 'warning' ? 'alert' : 'status'"
    :aria-live="variant === 'error' || variant === 'warning' ? 'assertive' : 'polite'"
    aria-atomic="true"
    @mouseenter="
      hovered = true;
      pauseTimer();
    "
    @mouseleave="
      hovered = false;
      syncTimer();
    "
    @focusin="
      focused = true;
      pauseTimer();
    "
    @focusout="
      focused = false;
      syncTimer();
    "
  >
    <div class="app-toast__icon" aria-hidden="true">
      <v-icon :icon="icon" :color="variant" size="22" />
    </div>

    <div class="app-toast__body">
      <div class="app-toast__title">{{ title }}</div>
      <div v-if="toast.message" class="app-toast__message">{{ toast.message }}</div>
    </div>

    <button
      type="button"
      class="app-toast__close"
      aria-label="Cerrar notificación"
      @click="close"
    >
      <v-icon icon="mdi-close" size="18" aria-hidden="true" />
    </button>
  </article>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { ToastNotification, ToastVariant } from '@/shared/stores/ui.store';

type ToastVariantName = ToastVariant;

const props = defineProps<{
  toast: ToastNotification;
  index: number;
  total: number;
}>();

const emit = defineEmits<{
  close: [];
}>();

const ICONS: Record<ToastVariantName, string> = {
  success: 'mdi-check-circle',
  error: 'mdi-alert-circle',
  warning: 'mdi-alert',
  info: 'mdi-information',
};

const TITLES: Record<ToastVariantName, string> = {
  success: 'Listo',
  error: 'No se pudo completar',
  warning: 'Revisa esto',
  info: 'Información',
};

const variant = computed<ToastVariantName>(() => {
  const color = props.toast.color;
  return color === 'success' || color === 'error' || color === 'warning' || color === 'info'
    ? color
    : 'info';
});

const icon = computed(() => props.toast.icon || ICONS[variant.value]);
const title = computed(() => props.toast.title || TITLES[variant.value]);
const timeout = computed(() =>
  variant.value === 'error' || variant.value === 'warning' ? 8000 : 4000,
);
const cardStyle = computed(() => ({
  '--toast-index': props.index,
  '--toast-offset': `${Math.min(props.index, 5) * 10}px`,
  '--toast-scale': String(1 - Math.min(props.index, 5) * 0.018),
  zIndex: props.total - props.index,
}));

let timer: ReturnType<typeof setTimeout> | null = null;
let remaining = 0;
let startedAt = 0;
let timerPaused = false;

const hovered = ref(false);
const focused = ref(false);

function clearTimer() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function startTimer() {
  clearTimer();
  if (remaining <= 0) return;

  startedAt = Date.now();
  timer = setTimeout(close, remaining);
}

function restartTimer() {
  clearTimer();
  timerPaused = false;
  remaining = timeout.value;
  startTimer();
}

function pauseTimer() {
  if (timerPaused) return;

  if (timer !== null) clearTimer();
  remaining = Math.max(0, remaining - (Date.now() - startedAt));
  timerPaused = true;
}

function syncTimer() {
  if (hovered.value || focused.value) {
    pauseTimer();
    return;
  }

  if (timerPaused) {
    timerPaused = false;
    startTimer();
  }
}

function close() {
  clearTimer();
  timerPaused = false;
  emit('close');
}

watch(() => props.toast.id, restartTimer, { immediate: true });

onBeforeUnmount(clearTimer);
</script>

<style scoped>
.app-toast {
  --toast-accent: rgb(var(--v-theme-info));

  position: relative;
  grid-area: 1 / 1;
  align-self: end;

  display: flex;
  align-items: flex-start;
  gap: 10px;

  box-sizing: border-box;
  width: 100%;
  min-height: 72px;
  max-width: 100%;
  padding: 10px 12px;

  border: 1px solid rgb(var(--v-theme-on-surface), 0.1);
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
  background: color-mix(in srgb, rgb(var(--v-theme-surface)) 98%, transparent);
  color: rgb(var(--v-theme-on-surface));
  box-shadow:
    0 12px 32px rgb(0 0 0 / 0.14),
    0 2px 8px rgb(0 0 0 / 0.08),
    inset 0 1px 0 rgb(255 255 255 / 0.05);

  transform: translateY(calc(var(--toast-offset, 0px) * -1)) scale(var(--toast-scale, 1));
  transform-origin: bottom right;

  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  transition:
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.18s ease,
    border-color 0.18s ease;
}

.app-toast:hover {
  border-color: color-mix(in srgb, var(--toast-accent) 42%, rgb(var(--v-theme-on-surface), 0.12));
  box-shadow:
    0 22px 58px rgb(0 0 0 / 0.22),
    0 5px 18px rgb(0 0 0 / 0.12),
    inset 0 1px 0 rgb(255 255 255 / 0.05);
}

.app-toast--success {
  --toast-accent: rgb(var(--v-theme-success));
}

.app-toast--error {
  --toast-accent: rgb(var(--v-theme-error));
}

.app-toast--warning {
  --toast-accent: rgb(var(--v-theme-warning));
}

.app-toast--info {
  --toast-accent: rgb(var(--v-theme-info));
}

.app-toast__icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--toast-accent) 13%, transparent);
}

.app-toast__body {
  flex: 1;
  min-width: 0;
  padding-top: 1px;
}

.app-toast__title {
  margin-bottom: 3px;
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.app-toast__message {
  color: rgb(var(--v-theme-on-surface), 0.76);
  font-size: 0.875rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.app-toast__close {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  margin: -4px -4px 0 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  opacity: 0.62;
  transition:
    background-color 0.16s ease,
    opacity 0.16s ease;
}

.app-toast__close:hover {
  background: rgb(var(--v-theme-on-surface), 0.08);
  opacity: 1;
}

.app-toast__close:focus-visible {
  outline: 2px solid var(--toast-accent);
  outline-offset: 2px;
  opacity: 1;
}

.app-toast-enter-active,
.app-toast-leave-active {
  transition:
    opacity 0.28s ease,
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.app-toast-enter-from {
  opacity: 0;
  transform: translateX(14px) translateY(4px) scale(0.96);
}

.app-toast-leave-to {
  opacity: 0;
  transform: translateX(8px) scale(0.98);
}

.app-toast-move {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.v-theme--dark .app-toast {
  border-color: rgb(var(--v-theme-on-surface), 0.14);
  box-shadow:
    0 20px 52px rgb(0 0 0 / 0.42),
    0 4px 16px rgb(0 0 0 / 0.28),
    inset 0 1px 0 rgb(255 255 255 / 0.04);
}

@media (max-width: 600px) {
  .app-toast {
    min-height: 72px;
    padding: 10px 12px;
    border-radius: 14px;
  }

  .app-toast__close {
    width: 44px;
    height: 44px;
    margin: -6px -4px 0 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-toast,
  .app-toast__close,
  .app-toast-enter-active,
  .app-toast-leave-active,
  .app-toast-move {
    transition: none;
  }

  .app-toast-enter-from,
  .app-toast-leave-to {
    transform: none;
  }
}
</style>
