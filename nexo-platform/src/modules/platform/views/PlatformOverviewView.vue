<template>
  <div>
    <PageHeader
      title="Resumen de la plataforma"
      subtitle="Estado general de tus tenants, ingresos y uso"
    >
      <template #actions>
        <v-btn
          variant="tonal"
          prepend-icon="mdi-refresh"
          :loading="store.overviewLoading"
          @click="load"
        >
          Actualizar
        </v-btn>
      </template>
    </PageHeader>

    <v-skeleton-loader
      v-if="store.overviewLoading && !overview"
      type="card, card"
    />

    <template v-else-if="overview">
      <v-row>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Tenants totales"
            :value="overview.tenants_total"
            icon="mdi-store-outline"
            :hint="`${overview.tenants_active} activos · ${overview.tenants_trial} en prueba`"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Activos"
            :value="overview.tenants_active"
            icon="mdi-check-decagram-outline"
            color="success"
            :hint="`Nuevos este mes: ${overview.new_tenants_month}`"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="En prueba"
            :value="overview.tenants_trial"
            icon="mdi-star-outline"
            color="info"
            :hint="`${overview.trials_expiring} vencen en 7 días`"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Vencidos"
            :value="overview.tenants_expired"
            icon="mdi-alert-circle-outline"
            color="error"
            :hint="`${overview.tenants_suspended} suspendidos`"
          />
        </v-col>

        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="MRR estimado"
            :value="formatUsd(overview.mrr)"
            icon="mdi-cash-multiple"
            color="success"
            hint="Según planes activos"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Cobrado este mes"
            :value="formatUsd(overview.collected_month)"
            icon="mdi-cash-check"
            color="success"
            :hint="`Total histórico: ${formatUsd(overview.collected_total)}`"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Usuarios"
            :value="overview.total_users"
            icon="mdi-account-group-outline"
            :hint="`${overview.total_customers} clientes registrados`"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Citas este mes"
            :value="overview.bookings_month"
            icon="mdi-calendar-check-outline"
            color="info"
            :hint="`${overview.events_total} eventos creados`"
          />
        </v-col>
      </v-row>

      <v-row class="mt-2">
        <v-col cols="12" lg="7">
          <v-card class="platform-card pa-5 h-100">
            <div class="text-subtitle-1 font-weight-bold mb-1">Crecimiento de tenants</div>
            <div class="text-caption text-medium-emphasis mb-4">Últimos 12 meses</div>
            <MiniBarChart :data="growthData" :height="180" />
          </v-card>
        </v-col>
        <v-col cols="12" lg="5">
          <v-card class="platform-card pa-5 h-100">
            <div class="text-subtitle-1 font-weight-bold mb-1">Ingresos por mes</div>
            <div class="text-caption text-medium-emphasis mb-4">Pagos manuales registrados</div>
            <MiniBarChart
              :data="revenueData"
              :height="180"
              color="rgb(var(--v-theme-success))"
              :value-formatter="formatUsd"
            />
          </v-card>
        </v-col>
      </v-row>

      <v-row class="mt-2">
        <v-col cols="12" lg="6">
          <v-card class="platform-card h-100 overflow-hidden">
            <div class="pa-5">
              <div class="text-subtitle-1 font-weight-bold">Pruebas por vencer</div>
              <div class="text-caption text-medium-emphasis">
                Próximos 7 días
              </div>
            </div>
            <v-divider />
            <v-list v-if="overview.expiring_trials.length" density="compact">
              <v-list-item
                v-for="tenant in overview.expiring_trials"
                :key="tenant.id"
                :title="tenant.name"
                :subtitle="`Vence ${dateOrDash(tenant.trial_ends_at)}`"
                :to="`/platform/tenants/${tenant.id}`"
              >
                <template #append>
                  <v-icon size="18" color="warning">mdi-clock-alert-outline</v-icon>
                </template>
              </v-list-item>
            </v-list>
            <div v-else class="ma-4 text-body-2 text-medium-emphasis">
              No hay pruebas por vencer.
            </div>
          </v-card>
        </v-col>

        <v-col cols="12" lg="6">
          <v-card class="platform-card h-100 overflow-hidden">
            <div class="pa-5">
              <div class="text-subtitle-1 font-weight-bold">Cuentas vencidas</div>
              <div class="text-caption text-medium-emphasis">
                Requieren registrar pago o reactivar
              </div>
            </div>
            <v-divider />
            <v-list v-if="overview.expired_tenants.length" density="compact">
              <v-list-item
                v-for="tenant in overview.expired_tenants"
                :key="tenant.id"
                :title="tenant.name"
                :subtitle="`Venció ${dateOrDash(tenant.subscription_ends_at ?? tenant.trial_ends_at)}`"
                :to="`/platform/tenants/${tenant.id}`"
              >
                <template #append>
                  <v-icon size="18" color="error">mdi-alert-circle-outline</v-icon>
                </template>
              </v-list-item>
            </v-list>
            <div v-else class="ma-4 text-body-2 text-medium-emphasis">
              No hay cuentas vencidas.
            </div>
          </v-card>
        </v-col>
      </v-row>
    </template>

    <v-alert v-else type="error" variant="tonal">
      No se pudo cargar el resumen de la plataforma.
    </v-alert>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import PageHeader from '@/shared/components/PageHeader.vue';
import PlatformKpiCard from '../components/PlatformKpiCard.vue';
import MiniBarChart from '../components/MiniBarChart.vue';
import { usePlatformStore } from '../stores/platform.store';
import { useNotification } from '@/shared/composables/useNotification';
import { formatDate, formatUsd } from '@/shared/utils/format';

const store = usePlatformStore();
const notify = useNotification();

const overview = computed(() => store.overview);

const growthData = computed(() =>
  (overview.value?.growth ?? []).map((item) => ({
    label: item.month,
    value: Number(item.count),
  })),
);

const revenueData = computed(() =>
  (overview.value?.revenue ?? []).map((item) => ({
    label: item.month,
    value: Number(item.amount),
  })),
);

function dateOrDash(value: string | null | undefined): string {
  return value ? formatDate(value) : '—';
}

async function load() {
  try {
    await store.fetchOverview();
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo cargar el resumen');
  }
}

onMounted(load);
</script>
