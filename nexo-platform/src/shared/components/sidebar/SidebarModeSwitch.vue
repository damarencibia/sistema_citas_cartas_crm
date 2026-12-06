<template>
  <div
    v-if="workspaceStore.canSwitch"
    class="sb-mode"
    :class="{ 'sb-mode--collapsed': collapsed }"
  >
    <v-tooltip
      v-if="collapsed"
      location="right"
      :offset="12"
      :open-delay="120"
      :close-delay="80"
      :text="collapsedLabel"
    >
      <template #activator="{ props: tooltipProps }">
        <button
          v-bind="tooltipProps"
          type="button"
          class="sb-mode__mini"
          :class="{ 'sb-mode__mini--admin': isAdmin }"
          :aria-label="collapsedLabel"
          :aria-pressed="isAdmin"
          @click="select(isAdmin ? 'work' : 'admin')"
        >
          <v-icon size="18" aria-hidden="true">
            {{ isAdmin ? 'mdi-shield-account-outline' : 'mdi-briefcase-outline' }}
          </v-icon>
        </button>
      </template>
    </v-tooltip>

    <div
      v-else
      class="sb-mode__control"
      role="group"
      aria-label="Cambiar de modo"
    >
      <span
        class="sb-mode__thumb"
        :class="{ 'sb-mode__thumb--admin': isAdmin }"
        aria-hidden="true"
      />

      <button
        type="button"
        class="sb-mode__btn"
        :class="{ 'sb-mode__btn--active': !isAdmin }"
        :aria-pressed="!isAdmin"
        @click="select('work')"
      >
        <v-icon class="sb-mode__icon" aria-hidden="true">mdi-briefcase-outline</v-icon>
        <span class="sb-mode__text">Trabajo</span>
      </button>

      <button
        type="button"
        class="sb-mode__btn"
        :class="{ 'sb-mode__btn--active': isAdmin }"
        :aria-pressed="isAdmin"
        @click="select('admin')"
      >
        <v-icon class="sb-mode__icon" aria-hidden="true">mdi-shield-account-outline</v-icon>
        <span class="sb-mode__text">Admin</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import type { WorkspaceMode } from '@/shared/stores/workspace.store';

withDefaults(
  defineProps<{
    collapsed?: boolean;
  }>(),
  { collapsed: false },
);

const emit = defineEmits<{
  change: [mode: WorkspaceMode];
}>();

const workspaceStore = useWorkspaceStore();

const isAdmin = computed(() => workspaceStore.mode === 'admin');

const collapsedLabel = computed(() =>
  isAdmin.value ? 'Modo Admin · cambiar a Trabajo' : 'Modo Trabajo · cambiar a Admin',
);

function select(mode: WorkspaceMode) {
  if (workspaceStore.mode === mode) return;
  emit('change', mode);
}
</script>

<style scoped>
.sb-mode {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  width: 100%;
  max-width: 224px;
}

.sb-mode--collapsed {
  max-width: none;
}

.sb-mode__mini {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: var(--sb-mode-track, rgb(var(--v-theme-on-surface), 0.045));
  box-shadow: inset 0 0 0 1px var(--sb-mode-track-ring, rgb(var(--v-theme-on-surface), 0.06));
  color: var(--sb-mode-text-active, rgb(var(--v-theme-on-surface), 0.95));
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    color 0.18s ease,
    background-color 0.18s ease;
}

.sb-mode__mini:hover {
  color: var(--sb-mode-text-hover, rgb(var(--v-theme-on-surface), 0.7));
}

.sb-mode__mini:focus-visible {
  outline: 2px solid var(--sb-mode-focus, rgb(var(--v-theme-on-surface), 0.7));
  outline-offset: 2px;
}

.sb-mode__mini--admin {
  color: rgb(var(--v-theme-primary));
}

.sb-mode__control {
  position: relative;
  display: flex;
  box-sizing: border-box;
  width: 100%;
  padding: 3px;
  border-radius: 999px;
  background: var(--sb-mode-track, rgb(var(--v-theme-on-surface), 0.045));
  box-shadow:
    inset 0 0 0 1px var(--sb-mode-track-ring, rgb(var(--v-theme-on-surface), 0.06)),
    inset 0 1px 2px rgb(0, 0, 0, 0.04);
}

.sb-mode__thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: calc(50% - 3px);
  height: calc(100% - 6px);
  border-radius: 999px;
  background: linear-gradient(
    180deg,
    rgb(var(--v-theme-primary), 0.16),
    rgb(var(--v-theme-primary), 0.09)
  );
  box-shadow:
    inset 0 0 0 1px rgb(var(--v-theme-primary), 0.2),
    0 2px 8px rgb(0, 0, 0, 0.08),
    0 0 12px rgb(var(--v-theme-primary), 0.1);
  transform: translateX(0);
  transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
}

.sb-mode__thumb--admin {
  transform: translateX(100%);
}

.sb-mode__btn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1 1 0;
  min-width: 0;
  height: 34px;
  margin: 0;
  padding: 0 6px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--sb-mode-text, rgb(var(--v-theme-on-surface), 0.48));
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.18s ease;
}

.sb-mode__btn:hover {
  color: var(--sb-mode-text-hover, rgb(var(--v-theme-on-surface), 0.7));
}

.sb-mode__btn:active {
  color: var(--sb-mode-text-active, rgb(var(--v-theme-on-surface), 0.85));
}

.sb-mode__btn:focus-visible {
  outline: 2px solid var(--sb-mode-focus, rgb(var(--v-theme-on-surface), 0.7));
  outline-offset: 2px;
}

.sb-mode__btn--active {
  color: var(--sb-mode-text-active, rgb(var(--v-theme-on-surface), 0.95));
}

.sb-mode__icon {
  flex: 0 0 auto;
  font-size: 15px;
  opacity: 0.85;
  transition:
    color 0.18s ease,
    opacity 0.18s ease,
    transform 0.18s ease;
}

.sb-mode__btn--active .sb-mode__icon {
  color: rgb(var(--v-theme-primary));
  opacity: 1;
  transform: scale(1.05);
}

.sb-mode__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .sb-mode__thumb,
  .sb-mode__btn,
  .sb-mode__icon,
  .sb-mode__mini {
    transition: none;
  }
}
</style>
