<template>
  <v-card class="platform-card platform-kpi pa-5 h-100">
    <div class="platform-kpi__top">
      <span class="platform-kpi__label">{{ label }}</span>
      <span class="platform-kpi__icon" :style="iconStyle">
        <v-icon :color="iconColor" size="20">{{ icon }}</v-icon>
      </span>
    </div>
    <div class="platform-kpi__value">{{ value }}</div>
    <div v-if="hint" class="platform-kpi__hint">{{ hint }}</div>
  </v-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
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

const THEME_COLORS = new Set(['primary', 'secondary', 'success', 'error', 'warning', 'info']);

const isThemeColor = computed(() => THEME_COLORS.has(props.color));

const iconColor = computed(() =>
  isThemeColor.value ? `rgb(var(--v-theme-${props.color}))` : props.color,
);

const iconStyle = computed(() =>
  isThemeColor.value
    ? { backgroundColor: `rgb(var(--v-theme-${props.color}) / 0.12)` }
    : { backgroundColor: `color-mix(in srgb, ${props.color} 14%, transparent)` },
);
</script>

<style scoped>
.platform-kpi {
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.platform-kpi:hover {
  transform: translateY(-2px);
  box-shadow:
    0 2px 4px rgb(15 23 42 / 0.05),
    0 16px 36px -16px rgb(15 23 42 / 0.18);
}

.platform-kpi__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.platform-kpi__label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface) / 0.55);
  padding-top: 6px;
}

.platform-kpi__icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}

.platform-kpi__value {
  margin-top: 10px;
  font-size: 28px;
  font-weight: 750;
  letter-spacing: -0.025em;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.platform-kpi__hint {
  margin-top: 4px;
  font-size: 12.5px;
  color: rgb(var(--v-theme-on-surface) / 0.58);
}
</style>
