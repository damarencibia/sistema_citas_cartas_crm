<template>
  <span
    class="sb-glyph"
    :style="{ width: sizePx, height: sizePx }"
    :class="{ 'sb-glyph--active': active }"
  >
    <v-icon :size="size" aria-hidden="true">{{ icon }}</v-icon>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    icon: string;
    size?: number | string;
    active?: boolean;
  }>(),
  {
    size: 22,
    active: false,
  },
);

const sizePx = computed(() =>
  typeof props.size === 'number' ? `${props.size}px` : props.size,
);
</script>

<style scoped>
.sb-glyph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  color: var(--sb-glyph-color, rgb(var(--v-theme-on-surface), 0.58));
}

.sb-glyph--active {
  color: var(--sb-glyph-active, rgb(var(--v-theme-primary)));
}
</style>
