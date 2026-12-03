<template>
  <div v-if="workspaceStore.canSwitch" class="sb-mode">
    <v-btn-toggle
      :model-value="workspaceStore.mode"
      class="sb-mode__toggle"
      mandatory
      divided
      density="compact"
      variant="tonal"
      color="primary"
      rounded="lg"
      @update:model-value="onChange"
    >
      <v-btn value="work" class="sb-mode__btn">Trabajo</v-btn>
      <v-btn value="admin" class="sb-mode__btn">Admin</v-btn>
    </v-btn-toggle>
  </div>
</template>

<script setup lang="ts">
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import type { WorkspaceMode } from '@/shared/stores/workspace.store';

const emit = defineEmits<{
  change: [mode: WorkspaceMode];
}>();

const workspaceStore = useWorkspaceStore();

function onChange(value: unknown) {
  if (value === 'work' || value === 'admin') emit('change', value);
}
</script>

<style scoped>
.sb-mode {
  width: 100%;
}

.sb-mode__toggle {
  width: 100%;
}

.sb-mode__toggle :deep(.v-btn) {
  flex: 1 1 0;
  min-width: 0;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}
</style>
