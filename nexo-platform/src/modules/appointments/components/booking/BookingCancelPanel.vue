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
                El horario queda libre. Podés ofrecerlo a la cola o dejarlo disponible.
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

      <div v-if="!keepBlocked" class="bcp__field bcp__queue">
        <div class="bcp__queue-head">
          <span class="bcp__label">Cola de espera</span>
          <span v-if="waitingCandidates.length" class="bcp__queue-count">
            {{ waitingCandidates.length }}
          </span>
        </div>

        <p v-if="!waitingCandidates.length" class="bcp__queue-empty">
          No hay nadie en la cola. El horario quedará libre.
        </p>

        <template v-else>
          <div role="radiogroup" aria-label="Qué hacer con la cola de espera">
            <button
              v-for="option in queueOptions"
              :key="option.value"
              type="button"
              role="radio"
              :aria-checked="queueMode === option.value"
              class="bcp__option bcp__option--queue"
              :class="{ 'bcp__option--active': queueMode === option.value }"
              @click="chooseQueueMode(option.value)"
            >
              <v-icon class="bcp__radio" size="18" aria-hidden="true">
                {{ queueMode === option.value ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank' }}
              </v-icon>
              <span class="bcp__option-copy">
                <span class="bcp__option-title">{{ option.title }}</span>
                <span class="bcp__option-sub">{{ option.sub }}</span>
              </span>
            </button>
          </div>

          <div
            v-if="queueMode === 'specific'"
            class="bcp__candidates"
            role="radiogroup"
            aria-label="Elegir persona de la cola"
          >
            <button
              v-for="(entry, index) in waitingCandidates"
              :key="entry.id"
              type="button"
              role="radio"
              :aria-checked="selectedWaitlistId === entry.id"
              class="bcp__candidate"
              :class="{ 'bcp__candidate--active': selectedWaitlistId === entry.id }"
              @click="selectedWaitlistId = entry.id"
            >
              <v-icon class="bcp__candidate-radio" size="16" aria-hidden="true">
                {{
                  selectedWaitlistId === entry.id
                    ? 'mdi-radiobox-marked'
                    : 'mdi-radiobox-blank'
                }}
              </v-icon>
              <span class="bcp__candidate-copy">
                <span class="bcp__candidate-name">
                  {{ entry.customer_name }}
                  <span v-if="index === 0" class="bcp__candidate-tag">Primero</span>
                </span>
                <span class="bcp__candidate-meta">
                  <span v-if="entry.customer_phone">{{ entry.customer_phone }}</span>
                  <span
                    v-if="entry.customer_phone && preferredTime(entry)"
                    class="bcp__candidate-sep"
                    aria-hidden="true"
                  >
                    ·
                  </span>
                  <span v-if="preferredTime(entry)">{{ preferredTime(entry) }}</span>
                </span>
              </span>
            </button>
          </div>
        </template>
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

      <p class="bcp__confirm-hint">{{ confirmHint }}</p>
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
import { computed, ref, watch } from 'vue';
import { formatDate } from '@/shared/utils/format';
import type {
  Booking,
  CancelQueueAction,
  CancelTurnPayload,
  WaitlistEntry,
} from '../../types/booking.types';

const props = defineProps<{
  booking: Booking;
  waitlistEntries?: WaitlistEntry[];
}>();

const emit = defineEmits<{
  close: [];
  confirm: [data: CancelTurnPayload];
}>();

const keepBlocked = ref(false);
const reason = ref('');

const waitingCandidates = computed(() =>
  [...(props.waitlistEntries ?? [])]
    .filter((entry) => entry.status === 'waiting')
    .sort(
      (a, b) =>
        a.position - b.position ||
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    ),
);

const firstCandidate = computed(() => waitingCandidates.value[0] ?? null);

const queueMode = ref<CancelQueueAction>(
  waitingCandidates.value.length ? 'first' : 'release',
);
const selectedWaitlistId = ref<string | null>(firstCandidate.value?.id ?? null);
const queueTouched = ref(false);

const queueOptions = computed(() => {
  const first = firstCandidate.value;
  return [
    {
      value: 'first' as const,
      title: 'Enviar link al primero',
      sub: first
        ? `${first.customer_name} recibirá el link de confirmación.`
        : 'Se enviará al primero de la cola.',
    },
    {
      value: 'specific' as const,
      title: 'Elegir a quién ofrecer',
      sub: 'Seleccioná una persona de la lista para enviarle el link.',
    },
    {
      value: 'release' as const,
      title: 'Solo liberar el turno',
      sub: 'El horario queda libre, sin enviar oferta a la cola.',
    },
  ];
});

const selectedCandidate = computed(
  () => waitingCandidates.value.find((entry) => entry.id === selectedWaitlistId.value) ?? null,
);

const confirmHint = computed(() => {
  if (keepBlocked.value) {
    return 'Se cancela la cita y el horario queda bloqueado.';
  }
  if (!waitingCandidates.value.length || queueMode.value === 'release') {
    return 'Se cancela la cita y el horario queda libre, sin oferta a la cola.';
  }
  if (queueMode.value === 'first') {
    const name = firstCandidate.value?.customer_name;
    return name
      ? `Se cancela la cita y se envía el link a ${name}.`
      : 'Se cancela la cita y se envía el link al primero de la cola.';
  }
  return selectedCandidate.value
    ? `Se cancela la cita y se envía el link a ${selectedCandidate.value.customer_name}.`
    : 'Se cancela la cita y se envía el link a la persona seleccionada.';
});

const bookingSummary = computed(() => {
  const name = props.booking.customer_name || 'Sin nombre';
  const service = props.booking.service?.name || 'Servicio';
  const date = props.booking.date ? formatDate(props.booking.date) : '';
  const time = props.booking.start_time?.slice(0, 5) ?? '';
  return [`${name} — ${service}`, [date, time].filter(Boolean).join(' · ')]
    .filter(Boolean)
    .join(' · ');
});

watch(waitingCandidates, (candidates) => {
  if (!candidates.length) {
    queueMode.value = 'release';
    selectedWaitlistId.value = null;
    return;
  }
  if (!queueTouched.value && queueMode.value === 'release') {
    queueMode.value = 'first';
  }
  if (!selectedWaitlistId.value || !candidates.some((c) => c.id === selectedWaitlistId.value)) {
    selectedWaitlistId.value = candidates[0].id;
  }
});

function chooseQueueMode(mode: CancelQueueAction) {
  queueTouched.value = true;
  queueMode.value = mode;
  if (mode === 'specific' && !selectedWaitlistId.value) {
    selectedWaitlistId.value = firstCandidate.value?.id ?? null;
  }
}

function preferredTime(entry: WaitlistEntry): string {
  if (entry.preference === 'flexible') return 'Horario flexible';
  const raw = entry.preferred_time_start ?? entry.preferred_times?.[0] ?? '';
  return raw ? raw.slice(0, 5) : '';
}

function confirm() {
  const hasCandidates = waitingCandidates.value.length > 0;
  const queueAction: CancelQueueAction = keepBlocked.value
    ? 'release'
    : !hasCandidates
      ? 'release'
      : queueMode.value;
  const waitlistId =
    !keepBlocked.value && queueAction === 'specific'
      ? selectedWaitlistId.value ?? firstCandidate.value?.id ?? null
      : null;
  emit('confirm', {
    keepBlocked: keepBlocked.value,
    reason: reason.value,
    queueAction,
    waitlistId,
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

.bcp__queue {
  padding-top: 14px;
  border-top: 1px solid var(--bcp-line);
}

.bcp__queue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.bcp__queue-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  padding: 1px 5px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.18);
  border-radius: 4px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  color: rgb(var(--v-theme-on-surface), 0.65);
  font-size: 10px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.bcp__queue-empty {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.bcp__option--queue {
  min-height: 42px;
  padding: 8px 2px;
}

.bcp__candidates {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin-top: 2px;
  padding-left: 28px;
}

.bcp__candidate {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 7px 2px;
  border: 0;
  border-bottom: 1px solid var(--bcp-line);
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.bcp__candidate:last-child {
  border-bottom: 0;
}

.bcp__candidate:active {
  background: rgb(var(--v-theme-on-surface), 0.05);
}

.bcp__candidate:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.bcp__candidate-radio {
  flex-shrink: 0;
  margin-top: 1px;
  color: rgb(var(--v-theme-on-surface), 0.38);
}

.bcp__candidate--active .bcp__candidate-radio {
  color: rgb(var(--v-theme-on-surface), 0.85);
}

.bcp__candidate-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.bcp__candidate-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 1.35;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface), 0.86);
}

.bcp__candidate-tag {
  flex-shrink: 0;
  padding: 1px 5px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.18);
  border-radius: 4px;
  font-size: 8px;
  line-height: 1.4;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.58);
}

.bcp__candidate-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 10px;
  line-height: 1.4;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.bcp__candidate-sep {
  color: rgb(var(--v-theme-on-surface), 0.3);
}

.bcp__confirm-hint {
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid var(--bcp-line);
  font-size: 10px;
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface), 0.5);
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
