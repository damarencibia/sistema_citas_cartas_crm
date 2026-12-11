<template>
  <v-bottom-sheet
    id="app-sidebar-sheet"
    :model-value="visible"
    class="sb-sheet"
    :scrim="true"
    @update:model-value="onUpdate"
  >
    <div class="sb-sheet__panel" :style="{ '--sb-brand': tenantPrimary }">
      <header class="sb-sheet__head">
        <div class="sb-sheet__brand">
          <span class="sb-sheet__avatar">
            <img
              v-if="tenantLogo"
              :src="tenantLogo"
              :alt="tenantName"
              class="sb-sheet__avatar-img"
            >
            <span v-else>{{ tenantInitial }}</span>
            <span
              v-if="isTenantActive"
              class="sb-sheet__avatar-dot"
              aria-hidden="true"
            />
          </span>
          <span class="sb-sheet__brand-copy">
            <span class="sb-sheet__brand-name">{{ tenantName }}</span>
            <span class="sb-sheet__brand-meta">
              <span class="sb-sheet__brand-role">{{ roleLabel }}</span>
              <span v-if="tenantSlug" class="sb-sheet__brand-slug">@{{ tenantSlug }}</span>
            </span>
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

        <div v-if="workspaceStore.canSwitch" class="sb-sheet__mode">
          <SidebarModeSwitch @change="emit('change-mode', $event)" />
        </div>
      </div>
    </div>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import type { WorkspaceMode } from '@/shared/stores/workspace.store';
import { useSidebarNav } from '@/shared/composables/useSidebarNav';
import { useSidebarIdentity } from './useSidebarIdentity';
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

const workspaceStore = useWorkspaceStore();
const { modules, activeModuleKey, isActiveOption } = useSidebarNav();
const { tenantName, tenantInitial, tenantLogo, tenantSlug, isTenantActive, roleLabel, tenantPrimary } =
  useSidebarIdentity();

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

  /* Mismos tokens de enfasis que el sidebar desktop. */
  --sb-nav-muted: rgb(var(--v-theme-on-surface), 0.64);
  --sb-nav-ink: rgb(var(--v-theme-on-surface), 0.96);
  --sb-nav-focus: rgb(var(--v-theme-on-surface), 0.8);
  --sb-nav-hover-bg: rgb(var(--v-theme-on-surface), 0.055);
  --sb-nav-active-bg: color-mix(in srgb, var(--sb-brand) 10%, transparent);
  --sb-nav-active-ring: var(--sb-brand);
  --sb-nav-active-ink: var(--sb-brand);
  --sb-glyph-color: rgb(var(--v-theme-on-surface), 0.62);
  --sb-glyph-active: var(--sb-brand);
  --sb-util-color: rgb(var(--v-theme-on-surface), 0.6);
  --sb-util-hover-bg: rgb(var(--v-theme-on-surface), 0.055);
  --sb-util-active-bg: rgb(var(--v-theme-on-surface), 0.12);
  --sb-util-focus: rgb(var(--v-theme-on-surface), 0.8);
  --sb-util-badge-ring: rgb(var(--v-theme-surface));
  --sb-mode-track: rgb(var(--v-theme-on-surface), 0.06);
  --sb-mode-track-ring: rgb(var(--v-theme-on-surface), 0.08);
  --sb-mode-text: rgb(var(--v-theme-on-surface), 0.45);
  --sb-mode-text-hover: rgb(var(--v-theme-on-surface), 0.7);
  --sb-mode-text-active: var(--sb-brand);
  --sb-mode-focus: rgb(var(--v-theme-on-surface), 0.8);

  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.sb-sheet__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  min-height: 72px;
  padding: 12px 12px 12px 16px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.08);
}

.sb-sheet__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1 1 auto;
  min-width: 0;
}

.sb-sheet__mode {
  display: flex;
  justify-content: center;
  padding: 12px 0 6px;
}

.sb-sheet__avatar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
  border: 1px solid color-mix(in srgb, var(--sb-brand) 40%, transparent);
  border-radius: 13px;
  background:
    linear-gradient(
      160deg,
      color-mix(in srgb, var(--sb-brand) 24%, transparent),
      color-mix(in srgb, var(--sb-brand) 10%, transparent)
    );
  box-shadow: inset 0 1px 0 rgb(255, 255, 255, 0.12);
  color: var(--sb-brand);
  font-size: 18px;
  font-weight: 700;
}

.sb-sheet__avatar-img {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}

.sb-sheet__avatar-dot {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 10px;
  height: 10px;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
  background: rgb(var(--v-theme-success));
}

.sb-sheet__brand-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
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

.sb-sheet__brand-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.sb-sheet__brand-role {
  flex: 0 0 auto;
  padding: 2px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--sb-brand) 14%, transparent);
  color: var(--sb-brand);
  font-size: 9px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
}

.sb-sheet__brand-slug {
  min-width: 0;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.2;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface), 0.48);
  text-overflow: ellipsis;
  white-space: nowrap;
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
  padding: 8px 12px 10px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.sb-sheet__scroll::-webkit-scrollbar {
  display: none;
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
