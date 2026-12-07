<template>
  <v-app :theme="uiStore.theme">
    <router-view />
    <v-snackbar
      v-model="uiStore.snackbar.visible"
      :color="uiStore.snackbar.color"
      :timeout="timeout"
      location="bottom right"
      variant="flat"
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
import { useUiStore } from '@/shared/stores/ui.store';

const uiStore = useUiStore();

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

/**
 * Duración contextual: los errores requieren más lectura que las confirmaciones.
 * Convención: 3s éxito/info · 6s error/warning (doc 11_ui-design-system).
 */
const timeout = computed(() =>
  ['error', 'warning'].includes(uiStore.snackbar.color) ? 6000 : 3000,
);
</script>
