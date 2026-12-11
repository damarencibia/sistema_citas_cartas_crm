<template>
  <v-card class="pa-4 h-100">
    <div class="d-flex align-center justify-space-between">
      <span class="text-body-2 text-medium-emphasis">{{ label }}</span>
      <v-icon :color="color" size="20">{{ icon }}</v-icon>
    </div>
    <div class="text-h5 font-weight-bold mt-2">{{ value }}</div>
    <div v-if="hint" class="text-caption text-medium-emphasis mt-1">{{ hint }}</div>
  </v-card>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    icon?: string;
    color?: string;
    hint?: string;
  }>(),
  {
    icon: 'mdi-chart-box-outline',
    color: 'primary',
    hint: '',
  },
);
</script>
