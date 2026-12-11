<template>
  <div>
    <PageHeader
      title="Tenants"
      subtitle="Gestioná las cuentas, suscripciones y estado de cada negocio"
    >
      <template #actions>
        <v-btn
          variant="tonal"
          prepend-icon="mdi-refresh"
          :loading="store.tenantsLoading"
          @click="fetchTenants"
        >
          Actualizar
        </v-btn>
      </template>
    </PageHeader>

    <v-card class="platform-card pa-5 mb-4">
      <v-row dense>
        <v-col cols="12" md="5">
          <v-text-field
            v-model="filters.search"
            prepend-inner-icon="mdi-magnify"
            label="Buscar por nombre, slug o email"
            clearable
            hide-details
          />
        </v-col>
        <v-col cols="6" md="3">
          <v-select
            v-model="filters.status"
            :items="statusOptions"
            item-title="title"
            item-value="value"
            label="Estado"
            hide-details
          />
        </v-col>
        <v-col cols="6" md="4">
          <v-select
            v-model="filters.plan"
            :items="planOptions"
            item-title="title"
            item-value="value"
            label="Plan"
            hide-details
          />
        </v-col>
      </v-row>
    </v-card>

    <v-card class="platform-card overflow-hidden">
      <DataTable
        v-model:page="page"
        :items="store.tenants"
        :total="store.tenantsTotal"
        :loading="store.tenantsLoading"
        :headers="headers"
        :items-per-page="itemsPerPage"
      >
        <template #item.name="{ item }">
          <div class="d-flex align-center ga-3 py-1">
            <v-avatar
              size="38"
              color="primary"
              variant="tonal"
              rounded="lg"
              class="tenant-avatar"
            >
              <v-img v-if="item.logo_url" :src="item.logo_url" alt="" />
              <span v-else class="text-caption font-weight-bold">{{ initials(item.name) }}</span>
            </v-avatar>
            <div class="min-width-0">
              <RouterLink
                :to="`/platform/tenants/${item.id}`"
                class="tenant-name-link"
              >
                {{ item.name }}
              </RouterLink>
              <div class="tenant-slug">/{{ item.slug }}</div>
            </div>
          </div>
        </template>

        <template #item.owner_email="{ item }">
          <span class="text-body-2">{{ item.owner_email || '—' }}</span>
        </template>

        <template #item.plan_id="{ item }">
          <span class="text-body-2">{{ planName(item.plan_id) }}</span>
        </template>

        <template #item.status="{ item }">
          <StatusBadge :status="item.status" />
        </template>

        <template #item.days_left="{ item }">
          <span :class="['text-body-2', daysClass(item.days_left)]">
            {{ daysLabel(item.days_left) }}
          </span>
        </template>

        <template #item.mrr="{ item }">
          <span class="text-body-2 font-weight-medium">{{ formatUsd(Number(item.mrr)) }}</span>
        </template>

        <template #item.users_count="{ item }">
          <span class="text-body-2">{{ item.users_count }}</span>
        </template>

        <template #item.actions="{ item }">
          <v-menu location="bottom end">
            <template #activator="{ props }">
              <v-btn
                v-bind="props"
                icon
                size="small"
                variant="text"
                aria-label="Acciones"
              >
                <v-icon size="20">mdi-dots-vertical</v-icon>
              </v-btn>
            </template>
            <v-list density="compact">
              <v-list-item
                prepend-icon="mdi-open-in-new"
                title="Ver detalle"
                :to="`/platform/tenants/${item.id}`"
              />
              <v-list-item
                prepend-icon="mdi-cash-plus"
                title="Registrar pago"
                @click="openPayment(item)"
              />
              <v-list-item
                v-if="item.status === 'trial' || item.status === 'expired'"
                prepend-icon="mdi-calendar-plus"
                title="Extender prueba"
                @click="openTrial(item)"
              />
              <v-divider />
              <v-list-item
                v-if="item.status === 'suspended'"
                prepend-icon="mdi-play-circle-outline"
                title="Reactivar"
                @click="reactivate(item)"
              />
              <v-list-item
                v-else-if="item.status !== 'cancelled'"
                prepend-icon="mdi-block-helper"
                title="Suspender"
                @click="suspend(item)"
              />
              <v-divider />
              <v-list-item
                prepend-icon="mdi-delete-outline"
                title="Eliminar tenant"
                color="error"
                @click="openDelete(item)"
              />
            </v-list>
          </v-menu>
        </template>

        <template #no-data>
          <div class="pa-10 text-center text-medium-emphasis">
            <v-icon size="36" class="mb-2">mdi-store-search-outline</v-icon>
            <div class="text-body-2">No hay tenants que coincidan con los filtros.</div>
          </div>
        </template>
      </DataTable>
    </v-card>

    <RegisterPaymentDialog
      v-if="selectedTenant"
      v-model="paymentOpen"
      :tenant-id="selectedTenant.id"
      :tenant-name="selectedTenant.name"
      :plans="store.plans"
      :current-end="selectedTenant.subscription_ends_at ?? selectedTenant.trial_ends_at"
      @saved="fetchTenants"
    />

    <ExtendTrialDialog
      v-if="selectedTenant"
      v-model="trialOpen"
      :tenant-id="selectedTenant.id"
      :tenant-name="selectedTenant.name"
      @saved="fetchTenants"
    />

    <DeleteTenantDialog
      v-if="selectedTenant"
      v-model="deleteOpen"
      :tenant-id="selectedTenant.id"
      :tenant-name="selectedTenant.name"
      :slug="selectedTenant.slug"
      :users-count="selectedTenant.users_count"
      @deleted="onTenantDeleted"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import PageHeader from '@/shared/components/PageHeader.vue';
import DataTable from '@/shared/components/DataTable.vue';
import StatusBadge from '@/shared/components/StatusBadge.vue';
import RegisterPaymentDialog from '../components/RegisterPaymentDialog.vue';
import ExtendTrialDialog from '../components/ExtendTrialDialog.vue';
import DeleteTenantDialog from '../components/DeleteTenantDialog.vue';
import { usePlatformStore } from '../stores/platform.store';
import { useNotification } from '@/shared/composables/useNotification';
import { useConfirm } from '@/shared/composables/useConfirm';
import { formatUsd } from '@/shared/utils/format';
import type { PlatformTenantRow, TenantStatus } from '../types/platform.types';

const store = usePlatformStore();
const notify = useNotification();
const { confirm } = useConfirm();

const page = ref(1);
const itemsPerPage = 20;

const filters = reactive({
  search: '',
  status: 'all',
  plan: 'all',
});

const headers = [
  { title: 'Negocio', key: 'name', sortable: false },
  { title: 'Owner', key: 'owner_email', sortable: false },
  { title: 'Plan', key: 'plan_id', sortable: false },
  { title: 'Estado', key: 'status', sortable: false },
  { title: 'Días', key: 'days_left', sortable: false },
  { title: 'MRR', key: 'mrr', sortable: false },
  { title: 'Usuarios', key: 'users_count', sortable: false },
  { title: '', key: 'actions', sortable: false, align: 'end' as const },
];

const statusOptions = [
  { title: 'Todos', value: 'all' },
  { title: 'Prueba', value: 'trial' },
  { title: 'Activos', value: 'active' },
  { title: 'Vencidos', value: 'expired' },
  { title: 'Suspendidos', value: 'suspended' },
  { title: 'Cancelados', value: 'cancelled' },
];

const planOptions = computed(() => [
  { title: 'Todos', value: 'all' },
  ...store.plans.map((plan) => ({ title: plan.name, value: plan.code })),
]);

const selectedTenant = ref<PlatformTenantRow | null>(null);
const paymentOpen = ref(false);
const trialOpen = ref(false);
const deleteOpen = ref(false);

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function planName(code: string | null): string {
  if (!code) return '—';
  return store.planByCode(code)?.name ?? code;
}

function daysLabel(days: number | null): string {
  if (days === null) return '—';
  const rounded = Math.ceil(Number(days));
  if (rounded < 0) return `Venció hace ${Math.abs(rounded)} d`;
  if (rounded === 0) return 'Vence hoy';
  return `${rounded} d`;
}

function daysClass(days: number | null): string {
  if (days === null) return 'text-medium-emphasis';
  const rounded = Math.ceil(Number(days));
  if (rounded < 0) return 'text-error font-weight-medium';
  if (rounded <= 7) return 'text-warning font-weight-medium';
  return '';
}

async function fetchTenants() {
  try {
    await store.fetchTenants({
      search: (filters.search ?? '').trim() || null,
      status: filters.status === 'all' ? null : (filters.status as TenantStatus),
      plan: filters.plan === 'all' ? null : filters.plan,
      limit: itemsPerPage,
      offset: (page.value - 1) * itemsPerPage,
    });
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudieron cargar los tenants');
  }
}

function openPayment(tenant: PlatformTenantRow) {
  selectedTenant.value = tenant;
  paymentOpen.value = true;
}

function openTrial(tenant: PlatformTenantRow) {
  selectedTenant.value = tenant;
  trialOpen.value = true;
}

function openDelete(tenant: PlatformTenantRow) {
  selectedTenant.value = tenant;
  deleteOpen.value = true;
}

function onTenantDeleted() {
  // Si era el último de la página, vuelve a la primera para no quedar en vacío.
  if (page.value !== 1) {
    page.value = 1;
  } else {
    void fetchTenants();
  }
}

async function suspend(tenant: PlatformTenantRow) {
  const ok = await confirm(
    `¿Suspender la cuenta de "${tenant.name}"? Sus usuarios no podrán operar.`,
    'Suspender tenant',
    { danger: true, confirmText: 'Suspender' },
  );
  if (!ok) return;
  try {
    await store.setStatus(tenant.id, 'suspended');
    notify.success('Tenant suspendido');
    await fetchTenants();
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo suspender');
  }
}

async function reactivate(tenant: PlatformTenantRow) {
  const ok = await confirm(
    `¿Reactivar la cuenta de "${tenant.name}"?`,
    'Reactivar tenant',
    { confirmText: 'Reactivar' },
  );
  if (!ok) return;
  try {
    await store.setStatus(tenant.id, 'active');
    notify.success('Tenant reactivado');
    await fetchTenants();
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo reactivar');
  }
}

let searchTimer: ReturnType<typeof setTimeout> | undefined;

watch(
  () => filters.search,
  () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (page.value !== 1) {
        page.value = 1;
      } else {
        void fetchTenants();
      }
    }, 350);
  },
);

watch(
  () => [filters.status, filters.plan],
  () => {
    if (page.value !== 1) {
      page.value = 1;
    } else {
      void fetchTenants();
    }
  },
);

watch(page, () => {
  void fetchTenants();
});

onMounted(async () => {
  await store.fetchPlans().catch(() => undefined);
  await fetchTenants();
});
</script>

<style scoped>
.tenant-avatar {
  flex: none;
  border: 1px solid rgb(var(--v-theme-on-surface) / 0.08);
}

.tenant-name-link {
  color: rgb(var(--v-theme-on-surface));
  font-weight: 600;
  text-decoration: none;
}

.tenant-name-link:hover {
  color: rgb(var(--v-theme-primary));
  text-decoration: underline;
  text-underline-offset: 3px;
}

.tenant-slug {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface) / 0.52);
}
</style>
