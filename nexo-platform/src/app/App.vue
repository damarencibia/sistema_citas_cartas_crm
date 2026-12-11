<template>
  <v-app :theme="uiStore.theme">
    <router-view />
    <!-- Cambios offline pendientes / sincronización global -->
    <OfflineSyncBanner />
    <!-- Cards reservadas: solo eventos PWA (citas nuevas / lista de espera). -->
    <AppToast />
    <!-- Feedback ordinario de acciones: snackbar simple, un solo mensaje. -->
    <v-snackbar
      v-model="uiStore.snackbar.visible"
      :color="uiStore.snackbar.color"
      :timeout="feedbackTimeout"
      :location="smAndDown ? 'top' : 'bottom'"
      variant="flat"
      max-width="420"
    >
      {{ uiStore.snackbar.message }}
      <template #actions>
        <v-btn
          icon
          variant="text"
          size="x-small"
          aria-label="Cerrar notificación"
          @click="uiStore.snackbar.visible = false"
        >
          <v-icon size="16">mdi-close</v-icon>
        </v-btn>
      </template>
    </v-snackbar>
  </v-app>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useDisplay } from 'vuetify';
import AppToast from '@/shared/components/AppToast.vue';
import OfflineSyncBanner from '@/shared/components/OfflineSyncBanner.vue';
import { useUiStore } from '@/shared/stores/ui.store';

const uiStore = useUiStore();
const { smAndDown } = useDisplay();

/**
 * Duración contextual del feedback: los errores requieren más lectura.
 * Convención: 4s éxito/info · 8s error/warning.
 */
const feedbackTimeout = computed(() =>
  uiStore.snackbar.color === 'error' || uiStore.snackbar.color === 'warning' ? 8000 : 4000,
);

/**
 * Tema del PWA: la barra superior debe tomar el color del tema de la app
 * (fondo del tema claro/oscuro), no el acento naranja del brand.
 */
const THEME_COLORS: Record<string, string> = {
  light: '#F7F7F8',
  dark: '#1D1D1D',
};

watch(
  () => uiStore.theme,
  (theme) => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = THEME_COLORS[theme] ?? THEME_COLORS.light;
  },
  { immediate: true },
);
</script>
