<template>
  <div class="offline-expired-screen">
    <v-card max-width="540" class="offline-expired-card pa-8 pa-md-10 text-center">
      <span class="offline-expired-card__icon">
        <v-icon size="30" color="warning">mdi-wifi-off</v-icon>
      </span>
      <h1 class="text-h5 font-weight-bold offline-expired-card__title">Tiempo sin conexión vencido</h1>
      <p class="text-body-1 text-medium-emphasis mt-3">
        Este dispositivo lleva más de <strong>{{ maxHours }} horas</strong> sin sincronizar
        <strong>{{ tenantStore.tenant?.name ?? 'tu negocio' }}</strong>. Por seguridad, el acceso
        offline se bloquea hasta reconectar.
      </p>
      <p class="text-body-2 text-medium-emphasis mt-2">
        Tus datos locales y los cambios pendientes <strong>están seguros en este dispositivo</strong>:
        se sincronizarán solos apenas vuelva la conexión. No cierres sesión, porque eso borra los
        cambios pendientes.
      </p>
      <v-btn
        class="mt-7"
        color="primary"
        variant="flat"
        prepend-icon="mdi-refresh"
        @click="retry"
      >
        Ya tengo conexión, reintentar
      </v-btn>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { resolveMaxOfflineMs } from '@/shared/offline/config';
import { loadOfflineSnapshot } from '@/shared/offline/offline-session';

const router = useRouter();
const tenantStore = useTenantStore();
const maxMs = ref(resolveMaxOfflineMs());

const maxHours = computed(() => Math.round(maxMs.value / 3_600_000));

onMounted(async () => {
  const snapshot = await loadOfflineSnapshot().catch(() => null);
  if (snapshot?.maxOfflineMs) maxMs.value = snapshot.maxOfflineMs;
});

function retry() {
  // Al reconectar, next navigation pasa el guard (online no bloquea) y el
  // sync en segundo plano renueva el temporizador. Recargar garantiza que el
  // estado de sesión se reevalúe desde el snapshot ya sincronizado.
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    router.push('/dashboard').catch(() => undefined);
    window.location.reload();
  } else {
    window.location.reload();
  }
}
</script>

<style scoped>
.offline-expired-screen {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    radial-gradient(720px 420px at 50% -10%, rgba(var(--v-theme-warning), 0.1), transparent 60%),
    rgb(var(--v-theme-background));
}

.offline-expired-card {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.09);
  border-radius: 26px;
  background: rgb(var(--v-theme-surface));
  box-shadow:
    0 2px 6px rgb(15 23 42 / 0.05),
    0 24px 48px -20px rgb(15 23 42 / 0.22);
}

.offline-expired-card__icon {
  width: 72px;
  height: 72px;
  margin: 0 auto;
  border-radius: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--v-theme-warning), 0.12);
}

.offline-expired-card__title {
  margin-top: 20px;
  letter-spacing: -0.02em;
}
</style>
