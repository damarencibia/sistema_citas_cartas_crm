import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import { vuetify } from './plugins/vuetify';
import { i18n } from './i18n';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { bindOfflineOwner } from '@/shared/offline/local-db';
import { initOfflineSync } from '@/shared/offline/sync';
import '@mdi/font/css/materialdesignicons.css';
import '@/assets/styles/main.scss';

/**
 * Ciclo de actualización de la PWA.
 *
 * El SW hace skipWaiting()+clients.claim(): cuando llega una versión nueva,
 * toma control de la página QUE YA ESTÁ ABIERTA sin recargarla. Los chunks
 * perezosos (vistas) que se pidan después ya son de la versión nueva,
 * mezclados con el código viejo en memoria (version skew: "la app se
 * marea", vistas y datos inconsistentes tras un deploy).
 *
 * Por eso: ante el primer `controllerchange` (había un SW anterior) se
 * recarga UNA vez para correr un bundle consistente. También se recarga si
 * un chunk precargado falla (vite:preloadError, señal de skew), y se chequea
 * `registration.update()` cada hora y al volver el foco a la app, porque el
 * navegador por sí solo limita esas comprobaciones.
 */
function setupPwaUpdates() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  const RELOAD_GUARD_KEY = 'nexo:pwa-reload-at';
  let reloading = false;
  const reloadOnce = () => {
    if (reloading) return;
    // No recargar a mitad de una reserva pública: se perdería lo tecleado
    // (nombre/teléfono) y la recarga es justo la navegación que el SW
    // intercepta. El bundle nuevo se aplicará en la próxima navegación.
    if (window.location.pathname.endsWith('/booking')) return;
    reloading = true;
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) ?? 0);
    if (Date.now() - last < 30_000) return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    window.location.reload();
  };

  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      // Primera instalación: no hay versión mezclada, no recargar.
      hadController = true;
      return;
    }
    reloadOnce();
  });

  window.addEventListener('vite:preloadError', reloadOnce);

  const checkForUpdate = () => {
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => undefined);
  };
  setInterval(checkForUpdate, 60 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  });
}

async function bootstrap() {
  setupPwaUpdates();
  initOfflineSync();
  const app = createApp(App);

  app.use(createPinia());
  app.use(router);
  app.use(vuetify);
  app.use(i18n);

  const authStore = useAuthStore();
  await authStore.initialize();
  await bindOfflineOwner(authStore.session?.user?.id ?? authStore.user?.id);

  const { useUiStore } = await import('@/shared/stores/ui.store');
  useUiStore().initTheme();

  const tenantStore = useTenantStore();
  if (authStore.user?.tenant_id) {
    await tenantStore.fetchTenant(authStore.user.tenant_id);
  }

  const { useWorkspaceStore } = await import('@/shared/stores/workspace.store');
  useWorkspaceStore().initMode();

  app.mount('#app');
}

bootstrap();
