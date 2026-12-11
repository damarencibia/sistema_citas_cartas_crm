<template>
  <Transition name="offline-sync">
    <div v-if="visible" class="offline-sync" :class="`offline-sync--${state}`">
      <section
        class="offline-sync__card"
        :role="state === 'offline' ? 'alert' : 'status'"
        aria-live="polite"
        aria-atomic="true"
      >
        <span class="offline-sync__icon" aria-hidden="true">
          <component :is="icon" :size="18" :stroke-width="2.1" />
        </span>

        <div class="offline-sync__copy">
          <strong class="offline-sync__title">{{ title }}</strong>
          <span class="offline-sync__message">{{ message }}</span>
        </div>

        <span
          v-if="pendingOpsCount > 0"
          class="offline-sync__count"
          :aria-label="`${pendingOpsCount} ${pendingOpsCount === 1 ? 'cambio' : 'cambios'} por sincronizar`"
        >
          {{ pendingOpsCount }}
        </span>

        <button
          v-if="canRetry"
          type="button"
          class="offline-sync__retry"
          :disabled="retryDisabled"
          @click="retry"
        >
          <RefreshCw :size="14" :stroke-width="2.2" aria-hidden="true" />
          <span>Reintentar</span>
        </button>
      </section>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CloudUpload, RefreshCw, WifiOff } from 'lucide-vue-next';
import { useAuthStore } from '@/shared/stores/auth.store';
import { flushOutbox, isOffline, isSyncing, pendingOpsCount } from '@/shared/offline/sync';

const authStore = useAuthStore();

const pendingLabel = computed(() =>
  pendingOpsCount.value === 1
    ? '1 cambio por sincronizar'
    : `${pendingOpsCount.value} cambios por sincronizar`,
);

const visible = computed(
  () => authStore.isAuthenticated && (isOffline.value || pendingOpsCount.value > 0 || isSyncing.value),
);

const state = computed<'offline' | 'syncing' | 'pending'>(() => {
  if (isOffline.value) return 'offline';
  if (isSyncing.value) return 'syncing';
  return 'pending';
});

const icon = computed(() => {
  if (state.value === 'offline') return WifiOff;
  if (state.value === 'syncing') return RefreshCw;
  return CloudUpload;
});

const title = computed(() => {
  if (state.value === 'offline') return 'Sin conexión';
  if (state.value === 'syncing') return 'Sincronizando cambios…';
  return 'Cambios pendientes';
});

const message = computed(() => {
  if (state.value === 'offline') {
    return pendingOpsCount.value > 0
      ? `${pendingLabel.value}. Se enviarán al recuperar conexión.`
      : 'Trabajando con datos locales.';
  }
  if (state.value === 'syncing') return pendingLabel.value;
  return `${pendingLabel.value}. Se reintentará automáticamente.`;
});

const canRetry = computed(() => pendingOpsCount.value > 0 && !isOffline.value);
const retryDisabled = computed(() => isSyncing.value || isOffline.value);

async function retry() {
  if (retryDisabled.value) return;
  await flushOutbox();
}
</script>

<style scoped>
.offline-sync {
  position: fixed;
  top: calc(var(--app-navbar-height, 52px) + var(--sb-content-gap, 12px) + env(safe-area-inset-top, 0px));
  right: 12px;
  left: 12px;
  z-index: 10020;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.offline-sync__card {
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  width: min(460px, 100%);
  min-height: 52px;
  padding: 9px 10px 9px 11px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 16px;
  background: rgba(var(--v-theme-surface), 0.96);
  color: rgb(var(--v-theme-on-surface));
  box-shadow:
    0 12px 36px rgb(0, 0, 0, 0.14),
    inset 0 1px 0 rgb(255, 255, 255, 0.08);
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  pointer-events: auto;
}

.offline-sync__icon {
  display: inline-grid;
  place-items: center;
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  border-radius: 11px;
  background: rgb(var(--v-theme-info), 0.12);
  color: rgb(var(--v-theme-info));
}

.offline-sync--offline .offline-sync__icon {
  background: rgb(var(--v-theme-warning), 0.13);
  color: rgb(var(--v-theme-warning));
}

.offline-sync--syncing .offline-sync__icon {
  background: rgb(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-primary));
}

.offline-sync--syncing .offline-sync__icon svg {
  animation: offline-sync-spin 0.9s linear infinite;
}

.offline-sync__copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
}

.offline-sync__title {
  overflow: hidden;
  font-size: 12.5px;
  line-height: 1.25;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.offline-sync__message {
  overflow: hidden;
  color: rgb(var(--v-theme-on-surface), 0.58);
  font-size: 11px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.offline-sync__count {
  display: inline-grid;
  place-items: center;
  flex: 0 0 auto;
  min-width: 24px;
  height: 24px;
  padding: 0 7px;
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.08);
  color: rgb(var(--v-theme-on-surface), 0.72);
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.offline-sync__retry {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex: 0 0 auto;
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.045);
  color: rgb(var(--v-theme-on-surface), 0.82);
  font: inherit;
  font-size: 11px;
  font-weight: 750;
  cursor: pointer;
}

.offline-sync__retry:hover:not(:disabled) {
  background: rgb(var(--v-theme-on-surface), 0.08);
}

.offline-sync__retry:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.offline-sync-enter-active,
.offline-sync-leave-active {
  transition:
    opacity 0.18s ease,
    translate 0.18s ease;
}

.offline-sync-enter-from,
.offline-sync-leave-to {
  opacity: 0;
  translate: 0 -8px;
}

@keyframes offline-sync-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 959px) {
  .offline-sync {
    top: calc(10px + env(safe-area-inset-top, 0px));
  }
}

@media (max-width: 520px) {
  .offline-sync__card {
    padding-inline: 9px;
  }

  .offline-sync__retry span {
    display: none;
  }

  .offline-sync__message {
    white-space: normal;
  }
}

@media (prefers-reduced-motion: reduce) {
  .offline-sync-enter-active,
  .offline-sync-leave-active,
  .offline-sync--syncing .offline-sync__icon svg {
    transition: none;
    animation: none;
  }
}
</style>
