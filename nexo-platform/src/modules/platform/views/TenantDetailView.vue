<template>
  <div>
    <v-btn
      variant="text"
      prepend-icon="mdi-arrow-left"
      class="mb-2"
      to="/platform/tenants"
    >
      Volver a tenants
    </v-btn>

    <v-skeleton-loader
      v-if="store.detailLoading && !tenant"
      type="card, card"
    />

    <v-alert
      v-else-if="!tenant"
      type="error"
      variant="tonal"
    >
      No se pudo cargar el tenant.
    </v-alert>

    <template v-else>
      <v-card class="platform-card pa-5 mb-5">
        <div class="d-flex align-center ga-4 flex-wrap">
          <v-avatar
            size="64"
            color="primary"
            variant="tonal"
            rounded="xl"
            class="tenant-hero-avatar"
          >
            <v-img v-if="tenant.logo_url" :src="tenant.logo_url" alt="" />
            <span v-else class="text-h6 font-weight-bold">{{ initials(tenant.name) }}</span>
          </v-avatar>
          <div class="min-width-0">
            <div class="d-flex align-center ga-2 flex-wrap">
              <h1 class="text-h5 font-weight-bold">{{ tenant.name }}</h1>
              <StatusBadge :status="tenant.status" />
              <v-chip v-if="tenant.plan_name" size="small" variant="tonal">
                {{ tenant.plan_name }}
              </v-chip>
            </div>
            <div class="text-body-2 text-medium-emphasis">
              <a
                :href="`/${tenant.slug}`"
                target="_blank"
                rel="noopener"
                class="text-primary text-decoration-none tenant-slug-link"
              >/{{ tenant.slug }}</a>
              · {{ tenant.email }}
            </div>
          </div>
          <v-spacer />
          <div class="d-flex ga-2 flex-wrap">
            <v-btn prepend-icon="mdi-cash-plus" color="primary" @click="paymentOpen = true">
              Registrar pago
            </v-btn>
            <v-btn
              v-if="tenant.status === 'trial' || tenant.status === 'expired'"
              prepend-icon="mdi-calendar-plus"
              variant="tonal"
              @click="trialOpen = true"
            >
              Extender prueba
            </v-btn>
            <v-btn
              v-if="tenant.status === 'suspended'"
              prepend-icon="mdi-play-circle-outline"
              variant="tonal"
              @click="reactivate"
            >
              Reactivar
            </v-btn>
            <v-btn
              v-else-if="tenant.status !== 'cancelled'"
              prepend-icon="mdi-block-helper"
              variant="tonal"
              color="error"
              @click="suspend"
            >
              Suspender
            </v-btn>
          </div>
        </div>
      </v-card>

      <v-tabs v-model="tab" class="platform-tabs mb-5">
        <v-tab value="resumen">Resumen</v-tab>
        <v-tab value="negocio">Negocio</v-tab>
        <v-tab value="suscripcion">Suscripción</v-tab>
        <v-tab value="usuarios">Usuarios</v-tab>
        <v-tab value="modulos">Módulos</v-tab>
        <v-tab value="uso">Uso</v-tab>
        <v-tab value="actividad">Actividad</v-tab>
      </v-tabs>

      <!-- RESUMEN -->
      <v-row v-if="tab === 'resumen' && metrics">
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Estado"
            :value="statusLabel(tenant.status)"
            icon="mdi-shield-outline"
            :hint="daysLabel(tenant.days_left)"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Plan"
            :value="tenant.plan_name ?? '—'"
            icon="mdi-license"
            :hint="tenant.plan_duration_months ? `${tenant.plan_duration_months} meses` : 'Sin plan pago'"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="MRR"
            :value="formatUsd(Number(tenant.mrr))"
            icon="mdi-cash-multiple"
            color="success"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Usuarios"
            :value="metrics.users_count"
            icon="mdi-account-group-outline"
            :hint="`${metrics.employees_count} empleados`"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Citas este mes"
            :value="metrics.bookings_month"
            icon="mdi-calendar-check-outline"
            color="info"
            :hint="`${metrics.bookings_total} en total`"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Clientes"
            :value="metrics.customers_count"
            icon="mdi-account-multiple-outline"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Servicios"
            :value="metrics.services_count"
            icon="mdi-tag-multiple-outline"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="3">
          <PlatformKpiCard
            label="Eventos"
            :value="metrics.events_total"
            icon="mdi-calendar-star-outline"
          />
        </v-col>
        <v-col cols="12">
          <v-card class="platform-card danger-zone pa-5">
            <div class="d-flex align-center ga-4 flex-wrap">
              <span class="danger-zone__icon">
                <v-icon size="24" color="error">mdi-alert-octagon-outline</v-icon>
              </span>
              <div class="danger-zone__text">
                <div class="text-subtitle-1 font-weight-bold">Zona de peligro</div>
                <div class="text-body-2 text-medium-emphasis">
                  Elimina definitivamente esta cuenta: usuarios, imágenes almacenadas, citas,
                  clientes, pagos y todo el historial del negocio. No se puede deshacer.
                </div>
              </div>
              <v-btn
                color="error"
                variant="flat"
                prepend-icon="mdi-delete-outline"
                @click="deleteOpen = true"
              >
                Eliminar tenant
              </v-btn>
            </div>
          </v-card>
        </v-col>
      </v-row>

      <!-- NEGOCIO -->
      <v-card v-else-if="tab === 'negocio'" class="platform-card pa-5">
        <div class="text-subtitle-1 font-weight-bold mb-3">Datos del negocio</div>
        <v-row dense>
          <v-col cols="12" md="6">
            <v-text-field v-model="business.name" label="Nombre" />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="business.email" label="Email" type="email" />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="business.phone" label="Teléfono" />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="business.address" label="Dirección" />
          </v-col>
          <v-col cols="12">
            <v-textarea
              v-model="business.description"
              label="Descripción"
              rows="2"
              auto-grow
            />
          </v-col>
        </v-row>
        <v-row dense class="mt-2">
          <v-col cols="12" md="4">
            <v-text-field :model-value="tenant.slug" label="Slug" readonly />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field :model-value="tenant.timezone ?? '—'" label="Zona horaria" readonly />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field :model-value="formatDate(tenant.created_at)" label="Alta" readonly />
          </v-col>
        </v-row>
        <div class="d-flex justify-end mt-2">
          <v-btn color="primary" :loading="store.saving" @click="saveBusiness">
            Guardar cambios
          </v-btn>
        </div>
      </v-card>

      <!-- SUSCRIPCIÓN -->
      <div v-else-if="tab === 'suscripcion'">
        <v-row>
          <v-col cols="12" md="4">
            <v-card class="platform-card pa-5 h-100">
              <div class="text-subtitle-2 text-medium-emphasis">Plan actual</div>
              <div class="text-h6 font-weight-bold mt-1">{{ tenant.plan_name ?? 'Sin plan pago' }}</div>
              <v-divider class="my-3" />
              <div class="sub-rows">
                <div class="sub-row">
                  <span>MRR estimado</span>
                  <strong>{{ formatUsd(Number(tenant.mrr)) }}</strong>
                </div>
                <div class="sub-row">
                  <span>Prueba hasta</span>
                  <span class="sub-row__value">{{ formatDateOrDash(tenant.trial_ends_at) }}</span>
                </div>
                <div class="sub-row">
                  <span>Pagado hasta</span>
                  <span class="sub-row__value">{{ formatDateOrDash(tenant.subscription_ends_at) }}</span>
                </div>
              </div>
              <div class="text-body-2 font-weight-bold mt-3" :class="daysClass(tenant.days_left)">
                {{ daysLabel(tenant.days_left) }}
              </div>
            </v-card>
          </v-col>
          <v-col cols="12" md="8">
            <v-card class="platform-card pa-5 h-100 d-flex flex-column">
              <div class="d-flex align-center justify-space-between mb-2">
                <div class="text-subtitle-1 font-weight-bold">Historial de pagos</div>
                <v-btn
                  size="small"
                  color="primary"
                  prepend-icon="mdi-cash-plus"
                  @click="paymentOpen = true"
                >
                  Registrar pago
                </v-btn>
              </div>
              <v-table v-if="payments.length" density="compact">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Plan</th>
                    <th>Monto</th>
                    <th>Método</th>
                    <th>Cubre hasta</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="payment in payments" :key="payment.id">
                    <td>{{ formatDate(payment.paid_at) }}</td>
                    <td>{{ payment.plan_name ?? '—' }}</td>
                    <td class="font-weight-medium">
                      {{ formatUsd(Number(payment.amount)) }} {{ payment.currency }}
                    </td>
                    <td class="text-capitalize">{{ payment.method }}</td>
                    <td>{{ formatDateOrDash(payment.period_end) }}</td>
                  </tr>
                </tbody>
              </v-table>
              <div v-else class="text-body-2 text-medium-emphasis py-6 text-center">
                Todavía no hay pagos registrados.
              </div>
            </v-card>
          </v-col>
        </v-row>
      </div>

      <!-- USUARIOS -->
      <v-card v-else-if="tab === 'usuarios'" class="platform-card pa-5">
        <div class="text-subtitle-1 font-weight-bold mb-3">Usuarios del negocio</div>
        <v-table density="compact">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Email</th>
              <th>Rol</th>
              <th>Último acceso</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.id">
              <td>{{ user.first_name }} {{ user.last_name }}</td>
              <td>{{ user.email }}</td>
              <td>
                <v-chip size="x-small" variant="tonal">{{ roleLabel(user.role) }}</v-chip>
              </td>
              <td class="text-medium-emphasis">
                {{ user.last_login_at ? formatRelative(user.last_login_at) : 'Nunca' }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>

      <!-- MÓDULOS -->
      <v-card v-else-if="tab === 'modulos'" class="platform-card pa-5">
        <div class="text-subtitle-1 font-weight-bold">Módulos activos</div>
        <div class="text-caption text-medium-emphasis mb-4">
          El plan define el tiempo, no los módulos. Estos toggles controlan qué ve el negocio.
        </div>
        <div class="module-row">
          <span class="module-row__icon">
            <v-icon size="20">mdi-calendar-clock-outline</v-icon>
          </span>
          <div class="module-row__text">
            <div class="text-body-1 font-weight-bold">Citas</div>
            <div class="text-body-2 text-medium-emphasis">Agenda, reservas y portal público</div>
          </div>
          <v-switch v-model="modules.appointments" color="primary" hide-details />
        </div>
        <div class="module-row">
          <span class="module-row__icon">
            <v-icon size="20">mdi-account-multiple-outline</v-icon>
          </span>
          <div class="module-row__text">
            <div class="text-body-1 font-weight-bold">CRM</div>
            <div class="text-body-2 text-medium-emphasis">Clientes, notas y fidelización</div>
          </div>
          <v-switch v-model="modules.crm" color="primary" hide-details />
        </div>
        <div class="module-row">
          <span class="module-row__icon">
            <v-icon size="20">mdi-calendar-star-outline</v-icon>
          </span>
          <div class="module-row__text">
            <div class="text-body-1 font-weight-bold">Eventos</div>
            <div class="text-body-2 text-medium-emphasis">Eventos y registro de asistentes</div>
          </div>
          <v-switch v-model="modules.events" color="primary" hide-details />
        </div>
        <div class="d-flex justify-end mt-5">
          <v-btn
            color="primary"
            variant="flat"
            :loading="store.saving"
            @click="saveModules"
          >
            Guardar módulos
          </v-btn>
        </div>
      </v-card>

      <!-- USO -->
      <v-row v-else-if="tab === 'uso' && metrics">
        <v-col cols="12" sm="6" lg="4">
          <PlatformKpiCard label="Citas totales" :value="metrics.bookings_total" icon="mdi-calendar-check-outline" />
        </v-col>
        <v-col cols="12" sm="6" lg="4">
          <PlatformKpiCard
            label="Citas este mes"
            :value="metrics.bookings_month"
            icon="mdi-calendar-clock-outline"
            color="info"
          />
        </v-col>
        <v-col cols="12" sm="6" lg="4">
          <PlatformKpiCard label="Clientes" :value="metrics.customers_count" icon="mdi-account-multiple-outline" />
        </v-col>
        <v-col cols="12" sm="6" lg="4">
          <PlatformKpiCard label="Empleados" :value="metrics.employees_count" icon="mdi-account-hard-hat-outline" />
        </v-col>
        <v-col cols="12" sm="6" lg="4">
          <PlatformKpiCard label="Servicios" :value="metrics.services_count" icon="mdi-tag-multiple-outline" />
        </v-col>
        <v-col cols="12" sm="6" lg="4">
          <PlatformKpiCard label="Eventos" :value="metrics.events_total" icon="mdi-calendar-star-outline" />
        </v-col>
      </v-row>

      <!-- ACTIVIDAD -->
      <v-card v-else-if="tab === 'actividad'" class="platform-card pa-5">
        <div class="text-subtitle-1 font-weight-bold mb-3">Actividad reciente</div>
        <v-table v-if="logs.length" density="compact">
          <thead>
            <tr>
              <th>Acción</th>
              <th>Entidad</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in logs" :key="log.id">
              <td class="font-weight-medium">{{ log.action }}</td>
              <td>{{ log.entity_type }}</td>
              <td class="text-medium-emphasis">{{ formatRelative(log.created_at) }}</td>
            </tr>
          </tbody>
        </v-table>
        <div v-else class="text-body-2 text-medium-emphasis py-6 text-center">
          Sin actividad registrada.
        </div>
      </v-card>
    </template>

    <RegisterPaymentDialog
      v-if="tenant"
      v-model="paymentOpen"
      :tenant-id="tenant.id"
      :tenant-name="tenant.name"
      :plans="store.plans"
      :current-end="tenant.subscription_ends_at ?? tenant.trial_ends_at"
    />

    <ExtendTrialDialog
      v-if="tenant"
      v-model="trialOpen"
      :tenant-id="tenant.id"
      :tenant-name="tenant.name"
    />

    <DeleteTenantDialog
      v-if="tenant"
      v-model="deleteOpen"
      :tenant-id="tenant.id"
      :tenant-name="tenant.name"
      :slug="tenant.slug"
      :users-count="metrics?.users_count"
      :bookings-count="metrics?.bookings_total"
      :customers-count="metrics?.customers_count"
      @deleted="router.push('/platform/tenants')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import StatusBadge from '@/shared/components/StatusBadge.vue';
import PlatformKpiCard from '../components/PlatformKpiCard.vue';
import RegisterPaymentDialog from '../components/RegisterPaymentDialog.vue';
import ExtendTrialDialog from '../components/ExtendTrialDialog.vue';
import DeleteTenantDialog from '../components/DeleteTenantDialog.vue';
import { usePlatformStore } from '../stores/platform.store';
import { useNotification } from '@/shared/composables/useNotification';
import { useConfirm } from '@/shared/composables/useConfirm';
import { formatDate, formatRelative, formatUsd } from '@/shared/utils/format';
import type { TenantStatus } from '../types/platform.types';

const route = useRoute();
const router = useRouter();
const store = usePlatformStore();
const notify = useNotification();
const { confirm } = useConfirm();

const tenantId = computed(() => String(route.params.id));
const tenant = computed(() => store.detail?.tenant ?? null);
const metrics = computed(() => store.detail?.metrics ?? null);
const users = computed(() => store.detail?.users ?? []);
const payments = computed(() => store.detail?.payments ?? []);
const logs = computed(() => store.logs);

const tab = ref('resumen');
const paymentOpen = ref(false);
const trialOpen = ref(false);
const deleteOpen = ref(false);

const business = reactive({
  name: '',
  email: '',
  phone: '',
  address: '',
  description: '',
});

const modules = reactive({
  appointments: false,
  crm: false,
  events: false,
});

watch(
  tenant,
  (value) => {
    if (!value) return;
    business.name = value.name;
    business.email = value.email;
    business.phone = value.phone ?? '';
    business.address = value.address ?? '';
    business.description = value.description ?? '';
    modules.appointments = !!value.modules?.appointments;
    modules.crm = !!value.modules?.crm;
    modules.events = !!value.modules?.events;
  },
  { immediate: true },
);

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function formatDateOrDash(value: string | null | undefined): string {
  return value ? formatDate(value) : '—';
}

function daysLabel(days: number | null): string {
  if (days === null) return 'Sin fecha de vencimiento';
  const rounded = Math.ceil(Number(days));
  if (rounded < 0) return `Venció hace ${Math.abs(rounded)} días`;
  if (rounded === 0) return 'Vence hoy';
  return `${rounded} días restantes`;
}

function daysClass(days: number | null): string {
  if (days === null) return 'text-medium-emphasis';
  const rounded = Math.ceil(Number(days));
  if (rounded < 0) return 'text-error font-weight-medium';
  if (rounded <= 7) return 'text-warning font-weight-medium';
  return 'text-success font-weight-medium';
}

function statusLabel(status: TenantStatus): string {
  return (
    {
      trial: 'En prueba',
      active: 'Activo',
      expired: 'Vencido',
      suspended: 'Suspendido',
      cancelled: 'Cancelado',
    } as Record<TenantStatus, string>
  )[status];
}

function roleLabel(role: string): string {
  return (
    {
      owner: 'Propietario',
      admin: 'Administrador',
      employee: 'Empleado',
      super_admin: 'Super admin',
    } as Record<string, string>
  )[role] ?? role;
}

async function saveBusiness() {
  if (!tenant.value) return;
  try {
    await store.updateTenant({
      tenantId: tenant.value.id,
      name: business.name,
      email: business.email,
      phone: business.phone || null,
      address: business.address || null,
      description: business.description || null,
    });
    notify.success('Datos del negocio actualizados');
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo guardar');
  }
}

async function saveModules() {
  if (!tenant.value) return;
  try {
    await store.setModules(tenant.value.id, {
      ...(tenant.value.modules ?? {}),
      appointments: modules.appointments,
      crm: modules.crm,
      events: modules.events,
    });
    notify.success('Módulos actualizados');
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudieron guardar los módulos');
  }
}

async function suspend() {
  if (!tenant.value) return;
  const ok = await confirm(
    `¿Suspender la cuenta de "${tenant.value.name}"? Sus usuarios no podrán operar.`,
    'Suspender tenant',
    { danger: true, confirmText: 'Suspender' },
  );
  if (!ok) return;
  try {
    await store.setStatus(tenant.value.id, 'suspended');
    notify.success('Tenant suspendido');
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo suspender');
  }
}

async function reactivate() {
  if (!tenant.value) return;
  const ok = await confirm(
    `¿Reactivar la cuenta de "${tenant.value.name}"?`,
    'Reactivar tenant',
    { confirmText: 'Reactivar' },
  );
  if (!ok) return;
  try {
    await store.setStatus(tenant.value.id, 'active');
    notify.success('Tenant reactivado');
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo reactivar');
  }
}

onMounted(async () => {
  await store.fetchPlans().catch(() => undefined);
  try {
    await store.fetchTenantDetail(tenantId.value);
  } catch (error) {
    notify.error(error instanceof Error ? error.message : 'No se pudo cargar el tenant');
  }
});
</script>

<style scoped>
.tenant-hero-avatar {
  flex: none;
  border: 1px solid rgb(var(--v-theme-on-surface) / 0.08);
  box-shadow: 0 8px 20px -10px rgb(var(--v-theme-primary) / 0.5);
}

.tenant-slug-link {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
}

.tenant-slug-link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.sub-rows {
  display: grid;
}

.sub-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 9px 0;
  border-bottom: 1px dashed rgb(var(--v-theme-on-surface) / 0.09);
  font-size: 14px;
}

.sub-row > span:first-child {
  color: rgb(var(--v-theme-on-surface) / 0.6);
}

.sub-row__value {
  font-weight: 600;
  text-align: right;
}

.module-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border: 1px solid rgb(var(--v-theme-on-surface) / 0.09);
  border-radius: 16px;
  background: rgb(var(--v-theme-on-surface) / 0.025);
}

.module-row + .module-row {
  margin-top: 10px;
}

.module-row__icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: rgb(var(--v-theme-primary) / 0.12);
  color: rgb(var(--v-theme-primary));
}

.module-row__text {
  flex: 1 1 auto;
  min-width: 0;
}

.module-row .v-switch {
  flex: none;
  margin: 0;
}

.danger-zone {
  border: 1px solid rgb(var(--v-theme-error) / 0.35);
  background:
    linear-gradient(0deg, rgb(var(--v-theme-error) / 0.05), rgb(var(--v-theme-error) / 0.05)),
    rgb(var(--v-theme-surface));
}

.danger-zone__icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: rgb(var(--v-theme-error) / 0.12);
}

.danger-zone__text {
  flex: 1 1 260px;
}
</style>
