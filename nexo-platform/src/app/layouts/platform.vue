<template>
  <v-layout class="platform-layout">
    <PlatformSidebar
      v-model:drawer="drawer"
      :permanent="mdAndUp"
      @logout="logout"
    />

    <v-app-bar flat height="64" class="platform-appbar">
      <v-app-bar-nav-icon
        v-if="!mdAndUp"
        aria-label="Abrir menú"
        @click="drawer = !drawer"
      />
      <div class="d-flex flex-column">
        <span class="text-body-2 font-weight-bold">{{ pageTitle }}</span>
        <span class="text-caption text-medium-emphasis">Modo Dios · acceso total</span>
      </div>
      <v-spacer />
      <v-chip
        size="small"
        variant="tonal"
        color="primary"
        class="mr-2"
      >
        {{ envLabel }}
      </v-chip>
      <v-menu>
        <template #activator="{ props }">
          <v-btn v-bind="props" icon aria-label="Cuenta">
            <v-avatar size="32" color="primary">
              <span class="text-white text-caption font-weight-bold">{{ initials }}</span>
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
            prepend-icon="mdi-logout"
            title="Cerrar sesión"
            @click="logout"
          />
        </v-list>
      </v-menu>
    </v-app-bar>

    <v-main class="platform-main">
      <v-container fluid class="pa-4 pa-md-8">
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

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const { mdAndUp } = useDisplay();

const {
  visible,
  title,
  message,
  danger,
  confirmText,
  cancelText,
  onConfirm,
  onCancel,
} = useConfirm();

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

const initials = computed(() => {
  const name = authStore.userName || 'SA';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
});

async function logout() {
  await authStore.logout();
  router.push('/auth/login');
}
</script>

<style scoped>
.platform-main {
  background: rgb(var(--v-theme-background));
}

.platform-appbar {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
}
</style>
