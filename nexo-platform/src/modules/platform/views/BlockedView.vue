<template>
  <div class="blocked-screen">
    <v-card max-width="540" class="blocked-card pa-8 pa-md-10 text-center">
      <span class="blocked-card__icon">
        <v-icon size="30" color="error">mdi-lock-alert-outline</v-icon>
      </span>
      <h1 class="text-h5 font-weight-bold blocked-card__title">Cuenta vencida</h1>
      <p class="text-body-1 text-medium-emphasis mt-3">
        El acceso de
        <strong>{{ tenantStore.tenant?.name ?? 'tu negocio' }}</strong>
        está deshabilitado porque la prueba o la suscripción venció.
      </p>
      <p class="text-body-2 text-medium-emphasis mt-2">
        Contactá al administrador de la plataforma para registrar el pago y reactivar la cuenta.
      </p>
      <v-btn
        class="mt-7"
        color="primary"
        variant="flat"
        prepend-icon="mdi-logout"
        @click="logout"
      >
        Cerrar sesión
      </v-btn>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useTenantStore } from '@/shared/stores/tenant.store';

const router = useRouter();
const authStore = useAuthStore();
const tenantStore = useTenantStore();

async function logout() {
  await authStore.logout();
  router.push('/auth/login');
}
</script>

<style scoped>
.blocked-screen {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    radial-gradient(720px 420px at 50% -10%, rgba(var(--v-theme-error), 0.1), transparent 60%),
    rgb(var(--v-theme-background));
}

.blocked-card {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.09);
  border-radius: 26px;
  background: rgb(var(--v-theme-surface));
  box-shadow:
    0 2px 6px rgb(15 23 42 / 0.05),
    0 24px 48px -20px rgb(15 23 42 / 0.22);
}

.blocked-card__icon {
  width: 72px;
  height: 72px;
  margin: 0 auto;
  border-radius: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--v-theme-error), 0.12);
}

.blocked-card__title {
  margin-top: 20px;
  letter-spacing: -0.02em;
}
</style>
