<template>
  <ResetPasswordScene :loading="loading" :auth-error="authError" @submit="handleSubmit" />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { supabase } from '@/shared/api/supabase.client';
import ResetPasswordScene from './ResetPasswordScene.vue';

const router = useRouter();
const loading = ref(false);
const authError = ref<string | null>(null);

async function handleSubmit(payload: { password: string }) {
  if (loading.value) return;
  loading.value = true;
  authError.value = null;
  try {
    const { error } = await supabase.auth.updateUser({ password: payload.password });
    if (error) throw error;
    router.push('/auth/login');
  } catch (e: unknown) {
    authError.value =
      e instanceof Error ? e.message : 'No pudimos actualizar la contraseña. Inténtalo de nuevo.';
  } finally {
    loading.value = false;
  }
}
</script>
