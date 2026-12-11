<template>
  <v-layout class="platform-layout">
    <PlatformSidebar
      v-model:drawer="drawer"
      :permanent="mdAndUp"
      @logout="logout"
      @toggle-theme="uiStore.toggleTheme()"
    />

    <v-app-bar flat height="64" class="platform-appbar">
      <v-app-bar-nav-icon v-if="!mdAndUp" aria-label="Abrir menú" @click="drawer = !drawer" />
      <div class="d-flex flex-column">
        <span class="platform-appbar__title">{{ pageTitle }}</span>
        <span class="platform-appbar__subtitle">Modo Dios · acceso total</span>
      </div>
      <v-spacer />
      <v-chip
        size="small"
        variant="tonal"
        color="primary"
        class="mr-3 platform-env-chip"
        prepend-icon="mdi-shield-check-outline"
      >
        <span class="platform-env-chip__label">{{ envLabel }}</span>
      </v-chip>
      <v-menu>
        <template #activator="{ props }">
          <v-btn v-bind="props" icon aria-label="Cuenta">
            <v-avatar size="32" color="primary">
              <span class="text-white text-caption font-weight-bold">{{ authStore.initials }}</span>
            </v-avatar>
          </v-btn>
        </template>
        <v-list density="compact">
          <v-list-item
            :title="authStore.userName || 'Super Admin'"
            :subtitle="authStore.user?.email ?? ''"
          />
          <v-divider />
          <v-list-item
            prepend-icon="mdi-account-circle-outline"
            title="Mi cuenta"
            to="/platform/account"
          />
          <v-list-item
            prepend-icon="mdi-theme-light-dark"
            :title="uiStore.theme === 'dark' ? 'Tema claro' : 'Tema oscuro'"
            @click="uiStore.toggleTheme()"
          />
          <v-list-item prepend-icon="mdi-logout" title="Cerrar sesión" @click="logout" />
        </v-list>
      </v-menu>
    </v-app-bar>

    <v-main class="platform-main">
      <v-container fluid class="platform-container pa-4 pa-md-8">
        <router-view />
      </v-container>
    </v-main>

    <ConfirmDialog
      :visible="visible"
      :title="title"
      :message="message"
      :danger="danger"
      :confirm-text="confirmText"
      :cancel-text="cancelText"
      @confirm="onConfirm"
      @cancel="onCancel"
    />
  </v-layout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import PlatformSidebar from '@/shared/components/platform/PlatformSidebar.vue';
import ConfirmDialog from '@/shared/components/ConfirmDialog.vue';
import { useConfirm } from '@/shared/composables/useConfirm';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useUiStore } from '@/shared/stores/ui.store';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const uiStore = useUiStore();
const { mdAndUp } = useDisplay();

const { visible, title, message, danger, confirmText, cancelText, onConfirm, onCancel } =
  useConfirm();

const drawer = ref(false);

watch(
  mdAndUp,
  (isDesktop) => {
    drawer.value = isDesktop;
  },
  { immediate: true },
);

const pageTitle = computed(() => (route.meta.title as string | undefined) ?? 'Plataforma');

const envLabel = computed(() =>
  import.meta.env.MODE === 'production' ? 'Producción' : 'Desarrollo',
);

async function logout() {
  await authStore.logout();
  router.push('/auth/login');
}
</script>

<style scoped>
.platform-main {
  background:
    radial-gradient(900px 420px at 85% -10%, rgba(var(--v-theme-primary), 0.07), transparent 60%),
    rgb(var(--v-theme-background));
}

.platform-appbar {
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  background: rgba(var(--v-theme-surface), 0.88);
  backdrop-filter: blur(14px);
}

.platform-appbar__title {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.25;
}

.platform-appbar__subtitle {
  font-size: 12px;
  line-height: 1.3;
  color: rgba(var(--v-theme-on-surface), 0.55);
}

.platform-env-chip {
  border-radius: 999px;
  font-weight: 600;
}

@media (max-width: 600px) {
  .platform-env-chip__label {
    display: none;
  }

  .platform-appbar__title {
    max-width: 180px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.platform-container {
  max-width: 1360px;
  margin-inline: auto;
  width: 100%;
}
</style>

<style>
/* Sistema visual de la consola de plataforma.
   Acotado a .platform-layout (diálogos .platform-* viajan por teleport). */

.platform-card {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 18px;
  background: rgb(var(--v-theme-surface));
  box-shadow:
    0 1px 2px rgb(15 23 42 / 0.04),
    0 12px 32px -16px rgb(15 23 42 / 0.12);
}

.platform-layout .v-data-table thead th,
.platform-layout .v-table thead th {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), 0.52);
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.09);
}

.platform-layout .v-data-table tbody td,
.platform-layout .v-table tbody td {
  padding-top: 12px;
  padding-bottom: 12px;
  border-bottom-color: rgba(var(--v-theme-on-surface), 0.06);
}

.platform-layout .v-data-table tbody tr:hover > td,
.platform-layout .v-table tbody tr:hover > td {
  background: rgba(var(--v-theme-primary), 0.045);
}

.platform-layout .v-field {
  border-radius: 12px;
}

.platform-layout .v-btn--variant-flat,
.platform-layout .v-btn--variant-tonal {
  font-weight: 600;
}

/* Tabs tipo píldora (detalle de tenant) */
.platform-tabs {
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 999px;
  padding: 4px;
  width: fit-content;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}

.platform-tabs::-webkit-scrollbar {
  display: none;
}

.platform-tabs .v-tab {
  border-radius: 999px;
  min-height: 38px;
  padding: 0 18px;
  text-transform: none;
  letter-spacing: 0.01em;
  font-weight: 600;
}

.platform-tabs .v-tab__slider {
  display: none;
}

.platform-tabs .v-tab--selected {
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 1px 4px rgb(15 23 42 / 0.14);
  color: rgb(var(--v-theme-primary));
}

/* Diálogos de plataforma */
.platform-dialog {
  border-radius: 22px;
  overflow: hidden;
}

.platform-dialog__head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 22px 24px 0;
}

.platform-dialog__icon {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: rgba(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-primary));
}

.platform-dialog__icon--danger {
  background: rgba(var(--v-theme-error), 0.12);
  color: rgb(var(--v-theme-error));
}

.platform-dialog__title {
  letter-spacing: -0.01em;
}

.platform-dialog__slug {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: rgba(var(--v-theme-on-surface), 0.5);
}

.platform-dialog__body {
  padding-top: 18px;
}

.platform-dialog__actions {
  padding: 10px 18px 18px;
}

.platform-layout ::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.platform-layout ::-webkit-scrollbar-thumb {
  background: rgba(var(--v-theme-on-surface), 0.2);
  border-radius: 999px;
  border: 3px solid transparent;
  background-clip: content-box;
}
</style>
