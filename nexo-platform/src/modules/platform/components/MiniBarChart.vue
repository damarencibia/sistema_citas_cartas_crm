<template>
  <div v-if="!data.length" class="chart-empty text-caption text-medium-emphasis">
    Sin datos todavía
  </div>
  <div v-else class="bar-chart" :style="{ height: `${height}px` }">
    <div v-for="item in data" :key="item.label" class="bar-chart__col">
      <div class="bar-chart__bar-wrap">
        <div
          class="bar-chart__bar"
          :style="{ height: barHeight(item.value), backgroundColor: color }"
        >
          <v-tooltip activator="parent" location="top">
            {{ item.label }}: {{ valueFormatter ? valueFormatter(item.value) : item.value }}
          </v-tooltip>
        </div>
      </div>
      <span class="bar-chart__label">{{ shortLabel(item.label) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    data: { label: string; value: number }[];
    color?: string;
    height?: number;
    valueFormatter?: (value: number) => string;
  }>(),
  {
    color: 'rgb(var(--v-theme-primary))',
    height: 160,
    valueFormatter: undefined,
  },
);

const max = computed(() => Math.max(1, ...props.data.map((item) => item.value)));

function barHeight(value: number): string {
  const pct = Math.max(3, Math.round((value / max.value) * 100));
  return `${pct}%`;
}

function shortLabel(label: string): string {
  // '2026-12' → 'dic' ; fallback to the raw label
  const [year, month] = label.split('-');
  if (!year || !month) return label;
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString('es', { month: 'short' }).replace('.', '');
}
</script>

<style scoped>
.bar-chart {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  width: 100%;
}

.bar-chart__col {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1 1 0;
  min-width: 0;
  height: 100%;
}

.bar-chart__bar-wrap {
  display: flex;
  align-items: flex-end;
  width: 100%;
  flex: 1 1 auto;
  min-height: 0;
}

.bar-chart__bar {
  width: 100%;
  border-radius: 6px 6px 2px 2px;
  transition: height 0.25s ease;
  opacity: 0.9;
}

.bar-chart__label {
  margin-top: 6px;
  font-size: 11px;
  color: var(--text-muted);
  text-transform: capitalize;
}

.chart-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 120px;
}
</style>
