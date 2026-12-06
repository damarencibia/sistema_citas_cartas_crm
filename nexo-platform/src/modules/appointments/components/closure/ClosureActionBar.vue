<template>
  <footer class="ca">
    <div v-if="isFutureDate && !closed" class="ca__note">
      <v-icon size="14" aria-hidden="true">mdi-information-outline</v-icon>
      <span>El cierre aplica solo a hoy o días anteriores.</span>
    </div>

    <template v-if="closed">
      <div v-if="!confirmingReopen" class="ca__sealed">
        <div class="ca__sealed-info">
          <span class="ca__kicker">Cierre registrado</span>
          <span class="ca__sealed-meta">
            {{ summary.totalAttended }} atendidos · {{ formatDate(date, 'd MMM') }}
          </span>
        </div>
        <button
          type="button"
          class="ca__ghost"
          :disabled="saving"
          @click="emit('requestReopen')"
        >
          <v-icon size="16" aria-hidden="true">mdi-lock-open-variant-outline</v-icon>
          Reabrir
        </button>
      </div>

      <div v-else class="ca__confirm">
        <p class="ca__confirm-copy">
          Reabrir permitirá editar las marcas del día.
        </p>
        <div class="ca__confirm-actions">
          <button
            type="button"
            class="ca__text"
            :disabled="saving"
            @click="emit('cancelReopen')"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="ca__primary"
            :disabled="saving"
            @click="emit('confirmReopen')"
          >
            {{ saving ? 'Reabriendo…' : 'Reabrir' }}
          </button>
        </div>
      </div>
    </template>

    <template v-else-if="confirmingClose">
      <div class="ca__confirm">
        <p class="ca__confirm-copy">
          {{ summary.total }} programadas · {{ summary.totalAttended }} atendidos ·
          {{ formatCurrencyTotals(totalRevenueByCurrency) }}
        </p>
        <div class="ca__confirm-actions">
          <button
            type="button"
            class="ca__text"
            :disabled="saving"
            @click="emit('cancelClose')"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="ca__primary"
            :disabled="saving"
            @click="emit('confirmClose')"
          >
            {{ saving ? 'Cerrando…' : 'Confirmar cierre' }}
          </button>
        </div>
      </div>
    </template>

    <template v-else-if="!isFutureDate">
      <div class="ca__ready">
        <div class="ca__meta">
          <span v-if="summary.pending > 0">
            <strong>{{ summary.totalAttended }}</strong> atendidos
            · <strong>{{ summary.pending }}</strong> por marcar
          </span>
          <span v-else>
            <strong>{{ summary.totalAttended }}</strong> atendidos · listo para cerrar
          </span>
        </div>

        <button
          type="button"
          class="ca__ghost ca__scan"
          :disabled="saving"
          @click="emit('scanQr')"
        >
          <v-icon size="17" aria-hidden="true">mdi-qrcode-scan</v-icon>
          Escanear QR del cliente
        </button>
        <button
          type="button"
          class="ca__primary ca__primary--wide"
          :disabled="saving"
          @click="canClose ? emit('requestClose') : emit('reviewPending')"
        >
          <v-icon size="17" aria-hidden="true">
            {{ canClose ? 'mdi-check-decagram-outline' : 'mdi-clipboard-clock-outline' }}
          </v-icon>
          {{ canClose ? 'Cerrar día' : `Revisar pendientes · ${summary.pending}` }}
        </button>
      </div>
    </template>
  </footer>
</template>

<script setup lang="ts">
import { formatCurrencyTotals, formatDate } from '@/shared/utils/format';
import type { ClosureSummary, CurrencyTotals } from './types';

defineProps<{
  summary: ClosureSummary;
  totalRevenueByCurrency: CurrencyTotals;
  date: string;
  closed: boolean;
  isFutureDate: boolean;
  canClose: boolean;
  confirmingClose: boolean;
  confirmingReopen: boolean;
  saving: boolean;
}>();

const emit = defineEmits<{
  requestClose: [];
  cancelClose: [];
  confirmClose: [];
  requestReopen: [];
  cancelReopen: [];
  confirmReopen: [];
  reviewPending: [];
  scanQr: [];
}>();
</script>

<style scoped>
.ca {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px 24px calc(12px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  background: rgb(var(--v-theme-surface));
}

.ca__kicker {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.52));
}

.ca__note {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.12));
  border-radius: 4px;
  font-size: 11px;
  line-height: 1.4;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.58));
}

.ca__meta {
  font-size: 11px;
  line-height: 1.45;
  text-align: center;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
}

.ca__ready {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.ca__meta strong {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--closure-ink, rgb(var(--v-theme-on-surface), 0.88));
}

.ca__primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 44px;
  padding: 0 18px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.88);
  border-radius: 6px;
  background: rgb(var(--v-theme-on-surface), 0.92);
  color: rgb(var(--v-theme-surface));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
  transition: opacity 0.12s ease;
}

.ca__primary--wide {
  width: 100%;
  min-height: 48px;
}

.ca__primary:not(:disabled):active {
  opacity: 0.78;
}

.ca__primary:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.ca__scan {
  width: 100%;
  justify-content: center;
  min-height: 48px;
}

.ca__ghost {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  min-height: 40px;
  padding: 0 10px;
  border: 1px solid var(--closure-line, rgb(var(--v-theme-on-surface), 0.14));
  border-radius: 5px;
  background: transparent;
  color: var(--closure-soft, rgb(var(--v-theme-on-surface), 0.7));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}

.ca__ghost:not(:disabled):active {
  background: rgb(var(--v-theme-on-surface), 0.07);
}

.ca__ghost:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.ca__text {
  min-height: 40px;
  padding: 0 10px;
  border: 0;
  background: transparent;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.55));
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}

.ca__text:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.ca__sealed {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.ca__sealed-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.ca__sealed-meta {
  font-size: 11px;
  letter-spacing: 0.02em;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.58));
}

.ca__confirm {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.ca__confirm-copy {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  font-variant-numeric: tabular-nums;
  color: var(--closure-muted, rgb(var(--v-theme-on-surface), 0.62));
}

.ca__confirm-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

@media (pointer: coarse) {
  .ca__ghost,
  .ca__text {
    min-height: 44px;
  }
}

@media (min-width: 700px) {
  .ca__ready {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
  }

  .ca__ready .ca__meta {
    text-align: left;
  }

  .ca__primary--wide {
    width: auto;
    min-width: 240px;
  }
}

@media (min-width: 1240px) {
  .ca {
    padding-inline: calc((100vw - 1120px) / 2);
  }
}

@media (max-width: 560px) {
  .ca {
    padding-inline: 18px;
  }

  .ca__confirm-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  .ca__confirm-actions .ca__primary,
  .ca__confirm-actions .ca__text {
    width: 100%;
  }

  .ca__sealed {
    align-items: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ca__primary {
    transition: none;
  }
}
</style>
