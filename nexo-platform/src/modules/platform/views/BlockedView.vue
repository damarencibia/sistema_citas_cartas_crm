<template>
  <div class="blocked-screen">
    <v-card max-width="540" class="pa-8 text-center">
      <v-icon size="56" color="error">mdi-lock-alert</v-icon>
      <h1 class="text-h5 font-weight-bold mt-4">Cuenta vencida</h1>
      <p class="text-body-1 text-medium-emphasis mt-2">
        El acceso de
        <strong>{{ tenantStore.tenant?.name ?? 'tu negocio' }}</strong>
        está deshabilitado porque la prueba o la suscripción venció.
      </p>
      <p class="text-body-2 text-medium-emphasis mt-2">
        Contactá al administrador de la plataforma para registrar el pago y reactivar la cuenta.
      </p>
      <v-btn
        class="mt-6"
        variant="tonal"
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
  background: rgb(var(--v-theme-background));
}
</style>
