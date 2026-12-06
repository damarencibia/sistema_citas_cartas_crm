<template>
  <section class="csum" aria-labelledby="closure-summary-title">
    <div class="csum__receipt">
      <span id="closure-summary-title" class="csum__kicker">Total del día</span>
      <div
        v-if="totalEntries.length > 1"
        class="csum__total-grouped"
      >
        <span
          v-for="[currency, cents] in totalEntries"
          :key="currency"
        >
          {{ formatCurrency(cents, currency) }}
        </span>
      </div>
      <div
        v-else
        class="csum__total"
      >
        {{ singleTotalLabel }}
      </div>
      <p class="csum__meta">
        {{ summary.totalAttended }} atendidos
        · {{ summary.total }} programadas
        <template v-if="summary.extras > 0"> · {{ summary.extras }} extras</template>
      </p>

      <div class="csum__cut" aria-hidden="true" />

      <div class="csum__stats">
        <div v-for="kpi in kpis" :key="kpi.label" class="csum__stat">
          <span class="csum__stat-value">{{ kpi.value }}</span>
          <span class="csum__stat-label">{{ kpi.label }}</span>
        </div>
      </div>

      <div class="csum__cut" aria-hidden="true" />

      <div class="csum__ledger">
        <div class="csum__row">
          <span>Ingresos por programadas</span>
          <strong>{{ formatCurrencyTotals(revenueScheduledByCurrency) }}</strong>
        </div>
        <div class="csum__row">
          <span>Ingresos por extras</span>
          <strong>{{ formatCurrencyTotals(revenueExtrasByCurrency) }}</strong>
        </div>
      </div>
    </div>

    <div class="csum__services">
      <div class="csum__services-head">
        <span class="csum__kicker">Servicios realizados</span>
        <span class="csum__services-count">{{ serviceBreakdown.length }}</span>
      </div>

      <div v-if="serviceBreakdown.length === 0" class="csum__empty">
        <v-icon size="26" aria-hidden="true">mdi-scissors-cutting</v-icon>
        <p>Sin servicios registrados. Marca asistencias para verlos aquí.</p>
      </div>

      <div v-else class="csum__service-rows">
        <div
          v-for="row in serviceBreakdown"
          :key="row.name"
          class="csum__service-row"
        >
          <span class="csum__service-name">
            {{ row.name }}
            <span class="csum__service-detail">
              {{ row.count }} × {{ formatCurrency(row.unitPrice, row.currency) }}
            </span>
          </span>
          <strong class="csum__service-amount">{{ formatCurrency(row.amount, row.currency) }}</strong>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { formatCurrency, formatCurrencyTotals } from '@/shared/utils/format';
import type { ServiceCurrency } from '../../types/service.types';
import type { ClosureSummary, CurrencyTotals, ServiceBreakdownRow } from './types';

const props = defineProps<{
  summary: ClosureSummary;
  revenueScheduledByCurrency: CurrencyTotals;
  revenueExtrasByCurrency: CurrencyTotals;
  totalRevenueByCurrency: CurrencyTotals;
  serviceBreakdown: ServiceBreakdownRow[];
}>();

const totalEntries = computed(
  () => Object.entries(props.totalRevenueByCurrency) as [ServiceCurrency, number][],
);

const singleTotalLabel = computed(() => {
  const [currency, cents] = totalEntries.value[0] ?? ['CUP', 0];
  return formatCurrency(cents, currency);
});

const kpis = computed(() => [
  { label: 'Programadas', value: props.summary.total },
  { label: 'Pendientes', value: props.summary.pending },
  { label: 'Asistieron', value: props.summary.attended },
  { label: 'No asistieron', value: props.summary.noShows },
  { label: 'Extras', value: props.summary.extras },
  { label: 'Atendidos', value: props.summary.totalAttended },
]);
</script>

<style scoped>
.csum {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 30px;
}

.csum__kicker {
  display: block;
  margin-bottom: 6px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.csum__total {
  font-size: clamp(34px, 5vw, 46px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.035em;
  font-variant-numeric: tabular-nums;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.92));
}

.csum__total-grouped {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: clamp(26px, 4vw, 36px);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.92));
}

.csum__meta {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.csum__cut {
  position: relative;
  margin: 22px -6px 18px;
  border-top: 1px dashed rgb(var(--v-theme-on-surface), 0.22);
}

.csum__cut::before,
.csum__cut::after {
  content: '';
  position: absolute;
  top: -5px;
  width: 9px;
  height: 9px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.14));
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
}

.csum__cut::before {
  left: -5px;
}

.csum__cut::after {
  right: -5px;
}

.csum__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-top: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  border-left: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.csum__stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 11px;
  border-right: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.csum__stat-value {
  font-size: 19px;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
}

.csum__stat-label {
  overflow: hidden;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.5));
}

.csum__ledger {
  display: flex;
  flex-direction: column;
}

.csum__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  min-height: 34px;
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  font-size: 12px;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.68));
}

.csum__row strong {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.9));
}

.csum__services {
  min-width: 0;
  padding-top: 2px;
}

.csum__services-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.csum__services-head .csum__kicker {
  margin-bottom: 0;
}

.csum__services-count {
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-on-surface), 0.38);
}

.csum__service-rows {
  display: flex;
  flex-direction: column;
}

.csum__service-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
  padding: 8px 0;
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
}

.csum__service-name {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.72));
}

.csum__service-detail {
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-on-surface), 0.4);
}

.csum__service-amount {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.88));
}

.csum__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 16px;
  border-bottom: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  text-align: center;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.5));
}

.csum__empty p {
  max-width: 34ch;
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
}

@media (min-width: 700px) {
  .csum {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    gap: 36px;
  }

  .csum__services {
    padding-left: 36px;
    border-left: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  }
}
</style>
