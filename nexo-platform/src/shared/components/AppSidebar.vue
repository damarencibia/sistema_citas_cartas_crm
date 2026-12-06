<template>
  <SidebarRailDesktop
    v-if="!smAndDown"
    @navigate="go"
    @toggle-theme="uiStore.toggleTheme()"
    @logout="handleLogout"
    @change-mode="onModeChange"
  />

  <SidebarMobileDock
    v-else
    :items="dockItems"
    :active-key="activeModuleKey"
    :has-more="dockHasMore"
    :has-hidden-active="hasHiddenActive"
    :expanded="uiStore.sidebar"
    :show-qr-action="showQrAction"
    @navigate="go"
    @more="uiStore.sidebar = true"
    @scan-qr="uiStore.setQrScannerOpen(true)"
  />

  <SidebarMobileSheet
    :visible="uiStore.sidebar"
    @close="uiStore.sidebar = false"
    @navigate="go"
    @toggle-theme="uiStore.toggleTheme()"
    @logout="handleLogout"
    @change-mode="onModeChange"
  />
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useUiStore } from '@/shared/stores/ui.store';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import type { WorkspaceMode } from '@/shared/stores/workspace.store';
import { useSidebarNav } from '@/shared/composables/useSidebarNav';
import SidebarMobileDock from './sidebar/SidebarMobileDock.vue';
import SidebarMobileSheet from './sidebar/SidebarMobileSheet.vue';
import SidebarRailDesktop from './sidebar/SidebarRailDesktop.vue';

const authStore = useAuthStore();
const uiStore = useUiStore();
const workspaceStore = useWorkspaceStore();
const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();

const { modules, primaryModules, activeModuleKey } = useSidebarNav();

/**
 * En Agenda el dock suma el botón central de escaneo: hay lugar para 3 módulos.
 * El QR es solo del modo Trabajo (empleado); en Administrador no se muestra.
 */
const showQrAction = computed(() => route.name === 'agenda' && workspaceStore.isWorkMode);

const dockItems = computed(() =>
  showQrAction.value ? primaryModules.value.slice(0, 3) : primaryModules.value,
);

const dockHasMore = computed(() => modules.value.length > dockItems.value.length);

const hasHiddenActive = computed(
  () =>
    dockHasMore.value &&
    !dockItems.value.some((module) => module.key === activeModuleKey.value),
);

function go(to: string) {
  uiStore.sidebar = false;
  router.push(to);
}

function onModeChange(mode: WorkspaceMode) {
  if (mode === workspaceStore.mode) return;
  if (!workspaceStore.setMode(mode)) return;

  uiStore.sidebar = false;
  const required = route.meta.workspace as string | undefined;
  if (required && required !== mode) {
    router.push(
      mode === 'work'
        ? { path: '/appointments/agenda', query: { tab: 'reservas' } }
        : { path: '/' },
    );
  }
}

async function handleLogout() {
  await authStore.logout();
  uiStore.sidebar = false;
  router.push('/auth/login');
}

watch(() => route.fullPath, () => {
  uiStore.sidebar = false;
});
</script>
