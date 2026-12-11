<template>
  <div v-if="!data.length" class="chart-empty text-caption">
    <v-icon size="30" color="medium-emphasis">mdi-chart-bar</v-icon>
    Sin datos todavía
  </div>
  <div v-else class="bar-chart" :style="`height: ${height}px; --bar-color: ${color}`">
    <div v-for="item in data" :key="item.label" class="bar-chart__col">
      <div class="bar-chart__bar-wrap">
        <div class="bar-chart__bar" :style="{ height: barHeight(item.value) }">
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
  padding-top: 6px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface) / 0.09);
}

.bar-chart__bar {
  width: 100%;
  border-radius: 8px 8px 4px 4px;
  background: linear-gradient(
    180deg,
    var(--bar-color),
    color-mix(in srgb, var(--bar-color) 45%, transparent)
  );
  transition:
    height 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    filter 0.15s ease;
  opacity: 0.95;
}

.bar-chart__bar:hover {
  filter: brightness(1.07);
}

.bar-chart__label {
  margin-top: 8px;
  font-size: 11px;
  font-weight: 550;
  color: rgb(var(--v-theme-on-surface) / 0.55);
  text-transform: capitalize;
}

.chart-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  min-height: 120px;
  color: rgb(var(--v-theme-on-surface) / 0.5);
}
</style>
