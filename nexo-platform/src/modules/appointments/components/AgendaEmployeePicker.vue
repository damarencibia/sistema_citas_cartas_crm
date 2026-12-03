<template>
  <div class="aep" :class="{ 'aep--disabled': disabled }">
    <v-menu
      :model-value="open"
      :disabled="disabled"
      :close-on-content-click="false"
      :offset="[0, 6]"
      location="bottom start"
      @update:model-value="onMenuUpdate"
    >
      <template #activator="{ props: activatorProps }">
        <button
          v-bind="activatorProps"
          type="button"
          class="aep__trigger"
          :aria-label="triggerAriaLabel"
          :aria-expanded="open"
          :disabled="disabled"
          aria-haspopup="listbox"
        >
          <span class="aep__avatar" :class="{ 'aep__avatar--empty': !selected }">
            <template v-if="selected">
              <span class="aep__avatar-initials">{{ initials(selected) }}</span>
              <span
                class="aep__avatar-dot"
                :style="{ backgroundColor: selected.color }"
                aria-hidden="true"
              />
            </template>
            <v-icon v-else size="18" aria-hidden="true">mdi-account-outline</v-icon>
          </span>

          <span class="aep__trigger-copy">
            <span class="aep__trigger-label">Empleado</span>
            <span class="aep__trigger-name" :class="{ 'aep__trigger-name--empty': !selected }">
              {{ disabled ? 'No aplica' : selected ? fullName(selected) : 'Seleccionar' }}
            </span>
          </span>

          <v-icon class="aep__chevron" size="18" aria-hidden="true"> mdi-chevron-down </v-icon>
        </button>
      </template>

      <v-sheet class="aep__menu" rounded="xl">
        <!-- prettier-ignore -->
        <v-progress-linear
          v-if="loading"
          indeterminate
          height="2"
          color="primary"
        />

        <div class="aep__search">
          <v-text-field
            ref="searchInput"
            v-model="search"
            density="compact"
            variant="plain"
            hide-details
            prepend-inner-icon="mdi-magnify"
            placeholder="Buscar empleado"
            autofocus
          />
        </div>

        <!-- prettier-ignore -->
        <v-list
          class="aep__list"
          density="compact"
          role="listbox"
          aria-label="Empleados"
        >
          <v-list-item
            v-if="!search.trim()"
            class="aep__item"
            :class="{ 'aep__item--active': !modelValue }"
            role="option"
            :aria-selected="!modelValue"
            @click="select(null)"
          >
            <template #prepend>
              <span class="aep__avatar aep__avatar--empty">
                <v-icon size="18" aria-hidden="true">mdi-account-off-outline</v-icon>
              </span>
            </template>

            <v-list-item-title class="aep__item-title"> Sin empleado </v-list-item-title>

            <template #append>
              <!-- prettier-ignore -->
              <v-icon
                v-if="!modelValue"
                size="18"
                color="primary"
                aria-hidden="true"
              >
                mdi-check
              </v-icon>
            </template>
          </v-list-item>

          <v-list-item
            v-for="employee in filteredEmployees"
            :key="employee.id"
            class="aep__item"
            :class="{ 'aep__item--active': employee.id === modelValue }"
            role="option"
            :aria-selected="employee.id === modelValue"
            @click="select(employee.id)"
          >
            <template #prepend>
              <span class="aep__avatar">
                <span class="aep__avatar-initials">{{ initials(employee) }}</span>
                <span
                  class="aep__avatar-dot"
                  :style="{ backgroundColor: employee.color }"
                  aria-hidden="true"
                />
              </span>
            </template>

            <v-list-item-title class="aep__item-title">
              {{ fullName(employee) }}
            </v-list-item-title>

            <template #append>
              <v-icon
                v-if="employee.id === modelValue"
                size="18"
                color="primary"
                aria-hidden="true"
              >
                mdi-check
              </v-icon>
            </template>
          </v-list-item>
        </v-list>

        <div v-if="!loading && !filteredEmployees.length" class="aep__empty">
          {{ employees.length ? 'Sin resultados' : 'No hay empleados activos' }}
        </div>
      </v-sheet>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import type { Employee } from '../types/employee.types';

interface FocusableInput {
  focus: () => void;
}

const props = withDefaults(
  defineProps<{
    modelValue: string | null;
    employees: Employee[];
    loading?: boolean;
    disabled?: boolean;
  }>(),
  { loading: false, disabled: false },
);

const emit = defineEmits<{
  'update:modelValue': [value: string | null];
}>();

const open = ref(false);
const search = ref('');
const searchInput = ref<FocusableInput | null>(null);

const selected = computed(
  () => props.employees.find((employee) => employee.id === props.modelValue) ?? null,
);

const triggerAriaLabel = computed(() =>
  props.disabled
    ? 'Selector de empleado desactivado en vista Equipo'
    : selected.value
      ? `Empleado: ${fullName(selected.value)}`
      : 'Seleccionar empleado',
);

const filteredEmployees = computed(() => {
  const query = normalize(search.value.trim());
  if (!query) return props.employees;
  return props.employees.filter((employee) => normalize(fullName(employee)).includes(query));
});

async function onMenuUpdate(value: boolean) {
  open.value = value;
  if (!value) return;

  search.value = '';
  await nextTick();
  searchInput.value?.focus();
}

function select(employeeId: string | null) {
  emit('update:modelValue', employeeId);
  open.value = false;
}

function fullName(employee: Employee) {
  return `${employee.first_name} ${employee.last_name}`.trim();
}

function initials(employee: Employee) {
  const value = `${employee.first_name?.charAt(0) ?? ''}${employee.last_name?.charAt(0) ?? ''}`;
  return value.toUpperCase() || '?';
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
</script>

<style scoped>
.aep {
  width: 100%;
  min-width: 0;
}

.aep__trigger {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 0 10px 0 8px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface), 0.86);
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease;
}

.aep__trigger:not(:disabled):hover {
  border-color: rgb(var(--v-theme-on-surface), 0.2);
  background: rgb(var(--v-theme-on-surface), 0.04);
}

.aep__trigger:not(:disabled):active {
  background: rgb(var(--v-theme-on-surface), 0.07);
}

.aep__trigger:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.aep--disabled .aep__trigger {
  border-color: rgb(var(--v-theme-on-surface), 0.1);
  background: rgb(var(--v-theme-on-surface), 0.03);
  color: rgb(var(--v-theme-on-surface), 0.42);
  cursor: not-allowed;
}

.aep--disabled .aep__avatar {
  opacity: 0.5;
}

.aep--disabled .aep__trigger-label,
.aep--disabled .aep__trigger-name,
.aep--disabled .aep__chevron {
  color: rgb(var(--v-theme-on-surface), 0.42);
}

.aep__avatar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: 0 0 30px;
  border-radius: 50%;
  background: rgb(var(--v-theme-on-surface), 0.08);
  color: rgb(var(--v-theme-on-surface), 0.78);
}

.aep__avatar--empty {
  color: rgb(var(--v-theme-on-surface), 0.48);
}

.aep__avatar-initials {
  font-size: 10px;
  line-height: 1;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.aep__avatar-dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 8px;
  height: 8px;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
}

.aep__trigger-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.aep__trigger-label {
  overflow: hidden;
  font-size: 9px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface), 0.42);
}

.aep__trigger-name {
  overflow: hidden;
  font-size: 12px;
  line-height: 1.25;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface), 0.9);
}

.aep__trigger-name--empty {
  color: rgb(var(--v-theme-on-surface), 0.52);
  font-weight: 500;
}

.aep__chevron {
  flex: 0 0 auto;
  color: rgb(var(--v-theme-on-surface), 0.42);
}

.aep__menu {
  width: min(320px, calc(100vw - 24px));
  overflow: hidden;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 16px 40px rgb(0, 0, 0, 0.18);
}

.aep__search {
  padding: 8px 12px 4px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.1);
}

.aep__search :deep(.v-field) {
  font-size: 13px;
}

.aep__search :deep(.v-field__input) {
  min-height: 36px;
  padding-top: 0;
  padding-bottom: 0;
}

.aep__list {
  max-height: 300px;
  padding: 4px;
  overflow-y: auto;
}

.aep__item {
  min-height: 48px;
  border-radius: 10px;
}

.aep__item--active {
  background: rgb(var(--v-theme-primary), 0.08);
}

.aep__item-title {
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface), 0.9);
}

.aep__empty {
  padding: 14px 12px 16px;
  text-align: center;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

@media (prefers-reduced-motion: reduce) {
  .aep__trigger {
    transition: none;
  }
}
</style>
