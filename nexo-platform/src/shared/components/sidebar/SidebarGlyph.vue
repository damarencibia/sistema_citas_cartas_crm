<template>
  <span
    class="sb-glyph"
    :style="{ width: sizePx, height: sizePx }"
    :class="{ 'sb-glyph--active': active }"
  >
    <component
      :is="lucideIcon"
      v-if="lucideIcon"
      :size="numericSize"
      :stroke-width="active ? 2.2 : 1.8"
      aria-hidden="true"
    />
    <v-icon v-else :size="size" aria-hidden="true">{{ icon }}</v-icon>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { resolveSidebarIcon } from './sidebarIconMap';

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

const lucideIcon = computed(() => resolveSidebarIcon(props.icon));

const numericSize = computed(() => {
  const parsed = typeof props.size === 'number' ? props.size : Number.parseInt(props.size, 10);
  return Number.isFinite(parsed) ? parsed : 22;
});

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
  line-height: 1;
  color: var(--sb-glyph-color, rgb(var(--v-theme-on-surface), 0.58));
}

.sb-glyph :deep(svg),
.sb-glyph :deep(.v-icon) {
  display: block;
  flex-shrink: 0;
  margin: 0;
  padding: 0;
}

.sb-glyph--active {
  color: var(--sb-glyph-active, rgb(var(--v-theme-primary)));
}
</style>
