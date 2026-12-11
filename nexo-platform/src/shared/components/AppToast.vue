<template>
  <TransitionGroup
    v-if="uiStore.toasts.length"
    name="app-toast"
    tag="div"
    class="app-toast-stack"
  >
    <AppToastItem
      v-for="(toast, index) in uiStore.toasts"
      :key="toast.id"
      :toast="toast"
      :index="index"
      :total="uiStore.toasts.length"
      @close="dismiss(toast.id)"
    />
  </TransitionGroup>
</template>

<script setup lang="ts">
import { useUiStore } from '@/shared/stores/ui.store';
import AppToastItem from '@/shared/components/AppToastItem.vue';

const uiStore = useUiStore();

function dismiss(id: string) {
  uiStore.dismissNotification(id);
}
</script>

<style scoped>
.app-toast-stack {
  position: fixed;
  right: max(16px, env(safe-area-inset-right, 0px));
  bottom: max(16px, env(safe-area-inset-bottom, 0px));
  z-index: 10000;

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  width: 320px;
  max-width: calc(100vw - 24px);
}

@media (max-width: 600px) {
  .app-toast-stack {
    right: 12px;
    bottom: calc(var(--sb-dock-clearance, calc(84px + env(safe-area-inset-bottom, 0px))) + 12px);
    left: 12px;
    width: auto;
    max-width: none;
  }
}
</style>
