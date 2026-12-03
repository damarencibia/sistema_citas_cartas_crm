<template>
  <v-bottom-sheet
    id="app-sidebar-sheet"
    :model-value="visible"
    class="sb-sheet"
    :scrim="true"
    @update:model-value="onUpdate"
  >
    <div class="sb-sheet__panel">
      <header class="sb-sheet__head">
        <div class="sb-sheet__brand">
          <span class="sb-sheet__avatar">{{ tenantInitial }}</span>
          <span class="sb-sheet__brand-copy">
            <span class="sb-sheet__brand-name">{{ tenantStore.tenant?.name || 'Nexo' }}</span>
            <span class="sb-sheet__brand-kicker">Navegación</span>
          </span>
        </div>
        <button
          type="button"
          class="sb-sheet__close"
          aria-label="Cerrar navegación"
          @click="emit('close')"
        >
          <v-icon size="22" aria-hidden="true">mdi-close</v-icon>
        </button>
      </header>

      <div class="sb-sheet__scroll">
        <SidebarNavList
          :modules="modules"
          :expanded="true"
          :active-module-key="activeModuleKey"
          :is-active-option="isActiveOption"
          variant="sheet"
          @navigate="emit('navigate', $event)"
        />

        <SidebarUtilities
          expanded
          variant="sheet"
          @navigate="emit('navigate', $event)"
          @toggle-theme="emit('toggle-theme')"
          @logout="emit('logout')"
        />
      </div>

      <footer v-if="workspaceStore.canSwitch" class="sb-sheet__mode">
        <SidebarModeSwitch @change="emit('change-mode', $event)" />
      </footer>
    </div>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import type { WorkspaceMode } from '@/shared/stores/workspace.store';
import { useSidebarNav } from '@/shared/composables/useSidebarNav';
import SidebarNavList from './SidebarNavList.vue';
import SidebarModeSwitch from './SidebarModeSwitch.vue';
import SidebarUtilities from './SidebarUtilities.vue';

defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  close: [];
  navigate: [to: string];
  'toggle-theme': [];
  logout: [];
  'change-mode': [mode: WorkspaceMode];
}>();

const tenantStore = useTenantStore();
const workspaceStore = useWorkspaceStore();
const { modules, activeModuleKey, isActiveOption } = useSidebarNav();

const tenantInitial = computed(() => {
  const name = tenantStore.tenant?.name?.trim();
  return name ? name.charAt(0).toUpperCase() : 'N';
});

function onUpdate(value: unknown) {
  if (!value) emit('close');
}
</script>

<style scoped>
.sb-sheet__panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: rgb(var(--v-theme-surface));
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.sb-sheet__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  min-height: 68px;
  padding: 10px 14px 10px 18px;
}

.sb-sheet__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1 1 auto;
  min-width: 0;
}

.sb-sheet__mode {
  position: relative;
  display: flex;
  flex-shrink: 0;
  justify-content: center;
  padding: 12px 14px 16px;
  background: rgb(var(--v-theme-surface));
}

.sb-sheet__mode::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 18px;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    rgb(var(--v-theme-on-surface), 0.09),
    transparent
  );
  pointer-events: none;
}

.sb-sheet__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex: 0 0 42px;
  border: 1px solid rgb(var(--v-theme-primary), 0.18);
  border-radius: 12px;
  background: rgb(var(--v-theme-primary), 0.08);
  color: rgb(var(--v-theme-primary));
  font-size: 18px;
  font-weight: 700;
}

.sb-sheet__brand-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sb-sheet__brand-name {
  overflow: hidden;
  font-size: 15px;
  line-height: 1.2;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface), 0.9);
}

.sb-sheet__brand-kicker {
  font-size: 9px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.42);
}

.sb-sheet__close {
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 12px;
  color: rgb(var(--v-theme-on-surface), 0.65);
  cursor: pointer;
}

.sb-sheet__close:active {
  background: rgb(var(--v-theme-on-surface), 0.07);
}

.sb-sheet__close:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.sb-sheet__scroll {
  flex: 1 1 auto;
  min-height: 0;
  padding: 12px 14px 10px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.sb-sheet__scroll::-webkit-scrollbar {
  display: none;
}

.sb-sheet__scroll .sb-utilities {
  margin-top: 10px;
}
</style>

<style>
.sb-sheet .v-overlay__content {
  height: 92dvh !important;
  max-height: 100dvh !important;
  border-radius: 24px 24px 0 0 !important;
  overflow: hidden !important;
  background: rgb(var(--v-theme-surface)) !important;
  box-shadow: 0 -18px 48px rgb(0, 0, 0, 0.18) !important;
}
</style>
