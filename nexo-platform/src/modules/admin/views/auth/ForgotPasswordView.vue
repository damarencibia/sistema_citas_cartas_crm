<template>
  <ForgotPasswordScene
    :loading="loading"
    :sent="sent"
    :auth-error="authError"
    @submit="handleSubmit"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useAuthStore } from '@/shared/stores/auth.store';
import ForgotPasswordScene from './ForgotPasswordScene.vue';

const authStore = useAuthStore();
const loading = ref(false);
const sent = ref(false);
const authError = ref<string | null>(null);

async function handleSubmit(payload: { email: string }) {
  if (loading.value) return;
  loading.value = true;
  authError.value = null;
  try {
    await authStore.sendPasswordReset(payload.email);
    sent.value = true;
  } catch (e: unknown) {
    authError.value =
      e instanceof Error ? e.message : 'No pudimos enviar el enlace. Inténtalo de nuevo.';
  } finally {
    loading.value = false;
  }
}
</script>
