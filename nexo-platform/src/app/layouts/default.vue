<template>
  <v-layout :class="['app-layout--rail', { 'app-layout--immersive': immersive }]">
    <AppSidebar />
    <NotificationDrawer />
    <PushOptInBanner v-if="!immersive" />
    <PwaInstallBanner v-if="!immersive" />
    <v-main :class="['app-main', { 'app-main--immersive': immersive }]">
      <div :class="['main-content', immersive ? 'main-content--immersive' : 'py-6 px-4 px-md-8']">
        <v-alert
          v-if="!immersive && authStore.user?.initial_password_pending"
          type="info"
          variant="tonal"
          density="comfortable"
          class="mb-4"
          closable
        >
          Tu contraseña actual fue asignada por el administrador de tu negocio. Por seguridad,
          cámbiala en
          <RouterLink to="/settings/account" class="font-weight-medium">Mi Cuenta</RouterLink>.
        </v-alert>
        <router-view v-slot="{ Component }">
          <transition name="page" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </div>
    </v-main>
    <ConfirmDialog
      :visible="visible"
      :title="title"
      :message="message"
      :danger="dialogDanger"
      :confirm-text="dialogConfirmText"
      :cancel-text="dialogCancelText"
      @confirm="onConfirm"
      @cancel="onCancel"
    />
  </v-layout>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppSidebar from '@/shared/components/AppSidebar.vue';
import NotificationDrawer from '@/modules/notifications/components/NotificationDrawer.vue';
import PushOptInBanner from '@/shared/components/PushOptInBanner.vue';
import PwaInstallBanner from '@/shared/components/PwaInstallBanner.vue';
import ConfirmDialog from '@/shared/components/ConfirmDialog.vue';
import { useConfirm } from '@/shared/composables/useConfirm';
import { useUiStore } from '@/shared/stores/ui.store';
import { useAuthStore } from '@/shared/stores/auth.store';

const uiStore = useUiStore();
const authStore = useAuthStore();
const route = useRoute();

const immersive = computed(() => route.meta.immersive === true);

watch(immersive, (active) => {
  if (active) uiStore.sidebar = false;
});

const {
  visible,
  title,
  message,
  danger: dialogDanger,
  confirmText: dialogConfirmText,
  cancelText: dialogCancelText,
  onConfirm,
  onCancel,
} = useConfirm();
</script>

<style scoped>
.app-layout--rail {
  --sb-collapsed-width: 56px;
  --sb-expanded-width: 280px;
  --sb-content-gap: 12px;
  --app-navbar-height: 52px;
  --app-navbar-gap: var(--sb-content-gap, 12px);
  --app-navbar-total: calc(var(--app-navbar-height, 52px) + var(--app-navbar-gap, 12px));
}

.app-main {
  min-height: 0;
}

/* El rail colapsado reserva su ancho; al expandirse solapa sin mover este main. */
@media (min-width: 960px) {
  .app-main {
    padding-left: calc(var(--sb-collapsed-width) + var(--sb-content-gap)) !important;
    padding-top: var(--app-navbar-total) !important;
  }
}

.main-content {
  max-width: 1400px;
  margin: 0 auto;
}

/* ═══ Modo inmersivo (Agenda) ═══ */
.app-layout--immersive {
  height: 100dvh;
  overflow: hidden;
}

.app-main--immersive {
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
  padding-top: 0;
}

.main-content--immersive {
  max-width: none;
  height: 100%;
  padding: 0;
  margin: 0;
}

/* Agenda inmersiva: pegada al borde inferior del navbar, extendida hasta abajo. */
@media (min-width: 960px) {
  .app-layout--immersive .app-main--immersive {
    height: 100dvh !important;
    min-height: 0 !important;
    padding-top: var(--app-navbar-height, 52px) !important;
    margin-top: 0 !important;
    overflow: hidden !important;
  }
}

@media (max-width: 768px) {
  .main-content {
    padding: 16px !important;
  }

  .main-content--immersive {
    padding: 0 !important;
  }
}
</style>
