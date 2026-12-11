<template>
  <div class="customers">
    <header class="customers__head">
      <div class="customers__heading">
        <p class="customers__kicker">{{ kicker }}</p>
        <h1 class="customers__title">{{ title }}</h1>
        <p class="customers__meta">{{ meta }}</p>
      </div>

      <div class="customers__actions">
        <v-btn
          v-if="canManage"
          color="primary"
          variant="flat"
          class="customers__create"
          @click="openCreate"
        >
          <template #prepend>
            <UserPlus :size="16" :stroke-width="2.2" aria-hidden="true" />
          </template>
          Nuevo Cliente
        </v-btn>
      </div>
    </header>

    <section class="customers-kpis" aria-label="Resumen de clientes">
      <article class="customers-kpi">
        <span class="customers-kpi__icon customers-kpi__icon--primary" aria-hidden="true">
          <v-icon size="18">mdi-account-group-outline</v-icon>
        </span>
        <div>
          <div class="customers-kpi__value">{{ customers.length }}</div>
          <div class="customers-kpi__label">{{ totalLabel }}</div>
        </div>
      </article>

      <article class="customers-kpi">
        <span class="customers-kpi__icon customers-kpi__icon--success" aria-hidden="true">
          <v-icon size="18">mdi-account-check-outline</v-icon>
        </span>
        <div>
          <div class="customers-kpi__value">{{ activeCount }}</div>
          <div class="customers-kpi__label">Con visitas recientes</div>
        </div>
      </article>

      <article class="customers-kpi">
        <span class="customers-kpi__icon customers-kpi__icon--accent" aria-hidden="true">
          <v-icon size="18">mdi-checkbox-multiple-marked-outline</v-icon>
        </span>
        <div>
          <div class="customers-kpi__value">{{ selectedIds.length }}</div>
          <div class="customers-kpi__label">Seleccionados</div>
        </div>
      </article>
    </section>

    <section class="customers__card" aria-label="Listado de clientes">
      <div class="customers__toolbar">
        <div class="customers__search">
          <v-text-field
            v-model="search"
            label="Buscar clientes"
            prepend-inner-icon="mdi-magnify"
            density="compact"
            variant="outlined"
            hide-details
            clearable
            @update:model-value="page = 1"
          />
        </div>

        <div class="customers__filters" role="group" aria-label="Acciones de selección y eliminación">
          <button
            type="button"
            class="customers-pill"
            :class="{ 'customers-pill--active': allFilteredSelected }"
            :disabled="!filteredCustomers.length"
            @click="toggleAllFiltered"
          >
            <v-icon size="15" aria-hidden="true">
              {{ allFilteredSelected ? 'mdi-checkbox-multiple-marked' : 'mdi-checkbox-multiple-blank-outline' }}
            </v-icon>
            {{ allFilteredSelected ? 'Deseleccionar todos' : 'Seleccionar todos' }}
          </button>

          <button
            v-if="selectedIds.length"
            type="button"
            class="customers-pill"
            @click="clearSelection"
          >
            <v-icon size="15" aria-hidden="true">mdi-close</v-icon>
            Limpiar
          </button>

          <button
            v-if="selectedIds.length"
            type="button"
            class="customers-pill customers-pill--danger"
            :disabled="deleting"
            @click="onDeleteSelected"
          >
            <v-icon size="15" aria-hidden="true">mdi-trash-can-outline</v-icon>
            Eliminar seleccionados · {{ selectedIds.length }}
          </button>
        </div>
      </div>

      <div v-if="store.loading" class="customers__loading">
        <v-skeleton-loader type="table" />
      </div>

      <EmptyState
        v-else-if="customers.length === 0"
        icon="mdi-account-plus-outline"
        :title="emptyTitle"
        :description="emptyDescription"
      >
        <template v-if="canManage" #actions>
          <v-btn
            color="primary"
            variant="flat"
            class="customers__create"
            @click="openCreate"
          >
            <template #prepend>
              <UserPlus :size="16" :stroke-width="2.2" aria-hidden="true" />
            </template>
            {{ canManage ? 'Agregar primer cliente' : 'Añadir cliente' }}
          </v-btn>
        </template>
      </EmptyState>

      <EmptyState
        v-else-if="filteredCustomers.length === 0"
        icon="mdi-magnify"
        title="Sin resultados"
        :description="`Ningún cliente coincide con “${search}”`"
      />

      <template v-else>
        <div class="customers-tablewrap">
          <table class="customers-table">
            <thead>
              <tr>
                <th class="customers-table__check">
                  <v-checkbox
                    :model-value="allFilteredSelected"
                    :indeterminate="someFilteredSelected && !allFilteredSelected"
                    density="compact"
                    hide-details
                    aria-label="Seleccionar todos los clientes"
                    @update:model-value="setAllFiltered(Boolean($event))"
                  />
                </th>
                <th>Nombre</th>
                <th>Teléfono</th>
                <th>Email</th>
                <th class="num">Visitas</th>
                <th class="num">Gastado</th>
                <th>Última visita</th>
                <th class="actions"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="customer in pageItems"
                :key="customer.id"
                class="customers-table__row"
                :class="{ 'customers-table__row--selected': selectedIds.includes(customer.id) }"
                @click="openDetail($event, customer)"
              >
                <td class="customers-table__check" @click.stop>
                  <v-checkbox
                    :model-value="selectedIds.includes(customer.id)"
                    density="compact"
                    hide-details
                    :aria-label="`Seleccionar ${fullNameOf(customer)}`"
                    @update:model-value="setCustomerSelected(customer.id, Boolean($event))"
                  />
                </td>
                <td>
                  <div class="customers-table__name">
                    <span class="customers-avatar" aria-hidden="true">{{ initialsOf(customer) }}</span>
                    <span class="customers-table__truncate" :title="fullNameOf(customer)">
                      {{ fullNameOf(customer) }}
                    </span>
                  </div>
                </td>
                <td><span class="customers-table__muted">{{ customer.phone || '—' }}</span></td>
                <td><span class="customers-table__muted customers-table__truncate">{{ customer.email || '—' }}</span></td>
                <td class="num">{{ customer.total_visits ?? 0 }}</td>
                <td class="num customers-table__strong">{{ formatCurrency(customer.total_spent ?? 0) }}</td>
                <td>
                  <span v-if="customer.last_visit_at" class="customers-table__muted">
                    {{ formatRelative(customer.last_visit_at) }}
                  </span>
                  <span v-else class="customers-table__muted">Nunca</span>
                </td>
                <td class="actions" @click.stop>
                  <div class="customers-table__actions">
                    <button
                      v-if="canManage"
                      type="button"
                      class="customers-icon-btn"
                      aria-label="Editar cliente"
                      @click="openEdit(customer)"
                    >
                      <v-icon size="16" aria-hidden="true">mdi-pencil-outline</v-icon>
                    </button>
                    <button
                      type="button"
                      class="customers-icon-btn customers-icon-btn--danger"
                      aria-label="Eliminar cliente"
                      :disabled="deleting"
                      @click="onDelete(customer)"
                    >
                      <v-icon size="16" aria-hidden="true">mdi-trash-can-outline</v-icon>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="customers__pager">
          <span>
            {{ pageRangeStart }}–{{ pageRangeEnd }} de {{ filteredCustomers.length }}
            <span class="customers__pager-extra">
              · {{ selectedIds.length }} seleccionados
            </span>
          </span>

          <div class="customers__pager-controls">
            <button
              type="button"
              class="customers-pager-btn"
              :disabled="page <= 1"
              @click="page -= 1"
            >
              <v-icon size="16" aria-hidden="true">mdi-chevron-left</v-icon>
            </button>
            <span>{{ page }} / {{ pageCount }}</span>
            <button
              type="button"
              class="customers-pager-btn"
              :disabled="page >= pageCount"
              @click="page += 1"
            >
              <v-icon size="16" aria-hidden="true">mdi-chevron-right</v-icon>
            </button>
          </div>
        </div>
      </template>
    </section>

    <CustomerForm
      v-if="canManage"
      :visible="showForm"
      :customer="editingCustomer"
      :loading="saving"
      @close="showForm = false"
      @save="onSave"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { UserPlus } from 'lucide-vue-next';
import EmptyState from '@/shared/components/EmptyState.vue';
import { useNotification } from '@/shared/composables/useNotification';
import { useConfirm } from '@/shared/composables/useConfirm';
import { formatCurrency, formatRelative } from '@/shared/utils/format';
import { useCustomerStore } from '../stores/customer.store';
import { useOwnEmployee } from '@/modules/appointments/composables/useOwnEmployee';
import CustomerForm from '../components/CustomerForm.vue';
import type { CreateCustomerDTO, Customer } from '../types/customer.types';

const props = withDefaults(
  defineProps<{
    scope?: 'admin' | 'employee';
  }>(),
  { scope: 'admin' },
);

const store = useCustomerStore();
const notification = useNotification();
const { confirm: confirmAction } = useConfirm();
const router = useRouter();
const { resolveOwnEmployeeId } = useOwnEmployee();

const isEmployeeScope = computed(() => props.scope === 'employee');
const canManage = computed(() => !isEmployeeScope.value);

const kicker = computed(() => (isEmployeeScope.value ? 'Mi espacio' : 'CRM'));
const title = computed(() => (isEmployeeScope.value ? 'Mis Clientes' : 'Clientes'));
const meta = computed(() =>
  isEmployeeScope.value
    ? 'Personas atendidas por ti con citas completadas'
    : 'Base de datos de clientes, historial y fidelización',
);
const totalLabel = computed(() => (isEmployeeScope.value ? 'Clientes atendidos' : 'Clientes totales'));
const emptyTitle = computed(() => (isEmployeeScope.value ? 'Aún no has atendido clientes' : 'Todavía no tienes clientes'));
const emptyDescription = computed(() =>
  isEmployeeScope.value
    ? 'Cuando completes citas, los clientes atendidos aparecerán aquí.'
    : 'Los clientes se crean aquí o automáticamente cuando reservan una cita',
);

const search = ref('');
const page = ref(1);
const pageSize = 20;
const selectedIds = ref<string[]>([]);
const deleting = ref(false);

const customers = computed(() => store.customers);

/** Cliente con actividad en los últimos 90 días */
const activeCount = computed(() => {
  const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
  return customers.value.filter(
    (c) => c.last_visit_at && Date.parse(c.last_visit_at) >= cutoff,
  ).length;
});

const filteredCustomers = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase();
  if (!q) return customers.value;
  return customers.value.filter(
    (c) =>
      fullNameOf(c).toLowerCase().includes(q) ||
      (c.email ?? '').toLowerCase().includes(q) ||
      (c.phone ?? '').toLowerCase().includes(q),
  );
});

const pageCount = computed(() => Math.max(1, Math.ceil(filteredCustomers.value.length / pageSize)));
const pageItems = computed(() => {
  const start = (page.value - 1) * pageSize;
  return filteredCustomers.value.slice(start, start + pageSize);
});
const pageRangeStart = computed(() => (filteredCustomers.value.length === 0 ? 0 : (page.value - 1) * pageSize + 1));
const pageRangeEnd = computed(() => Math.min(page.value * pageSize, filteredCustomers.value.length));

const filteredIds = computed(() => filteredCustomers.value.map((c) => c.id));
const allFilteredSelected = computed(
  () => filteredIds.value.length > 0 && filteredIds.value.every((id) => selectedIds.value.includes(id)),
);
const someFilteredSelected = computed(() => selectedIds.value.some((id) => filteredIds.value.includes(id)));

function fullNameOf(customer: Customer): string {
  return `${customer.first_name} ${customer.last_name}`.trim();
}

function initialsOf(customer: Customer): string {
  return `${customer.first_name?.[0] ?? ''}${customer.last_name?.[0] ?? ''}`.toUpperCase();
}

function clearSelection() {
  selectedIds.value = [];
}

function setCustomerSelected(id: string, selected: boolean) {
  const current = new Set(selectedIds.value);
  if (selected) current.add(id);
  else current.delete(id);
  selectedIds.value = [...current];
}

function setAllFiltered(selected: boolean) {
  const ids = filteredIds.value;
  if (selected) selectedIds.value = [...new Set([...selectedIds.value, ...ids])];
  else selectedIds.value = selectedIds.value.filter((id) => !ids.includes(id));
}

function toggleAllFiltered() {
  setAllFiltered(!allFilteredSelected.value);
}

function removeSelected(ids: string[]) {
  const removed = new Set(ids);
  selectedIds.value = selectedIds.value.filter((id) => !removed.has(id));
  page.value = Math.min(page.value, pageCount.value);
}

async function reloadCustomers() {
  if (isEmployeeScope.value) {
    const employeeId = await resolveOwnEmployeeId();
    await store.fetchCustomersForEmployee(employeeId);
  } else {
    await store.fetchCustomers();
  }
  page.value = 1;
}

onMounted(() => {
  void reloadCustomers().catch(() => notification.error('No se pudieron cargar los clientes'));
});

function openDetail(_event: unknown, customer: Customer) {
  if (!canManage.value) return;
  router.push(`/crm/customers/${customer.id}`);
}

const showForm = ref(false);
const editingCustomer = ref<Customer | null>(null);
const saving = ref(false);

function openCreate() {
  editingCustomer.value = null;
  showForm.value = true;
}

function openEdit(customer: Customer) {
  editingCustomer.value = customer;
  showForm.value = true;
}

async function onSave(dto: CreateCustomerDTO) {
  saving.value = true;
  try {
    if (editingCustomer.value) {
      await store.updateCustomer(editingCustomer.value.id, dto);
      notification.success('Cliente actualizado');
    } else {
      await store.createCustomer(dto);
      notification.success('Cliente creado');
    }
    showForm.value = false;
    editingCustomer.value = null;
  } catch {
    notification.error('No se pudo guardar el cliente');
  } finally {
    saving.value = false;
  }
}

async function deleteCustomers(ids: string[], titleText: string, message: string, confirmText: string) {
  if (!ids.length || deleting.value) return;
  const ok = await confirmAction(message, titleText, { danger: true, confirmText });
  if (!ok) return;

  deleting.value = true;
  try {
    await store.deleteCustomers(ids);
    removeSelected(ids);
    notification.success(ids.length === 1 ? 'Cliente eliminado' : `${ids.length} clientes eliminados`);
  } catch {
    notification.error(ids.length === 1 ? 'No se pudo eliminar el cliente' : 'No se pudieron eliminar los clientes');
  } finally {
    deleting.value = false;
  }
}

async function onDelete(customer: Customer) {
  const name = fullNameOf(customer);
  await deleteCustomers(
    [customer.id],
    'Eliminar Cliente',
    `Se eliminará "${name}" y dejará de aparecer en la lista. Su historial de citas se conservará.`,
    'Eliminar',
  );
}

async function onDeleteSelected() {
  const ids = [...selectedIds.value];
  if (!ids.length) return;
  const count = ids.length;
  const allCustomersSelected = count === customers.value.length && !(search.value ?? '').trim();
  const titleText = allCustomersSelected ? 'Eliminar Todos' : 'Eliminar Seleccionados';
  const confirmText = allCustomersSelected ? 'Eliminar todos' : 'Eliminar seleccionados';
  const message = `Se eliminarán ${count} ${count === 1 ? 'cliente' : 'clientes'} y dejarán de aparecer en la lista. Sus historiales de citas se conservarán.`;
  await deleteCustomers(ids, titleText, message, confirmText);
}
</script>

<style scoped>
/* ═══════ Lenguaje visual compartido con Agenda (agenda__card / panel Agenda) ═══════ */
.customers {
  min-width: 0;
  color: var(--text-primary);
}

.customers__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.customers__heading {
  min-width: 0;
}

.customers__kicker {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.customers__title {
  margin: 2px 0 0;
  font-size: 26px;
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.2;
  color: var(--text-primary);
}

.customers__meta {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-muted);
}

.customers__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.customers__create {
  min-height: 42px;
  padding: 0 20px;
  border: 1px solid rgb(var(--v-theme-primary));
  border-radius: 999px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.01em;
  text-transform: none;
  transition:
    filter 0.16s ease,
    transform 0.12s ease,
    border-color 0.16s ease;
}

.customers__create:hover {
  filter: brightness(1.07);
}

.customers__create:active {
  transform: scale(0.98);
  filter: brightness(0.97);
}

.customers__create:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary), 0.55);
  outline-offset: 2px;
}

.customers__create svg {
  flex: 0 0 auto;
}

/* KPIs */
.customers-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.customers-kpi {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 14px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.customers-kpi__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  flex-shrink: 0;
}

.customers-kpi__icon--primary {
  color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.1);
}

.customers-kpi__icon--success {
  color: rgb(var(--v-theme-success));
  background: rgb(var(--v-theme-success), 0.1);
}

.customers-kpi__icon--accent {
  color: rgb(var(--v-theme-info));
  background: rgb(var(--v-theme-info), 0.1);
}

.customers-kpi__value {
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

.customers-kpi__label {
  margin-top: 3px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
}

/* Card */
.customers__card {
  min-width: 0;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  overflow: hidden;
}

.customers__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.09);
}

.customers__search {
  flex: 0 1 300px;
  min-width: 200px;
}

.customers__search :deep(.v-field) {
  border-radius: 10px;
  background: rgb(var(--v-theme-background));
}

.customers__filters {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.customers-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 6px 11px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.01em;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.customers-pill:hover:not(:disabled) {
  color: var(--text-primary);
  background: rgb(var(--v-theme-on-surface), 0.05);
  border-color: rgb(var(--v-theme-on-surface), 0.22);
}

.customers-pill:focus-visible,
.customers-icon-btn:focus-visible,
.customers-pager-btn:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.customers-pill--active {
  color: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary), 0.28);
  background: rgb(var(--v-theme-primary), 0.08);
}

.customers-pill--danger {
  color: rgb(var(--v-theme-error));
  border-color: rgb(var(--v-theme-error), 0.22);
  background: rgb(var(--v-theme-error), 0.05);
}

.customers-pill--danger:hover:not(:disabled) {
  color: rgb(var(--v-theme-error));
  background: rgb(var(--v-theme-error), 0.09);
  border-color: rgb(var(--v-theme-error), 0.32);
}

.customers-pill:disabled,
.customers-icon-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.customers__loading {
  padding: 16px;
}

/* Table */
.customers-tablewrap {
  overflow-x: auto;
}

.customers-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  min-width: 920px;
}

.customers-table th {
  text-align: left;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-faint);
  padding: 9px 10px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  white-space: nowrap;
  background: rgb(var(--v-theme-on-surface), 0.025);
}

.customers-table td {
  padding: 9px 10px;
  border-bottom: 1px solid rgb(var(--v-theme-on-surface), 0.07);
  color: var(--text-primary);
  vertical-align: middle;
}

.customers-table tr:last-child td {
  border-bottom: 0;
}

.customers-table__row {
  cursor: pointer;
}

.customers-table__row:hover td {
  background: rgb(var(--v-theme-on-surface), 0.035);
}

.customers-table__row--selected td {
  background: rgb(var(--v-theme-primary), 0.045);
}

.customers-table__check {
  width: 42px;
  padding-left: 8px;
  padding-right: 4px;
}

.customers-table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.customers-table th.num {
  text-align: right;
}

.customers-table .actions {
  text-align: right;
  width: 88px;
}

.customers-table__name {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 170px;
}

.customers-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  flex-shrink: 0;
  color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.1);
  font-size: 11px;
  font-weight: 700;
}

.customers-table__truncate {
  display: block;
  min-width: 0;
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.customers-table__muted {
  color: var(--text-muted);
}

.customers-table__strong {
  font-weight: 600;
}

.customers-table__actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}

.customers-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.customers-icon-btn:hover:not(:disabled) {
  color: var(--text-primary);
  background: rgb(var(--v-theme-on-surface), 0.06);
  border-color: rgb(var(--v-theme-on-surface), 0.1);
}

.customers-icon-btn--danger:hover:not(:disabled) {
  color: rgb(var(--v-theme-error));
  background: rgb(var(--v-theme-error), 0.07);
  border-color: rgb(var(--v-theme-error), 0.18);
}

/* Pager */
.customers__pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-top: 1px solid rgb(var(--v-theme-on-surface), 0.09);
  font-size: 11px;
  color: var(--text-muted);
}

.customers__pager-extra {
  color: var(--text-faint);
}

.customers__pager-controls {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-variant-numeric: tabular-nums;
}

.customers-pager-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.12);
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  color: var(--text-muted);
  cursor: pointer;
}

.customers-pager-btn:hover:not(:disabled) {
  color: var(--text-primary);
  background: rgb(var(--v-theme-on-surface), 0.05);
}

.customers-pager-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 1100px) {
  .customers-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .customers-kpis {
    grid-template-columns: minmax(0, 1fr);
  }

  .customers__heading {
    width: 100%;
  }

  .customers__actions {
    width: 100%;
  }

  .customers__create {
    width: 100%;
  }

  .customers__search {
    flex-basis: 100%;
  }

  .customers__filters {
    width: 100%;
  }
}

@media (max-width: 480px) {
  .customers-kpis {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
