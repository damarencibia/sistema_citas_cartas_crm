<template>
  <AppNavbar
    v-if="mdAndUp"
    @navigate="go"
    @toggle-theme="uiStore.toggleTheme()"
    @logout="handleLogout"
  />

  <SidebarRailDesktop
    v-if="!smAndDown"
    :hide-shared-actions="mdAndUp"
    @navigate="go"
    @toggle-theme="uiStore.toggleTheme()"
    @logout="handleLogout"
    @change-mode="onModeChange"
  />

  <SidebarMobileDock
    v-else
    :slots="dockSlots"
    :active-key="dockActiveKey"
    :has-more="dockHasMore"
    :has-hidden-active="hasHiddenActive"
    :expanded="uiStore.sidebar"
    :show-qr-action="showQrAction"
    @navigate="go"
    @more="uiStore.sidebar = true"
    @scan-qr="onScanQr"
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
import { useTenantStore } from '@/shared/stores/tenant.store';
import type { WorkspaceMode } from '@/shared/stores/workspace.store';
import { useSidebarNav } from '@/shared/composables/useSidebarNav';
import AppNavbar from './AppNavbar.vue';
import SidebarMobileDock from './sidebar/SidebarMobileDock.vue';
import SidebarMobileSheet from './sidebar/SidebarMobileSheet.vue';
import SidebarRailDesktop from './sidebar/SidebarRailDesktop.vue';

const authStore = useAuthStore();
const uiStore = useUiStore();
const workspaceStore = useWorkspaceStore();
const tenantStore = useTenantStore();
const route = useRoute();
const router = useRouter();
const { smAndDown, mdAndUp } = useDisplay();

const { modules, dockSlots, dockActiveKey } = useSidebarNav();

/** El escáner QR vive en el dock solo en modo Trabajo (con módulo Citas activo). */
const showQrAction = computed(
  () => workspaceStore.isWorkMode && tenantStore.activeModules.appointments,
);

const dockHasMore = computed(() => modules.value.length > dockSlots.value.length);

/** Punto en «Más» cuando la ruta actual no está entre los slots fijos. */
const hasHiddenActive = computed(() => !dockActiveKey.value);

async function onScanQr() {
  if (route.name !== 'agenda') {
    uiStore.sidebar = false;
    await router.push('/appointments/agenda?tab=reservas');
  }
  uiStore.setQrScannerOpen(true);
}

function go(to: string) {
  uiStore.sidebar = false;
  router.push(to);
}

function onModeChange(mode: WorkspaceMode) {
  if (mode === workspaceStore.mode) return;
  if (!workspaceStore.setMode(mode)) return;

  uiStore.sidebar = false;

  const reservas = { path: '/appointments/agenda', query: { tab: 'reservas' } };

  if (mode === 'admin') {
    // Al entrar en administración, abrimos siempre Reservas (nunca Inicio/Dashboard).
    router.push(reservas);
    return;
  }

  const required = route.meta.workspace as string | undefined;
  if (required && required !== mode) {
    router.push(reservas);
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
