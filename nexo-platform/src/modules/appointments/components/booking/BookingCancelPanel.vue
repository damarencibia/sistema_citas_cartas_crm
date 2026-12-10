<template>
  <section class="bcp" aria-labelledby="booking-cancel-title">
    <header class="bcp__head">
      <span id="booking-cancel-title" class="bcp__kicker">Cancelar turno</span>
      <p class="bcp__summary">{{ bookingSummary }}</p>
    </header>

    <div class="bcp__body">
      <div class="bcp__field">
        <span class="bcp__label">¿Qué hacer con el horario?</span>
        <div role="radiogroup" aria-label="¿Qué hacer con el horario?">
          <button
            type="button"
            role="radio"
            :aria-checked="!keepBlocked"
            class="bcp__option"
            :class="{ 'bcp__option--active': !keepBlocked }"
            @click="keepBlocked = false"
          >
            <v-icon class="bcp__radio" size="18" aria-hidden="true">
              {{ !keepBlocked ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank' }}
            </v-icon>
            <span class="bcp__option-copy">
              <span class="bcp__option-title">Marcar disponible</span>
              <span class="bcp__option-sub">
                El horario queda libre. Si hay alguien en la cola, se le envía el link de
                confirmación.
              </span>
            </span>
          </button>

          <button
            type="button"
            role="radio"
            :aria-checked="keepBlocked"
            class="bcp__option"
            :class="{ 'bcp__option--active': keepBlocked }"
            @click="keepBlocked = true"
          >
            <v-icon class="bcp__radio" size="18" aria-hidden="true">
              {{ keepBlocked ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank' }}
            </v-icon>
            <span class="bcp__option-copy">
              <span class="bcp__option-title">Mantener ocupado</span>
              <span class="bcp__option-sub">
                El horario queda bloqueado y no se ofrece a la cola.
              </span>
            </span>
          </button>
        </div>
      </div>

      <label class="bcp__field">
        <span class="bcp__label">Motivo de cancelación <span class="bcp__optional">(opcional)</span></span>
        <textarea
          v-model="reason"
          class="bcp__textarea"
          rows="3"
          placeholder="Ej. El cliente no puede asistir"
          spellcheck="false"
        />
      </label>
    </div>

    <footer class="bcp__actions">
      <button type="button" class="bcp__back" @click="emit('close')">Volver</button>
      <button type="button" class="bcp__confirm" @click="confirm">
        <v-icon size="16" aria-hidden="true">mdi-calendar-remove-outline</v-icon>
        Cancelar turno
      </button>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatDate } from '@/shared/utils/format';
import type { Booking } from '../../types/booking.types';

const props = defineProps<{
  booking: Booking;
}>();

const emit = defineEmits<{
  close: [];
  confirm: [data: { keepBlocked: boolean; reason: string }];
}>();

const keepBlocked = ref(false);
const reason = ref('');

const bookingSummary = computed(() => {
  const name = props.booking.customer_name || 'Sin nombre';
  const service = props.booking.service?.name || 'Servicio';
  const date = props.booking.date ? formatDate(props.booking.date) : '';
  const time = props.booking.start_time?.slice(0, 5) ?? '';
  return [`${name} — ${service}`, [date, time].filter(Boolean).join(' · ')]
    .filter(Boolean)
    .join(' · ');
});

function confirm() {
  emit('confirm', {
    keepBlocked: keepBlocked.value,
    reason: reason.value,
  });
}
</script>

<style scoped>
.bcp {
  --bcp-line: rgb(var(--v-theme-on-surface), 0.12);
  display: flex;
  flex-direction: column;
  border: 1px solid rgb(var(--v-theme-error), 0.22);
  background: rgb(var(--v-theme-error), 0.025);
}

.bcp__head {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid var(--bcp-line);
}

.bcp__kicker {
  font-size: 9px;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-error), 0.85);
}

.bcp__summary {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: rgb(var(--v-theme-on-surface), 0.58);
}

.bcp__body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 14px 16px;
}

.bcp__field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.bcp__label {
  font-size: 9px;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.bcp__optional {
  font-weight: 400;
  letter-spacing: 0.02em;
  text-transform: none;
  color: rgb(var(--v-theme-on-surface), 0.36);
}

.bcp__option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  min-height: 48px;
  padding: 10px 2px;
  border: 0;
  border-bottom: 1px solid var(--bcp-line);
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.bcp__option:last-child {
  border-bottom: 0;
}

.bcp__option:active {
  background: rgb(var(--v-theme-on-surface), 0.05);
}

.bcp__option:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.bcp__radio {
  flex-shrink: 0;
  color: rgb(var(--v-theme-on-surface), 0.38);
}

.bcp__option--active .bcp__radio {
  color: rgb(var(--v-theme-on-surface), 0.85);
}

.bcp__option-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.bcp__option-title {
  font-size: 13px;
  line-height: 1.4;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface), 0.88);
}

.bcp__option-sub {
  font-size: 11px;
  line-height: 1.45;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.bcp__textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 76px;
  padding: 9px 1px;
  border: 0;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.2);
  border-radius: 0;
  background: transparent;
  color: rgb(var(--v-theme-on-surface), 0.9);
  font: inherit;
  font-size: 16px;
  line-height: 1.5;
  resize: vertical;
  outline: none;
}

.bcp__textarea::placeholder {
  color: rgb(var(--v-theme-on-surface), 0.3);
}

.bcp__textarea:focus-visible {
  border-bottom-color: rgb(var(--v-theme-on-surface), 0.75);
  box-shadow: inset 0 -1px 0 rgb(var(--v-theme-on-surface), 0.75);
}

.bcp__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  padding: 10px 12px;
  border-top: 1px solid var(--bcp-line);
}

.bcp__back,
.bcp__confirm {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 13px;
  border-radius: 5px;
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}

.bcp__back {
  border: 0;
  background: transparent;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.bcp__confirm {
  border: 1px solid rgb(var(--v-theme-error), 0.32);
  background: rgb(var(--v-theme-error), 0.07);
  color: rgb(var(--v-theme-error));
}

.bcp__back:active {
  background: rgb(var(--v-theme-on-surface), 0.06);
}

.bcp__confirm:active {
  background: rgb(var(--v-theme-error), 0.13);
}

.bcp__back:focus-visible,
.bcp__confirm:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

@media (max-width: 480px) {
  .bcp__actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  .bcp__back,
  .bcp__confirm {
    width: 100%;
  }
}
</style>
