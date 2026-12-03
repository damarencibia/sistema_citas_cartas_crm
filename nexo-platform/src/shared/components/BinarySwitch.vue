<template>
  <button
    type="button"
    class="binary-switch"
    :class="{
      'binary-switch--right': !modelValue,
      'binary-switch--compact': compact,
      'binary-switch--sheet': variant === 'sheet',
    }"
    role="switch"
    :aria-checked="!modelValue"
    :aria-label="switchLabel"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span class="binary-switch__track" aria-hidden="true">
      <span class="binary-switch__thumb" />
    </span>

    <span class="binary-switch__label" aria-hidden="true">
      {{ activeLabel }}
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    /** true = opción izquierda activa; false = opción derecha activa. */
    modelValue: boolean;
    leftLabel: string;
    rightLabel: string;
    switchLabel: string;
    compact?: boolean;
    variant?: 'default' | 'sheet';
  }>(),
  {
    compact: false,
    variant: 'default',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

/** La única etiqueta visible es la del modo activo, siempre a la derecha del control. */
const activeLabel = computed(() => (props.modelValue ? props.leftLabel : props.rightLabel));
</script>

<style scoped>
.binary-switch {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  min-height: 44px;
  margin: 0;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.binary-switch:active {
  background: rgb(var(--v-theme-on-surface), 0.07);
}

.binary-switch:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.binary-switch__label {
  max-width: 90px;
  overflow: hidden;
  font-size: 10px;
  line-height: 1.2;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--v-theme-primary));
  font-weight: 700;
  opacity: 1;
  transition:
    max-width 0.18s ease,
    opacity 0.12s ease 60ms,
    color 0.14s ease;
}

.binary-switch__track {
  position: relative;
  display: inline-block;
  width: 36px;
  height: 20px;
  flex: 0 0 36px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.18);
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.12);
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.binary-switch--right .binary-switch__track {
  border-color: rgb(var(--v-theme-primary), 0.45);
  background: rgb(var(--v-theme-primary), 0.9);
}

.binary-switch__thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 1px 3px rgb(0, 0, 0, 0.22);
  transform: translateX(0);
  transition: transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.binary-switch--right .binary-switch__thumb {
  transform: translateX(16px);
}

.binary-switch--compact {
  gap: 0;
}

.binary-switch--compact .binary-switch__label {
  max-width: 0;
  opacity: 0;
  transition:
    max-width 0.14s ease,
    opacity 0.08s ease,
    color 0.14s ease;
}

.binary-switch--sheet {
  min-height: 52px;
}

@media (prefers-reduced-motion: reduce) {
  .binary-switch,
  .binary-switch__label,
  .binary-switch__track,
  .binary-switch__thumb {
    transition: none;
  }
}
</style>
