<template>
  <div class="employees">
    <header class="emp-head">
      <div class="emp-head__copy">
        <p class="emp-head__eyebrow">Equipo</p>
        <h1 class="emp-head__title">Empleados</h1>
        <p class="emp-head__meta">
          {{ employeeStore.employees.length }} {{ employeeStore.employees.length === 1 ? 'empleado' : 'empleados' }}
          · {{ activeCount }} {{ activeCount === 1 ? 'activo' : 'activos' }}
          · {{ inactiveCount }} {{ inactiveCount === 1 ? 'inactivo' : 'inactivos' }}
          <template v-if="noServicesCount"> · {{ noServicesCount }} sin servicios</template>
        </p>
      </div>
      <v-btn
        color="primary"
        variant="flat"
        class="emp-create"
        @click="openCreateDialog"
      >
        <template #prepend>
          <UserPlus :size="16" :stroke-width="2.2" aria-hidden="true" />
        </template>
        Nuevo empleado
      </v-btn>
    </header>

    <v-alert
      v-if="alertMessage"
      :type="alertType"
      variant="tonal"
      class="emp-alert"
      closable
      @click:close="alertMessage = null"
    >
      {{ alertMessage }}
    </v-alert>

    <div class="emp-toolbar">
      <v-text-field
        v-model="search"
        placeholder="Buscar por nombre, email, categoría o servicio"
        density="compact"
        variant="outlined"
        hide-details
        clearable
        class="emp-search"
        aria-label="Buscar empleados"
      >
        <template #prepend-inner>
          <Search :size="16" :stroke-width="2" aria-hidden="true" />
        </template>
      </v-text-field>

      <div class="emp-filters" role="group" aria-label="Filtrar empleados">
        <button
          v-for="option in employeeFilterOptions"
          :key="option.value"
          type="button"
          class="emp-filter"
          :class="{ 'emp-filter--active': employeeFilter === option.value }"
          :aria-pressed="employeeFilter === option.value"
          @click="employeeFilter = option.value"
        >
          {{ option.label }}
          <span class="emp-filter-count">{{ option.count }}</span>
        </button>
      </div>
    </div>

    <div v-if="loading || employeeStore.loading" class="emp-loading" aria-busy="true">
      <v-skeleton-loader v-for="i in 4" :key="i" type="list-item-avatar-two-line, actions" />
    </div>

    <div v-else-if="!employeeStore.employees.length" class="emp-empty">
      <span class="emp-empty__icon" aria-hidden="true">
        <UsersRound :size="22" :stroke-width="1.8" />
      </span>
      <h2 class="emp-empty__title">Aún no hay empleados</h2>
      <p class="emp-empty__copy">Agrega tu primer empleado para que pueda atender servicios.</p>
      <v-btn
        color="primary"
        variant="flat"
        class="emp-create"
        @click="openCreateDialog"
      >
        <template #prepend>
          <UserPlus :size="16" :stroke-width="2.2" aria-hidden="true" />
        </template>
        Agregar empleado
      </v-btn>
    </div>

    <div v-else-if="!filteredEmployees.length" class="emp-empty">
      <span class="emp-empty__icon" aria-hidden="true">
        <SearchX :size="22" :stroke-width="1.8" />
      </span>
      <h2 class="emp-empty__title">Sin resultados</h2>
      <p class="emp-empty__copy">Ningún empleado coincide con la búsqueda o el filtro.</p>
      <button type="button" class="emp-empty__reset" @click="clearEmployeeFilters">
        Limpiar búsqueda y filtros
      </button>
    </div>

    <div v-else class="emp-list" aria-label="Equipo">
      <article
        v-for="member in filteredEmployees"
        :key="member.id"
        class="emp-row"
        :class="{ 'emp-row--inactive': !member.is_active }"
      >
        <div class="emp-row__identity">
          <span
            class="emp-avatar"
            :style="{
              '--emp-color': member.color || 'var(--v-theme-primary)',
            }"
            aria-hidden="true"
          >
            {{ (member.first_name || '')[0] }}{{ (member.last_name || '')[0] }}
          </span>
          <div class="emp-row__person">
            <div class="emp-row__name-row">
              <h2 class="emp-row__name" :title="`${member.first_name} ${member.last_name}`">
                {{ member.first_name }} {{ member.last_name }}
              </h2>
              <span class="emp-seal" :class="`emp-seal--${member.role || 'employee'}`">
                <component
                  :is="member.role === 'owner' ? ShieldCheck : UserRound"
                  :size="11"
                  :stroke-width="2.2"
                  aria-hidden="true"
                />
                {{ roleLabel(member.role) }}
              </span>
              <span class="emp-seal" :class="member.is_active ? 'emp-seal--active' : 'emp-seal--inactive'">
                <span class="emp-seal-dot" aria-hidden="true" />
                {{ member.is_active ? 'Activo' : 'Inactivo' }}
              </span>
            </div>
            <p class="emp-row__email" :title="member.email || undefined">
              {{ member.email || 'Sin email' }}
            </p>
          </div>
        </div>

        <div class="emp-row__detail">
          <div v-if="memberCategories(member).all.length" class="emp-chips" aria-label="Categorías que atiende">
            <span v-for="c in memberCategories(member).shown" :key="c.id" class="emp-chip">
              <Tag :size="12" :stroke-width="2" aria-hidden="true" />
              {{ c.name }}
            </span>
            <v-tooltip v-if="memberCategories(member).extra" location="top" max-width="260">
              <template #activator="{ props: tooltipProps }">
                <button v-bind="tooltipProps" type="button" class="emp-chip emp-chip--more">
                  +{{ memberCategories(member).extra }} más
                </button>
              </template>
              <div v-for="c in memberCategories(member).all" :key="c.id" class="mb-1">{{ c.name }}</div>
            </v-tooltip>
          </div>
          <p v-else class="emp-row__muted">Sin categorías asignadas</p>

          <div v-if="memberServices(member).list.length" class="emp-services" aria-label="Servicios que ofrece">
            <span v-for="svc in memberServices(member).shown" :key="svc.id" class="emp-service">
              <span
                class="emp-service-dot"
                :style="{ backgroundColor: svc.color || 'rgb(var(--v-theme-primary))' }"
                aria-hidden="true"
              />
              {{ svc.name }}
            </span>
            <v-tooltip v-if="memberServices(member).extra" location="top" max-width="260">
              <template #activator="{ props: tooltipProps }">
                <button v-bind="tooltipProps" type="button" class="emp-chip emp-chip--more">
                  +{{ memberServices(member).extra }} más
                </button>
              </template>
              <div v-for="svc in memberServices(member).list" :key="svc.id" class="mb-1">{{ svc.name }}</div>
            </v-tooltip>
          </div>
          <p v-else-if="memberCategories(member).all.length" class="emp-row__muted emp-row__muted--small">
            Sin servicios habilitados
          </p>

          <p
            v-if="member.supabase_user_id && member.role !== 'owner'"
            class="emp-credential"
            :class="member.initial_password_pending ? 'emp-credential--pending' : 'emp-credential--ok'"
          >
            <component
              :is="member.initial_password_pending ? TriangleAlert : CircleCheck"
              :size="13"
              :stroke-width="2"
              aria-hidden="true"
            />
            {{ member.initial_password_pending ? 'Contraseña pendiente de cambio' : 'Contraseña actualizada por el usuario' }}
          </p>
        </div>

        <div class="emp-row__actions">
          <div class="emp-row__status-control">
            <v-switch
              inset
              class="ws-switch emp-switch"
              :model-value="member.is_active"
              color="on-surface"
              density="compact"
              hide-details
              :disabled="member.role === 'owner'"
              :aria-label="member.is_active ? `Desactivar a ${member.first_name}` : `Activar a ${member.first_name}`"
              :title="member.role === 'owner' ? 'El propietario no se puede desactivar' : undefined"
              @update:model-value="toggleActive(member, $event === true)"
            />
            <span class="emp-row__status-label" :class="member.is_active ? 'is-active' : 'is-inactive'">
              {{ member.is_active ? 'Activo' : 'Inactivo' }}
            </span>
          </div>

          <div class="emp-row__buttons">
            <v-tooltip
              v-if="member.supabase_user_id && member.role !== 'owner'"
              text="Restablecer contraseña"
              location="top"
            >
              <template #activator="{ props: tooltipProps }">
                <button
                  v-bind="tooltipProps"
                  type="button"
                  class="emp-icon-btn"
                  aria-label="Restablecer contraseña"
                  @click="openResetDialog(member)"
                >
                  <KeyRound :size="17" :stroke-width="2" aria-hidden="true" />
                </button>
              </template>
            </v-tooltip>
            <v-tooltip :text="canEditProfile(member) ? 'Editar empleado' : 'Gestionar cuenta'" location="top">
              <template #activator="{ props: tooltipProps }">
                <button
                  v-bind="tooltipProps"
                  type="button"
                  class="emp-icon-btn"
                  :aria-label="canEditProfile(member) ? 'Editar empleado' : 'Gestionar cuenta'"
                  @click="openEditDialog(member)"
                >
                  <Pencil :size="17" :stroke-width="2" aria-hidden="true" />
                </button>
              </template>
            </v-tooltip>
            <v-tooltip text="Eliminar empleado" location="top">
              <template #activator="{ props: tooltipProps }">
                <button
                  v-bind="tooltipProps"
                  type="button"
                  class="emp-icon-btn emp-icon-btn--danger"
                  :disabled="member.role === 'owner'"
                  aria-label="Eliminar empleado"
                  :title="member.role === 'owner' ? 'El propietario no se puede eliminar' : undefined"
                  @click="onDelete(member)"
                >
                  <Trash2 :size="17" :stroke-width="2" aria-hidden="true" />
                </button>
              </template>
            </v-tooltip>
          </div>
        </div>
      </article>
    </div>

    <!-- Create Dialog -->
    <v-dialog
      v-model="createDialog"
      max-width="560"
      persistent
      :fullscreen="$vuetify.display.smAndDown"
    >
      <v-card>
        <v-card-title class="text-h6 d-flex align-center">
          Agregar Empleado
          <v-spacer />
          <v-btn
            icon="mdi-close"
            size="small"
            variant="text"
            @click="closeCreateDialog"
          />
        </v-card-title>
        <v-card-text>
          <v-alert
            v-if="formError"
            type="error"
            variant="tonal"
            class="mb-4"
            closable
            @click:close="formError = null"
          >
            {{ formError }}
          </v-alert>
          <v-form ref="formRef">
            <v-row>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="form.first_name"
                  label="Nombre *"
                  :rules="rules.required"
                  density="comfortable"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="form.last_name"
                  label="Apellidos *"
                  :rules="rules.required"
                  density="comfortable"
                />
              </v-col>
            </v-row>
            <v-text-field
              v-model="form.email"
              label="Correo electrónico *"
              type="email"
              :rules="[...rules.required, rules.email]"
              density="comfortable"
              class="mb-1"
            />
            <v-text-field
              v-model="form.password"
              label="Contraseña inicial *"
              :type="showPassword ? 'text' : 'password'"
              :rules="[...rules.required, rules.minLength(8)]"
              density="comfortable"
              class="mb-1"
              hint="Autogenerada: puedes usarla, editarla o borrarla y escribir una manual. Se te mostrará al final para compartirla."
              persistent-hint
              autocomplete="new-password"
            >
              <template #append-inner>
                <v-icon
                  icon="mdi-dice-5"
                  size="20"
                  class="mr-2"
                  title="Generar otra contraseña aleatoria"
                  @click="form.password = generatePassword()"
                />
                <v-icon
                  :icon="showPassword ? 'mdi-eye' : 'mdi-eye-off'"
                  size="20"
                  @click="showPassword = !showPassword"
                />
              </template>
            </v-text-field>
            <v-select
              v-model="form.role"
              :items="roleOptions"
              item-title="label"
              item-value="value"
              label="Rol"
              density="comfortable"
              class="mb-1"
            />
            <v-text-field
              v-model="form.phone"
              label="Teléfono (opcional)"
              density="comfortable"
              class="mb-1"
              maxlength="8"
              :rules="[phoneRule]"
              hint="Prefijo de Cuba (+53) fijo. Se usa para compartir credenciales por WhatsApp."
              persistent-hint
            >
              <template #prepend-inner>
                <span class="phone-prefix">+53</span>
                <v-divider vertical class="mr-2" />
              </template>
            </v-text-field>
            <v-text-field
              v-model="form.color"
              label="Color en agenda"
              type="color"
              density="comfortable"
              class="mb-1"
            />
            <v-select
              v-model="form.category_ids"
              :items="categoryOptions"
              item-title="text"
              item-value="value"
              label="Categorías que atiende"
              multiple
              chips
              closable-chips
              density="comfortable"
              hint="Se autohabilitan los servicios de esas categorías; el empleado los ajusta en Mis Servicios"
              persistent-hint
            />
          </v-form>
        </v-card-text>
        <v-card-actions class="pa-4 pt-0">
          <v-spacer />
          <v-btn variant="text" @click="closeCreateDialog">Cancelar</v-btn>
          <v-btn
            color="primary"
            variant="flat"
            :loading="creating"
            @click="onCreate"
          >
            Crear Empleado
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Credentials Dialog (post-create / post-reset) -->
    <v-dialog
      v-model="credentialsDialog"
      max-width="480"
      persistent
    >
      <v-card>
        <v-card-title class="text-h6 d-flex align-center">
          <v-icon color="success" class="mr-2">mdi-check-circle</v-icon>
          Credenciales listas
        </v-card-title>
        <v-card-text>
          <v-alert
            type="warning"
            variant="tonal"
            class="mb-4"
            density="compact"
          >
            Esta contraseña <strong>no volverá a mostrarse</strong>. Compártela ahora con
            el empleado; cuando la cambie en "Mi Cuenta", quedará invalidada para el admin.
          </v-alert>
          <div class="credential-row">
            <div>
              <div class="text-caption text-medium-emphasis">Usuario</div>
              <div class="text-body-2 font-weight-medium">{{ credentials.email }}</div>
            </div>
            <v-btn
              icon="mdi-content-copy"
              size="small"
              variant="text"
              @click="copyToClipboard(credentials.email, 'Usuario')"
            />
          </div>
          <v-divider class="my-3" />
          <div class="credential-row">
            <div>
              <div class="text-caption text-medium-emphasis">Contraseña</div>
              <div class="text-body-1 font-weight-bold select-all">{{ credentials.password }}</div>
            </div>
            <v-btn
              icon="mdi-content-copy"
              size="small"
              variant="text"
              @click="copyToClipboard(credentials.password, 'Contraseña')"
            />
          </div>
          <v-btn
            v-if="whatsappHref"
            color="success"
            variant="tonal"
            block
            class="mt-4"
            :href="whatsappHref"
            target="_blank"
            rel="noopener"
          >
            <v-icon start>mdi-whatsapp</v-icon>
            Compartir por WhatsApp
          </v-btn>
        </v-card-text>
        <v-card-actions class="pa-4 pt-0">
          <v-spacer />
          <v-btn
            color="primary"
            variant="flat"
            data-done
            @click="credentialsDialog = false"
          >
            Entendido
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Reset Password Dialog -->
    <v-dialog
      v-model="resetDialog"
      max-width="480"
      persistent
      :fullscreen="$vuetify.display.smAndDown"
    >
      <v-card>
        <v-card-title class="text-h6 d-flex align-center">
          <v-icon color="warning" class="mr-2">mdi-lock-reset</v-icon>
          Restablecer contraseña
          <v-spacer />
          <v-btn
            icon="mdi-close"
            size="small"
            variant="text"
            @click="resetDialog = false"
          />
        </v-card-title>
        <v-card-text>
          <p class="text-body-2 mb-3">
            Se establecerá una <strong>nueva contraseña</strong> para
            <strong>{{ resetTarget?.first_name }} {{ resetTarget?.last_name }}</strong>;
            la actual quedará invalidada. Podrás verla una sola vez para compartirla.
          </p>
          <v-switch
            v-model="resetGenerate"
            inset
            color="on-surface"
            density="compact"
            hide-details
            label="Generar contraseña aleatoria automáticamente"
            class="ws-switch mb-3"
          />
          <v-text-field
            v-if="!resetGenerate"
            v-model="resetPassword"
            :type="showResetPassword ? 'text' : 'password'"
            label="Nueva contraseña"
            :rules="[...rules.required, rules.minLength(8)]"
            :append-inner-icon="showResetPassword ? 'mdi-eye' : 'mdi-eye-off'"
            density="comfortable"
            hint="Mínimo 8 caracteres"
            persistent-hint
            autocomplete="new-password"
            @click:append-inner="showResetPassword = !showResetPassword"
          />
        </v-card-text>
        <v-card-actions class="pa-4 pt-0">
          <v-spacer />
          <v-btn variant="text" @click="resetDialog = false">Cancelar</v-btn>
          <v-btn
            color="warning"
            variant="flat"
            :loading="resetting"
            @click="onResetPassword"
          >
            Restablecer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Edit Dialog -->
    <EmployeeForm
      :visible="showEditDialog"
      :employee="editingEmployee"
      :category-options="categoryOptions"
      :profile-editable="!!editingEmployee && editingEmployee.id === ownEmployeeId"
      @close="closeEditDialog"
      @save="onEditSave"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useServiceCategoryStore } from '@/modules/appointments/stores/service-category.store';
import { useServiceStore } from '@/modules/appointments/stores/service.store';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useEmployeeStore } from '../stores/employee.store';
import { useOwnEmployee } from '../composables/useOwnEmployee';
import { useNotification } from '@/shared/composables/useNotification';
import { useConfirm } from '@/shared/composables/useConfirm';
import EmployeeForm from '../components/EmployeeForm.vue';
import type { Employee } from '../types/employee.types';
import type { EmployeeFormData } from '../components/EmployeeForm.vue';
import { generatePassword } from '@/shared/utils/password';
import {
  CircleCheck,
  KeyRound,
  Pencil,
  Search,
  SearchX,
  ShieldCheck,
  Tag,
  Trash2,
  TriangleAlert,
  UserPlus,
  UserRound,
  UsersRound,
} from 'lucide-vue-next';

const employeeStore = useEmployeeStore();
const categoryStore = useServiceCategoryStore();
const serviceStore = useServiceStore();
const authStore = useAuthStore();
const tenantStore = useTenantStore();
const notification = useNotification();
const { confirm } = useConfirm();
const { ownEmployeeId, resolveOwnEmployeeId } = useOwnEmployee();

const MAX_CATEGORY_ITEMS = 3;
const MAX_SERVICE_ITEMS = 3;

/** Categorías legibles para la tarjeta: máx 3 visibles + "(+N más)" */
function memberCategories(employee: Employee) {
  const all = employee.categories ?? [];
  return {
    all,
    shown: all.slice(0, MAX_CATEGORY_ITEMS),
    extra: Math.max(0, all.length - MAX_CATEGORY_ITEMS),
  };
}

/** Servicios que ofrece: máx 3 visibles (con color) + "+N más" */
function memberServices(employee: Employee) {
  const ids = new Set(employee.enabled_service_ids ?? []);
  const list = serviceStore.services.filter((s) => ids.has(s.id));
  return {
    list,
    shown: list.slice(0, MAX_SERVICE_ITEMS),
    extra: Math.max(0, list.length - MAX_SERVICE_ITEMS),
  };
}

const loading = ref(true);
const search = ref('');
const employeeFilter = ref<'all' | 'active' | 'inactive' | 'no-services'>('all');

const activeCount = computed(() => employeeStore.employees.filter((m) => m.is_active).length);
const inactiveCount = computed(() => employeeStore.employees.filter((m) => !m.is_active).length);
const noServicesCount = computed(
  () => employeeStore.employees.filter((m) => memberServices(m).list.length === 0).length,
);

const employeeFilterOptions = computed(() => [
  { value: 'all' as const, label: 'Todos', count: employeeStore.employees.length },
  { value: 'active' as const, label: 'Activos', count: activeCount.value },
  { value: 'inactive' as const, label: 'Inactivos', count: inactiveCount.value },
  { value: 'no-services' as const, label: 'Sin servicios', count: noServicesCount.value },
]);

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function employeeMatchesSearch(member: Employee, query: string): boolean {
  if (!query) return true;
  const haystacks = [
    `${member.first_name ?? ''} ${member.last_name ?? ''}`,
    member.email ?? '',
    ...memberCategories(member).all.map((c) => c.name),
    ...memberServices(member).list.map((svc) => svc.name),
  ];
  return haystacks.some((text) => normalizeSearch(text).includes(query));
}

const filteredEmployees = computed(() => {
  const query = normalizeSearch(search.value);
  return employeeStore.employees.filter((member) => {
    if (!employeeMatchesSearch(member, query)) return false;
    if (employeeFilter.value === 'active') return member.is_active;
    if (employeeFilter.value === 'inactive') return !member.is_active;
    if (employeeFilter.value === 'no-services') return memberServices(member).list.length === 0;
    return true;
  });
});

function clearEmployeeFilters() {
  search.value = '';
  employeeFilter.value = 'all';
}
const createDialog = ref(false);
const creating = ref(false);
const formRef = ref();
const formError = ref<string | null>(null);
const alertMessage = ref<string | null>(null);
const alertType = ref<'success' | 'error'>('success');

// Contraseña inicial visible para compartirla con el empleado
const showPassword = ref(true);

// Tarjeta de credenciales post-creación / post-reset
const credentialsDialog = ref(false);
const credentials = reactive({ email: '', password: '', phone: '' });
const whatsappHref = computed(() => {
  const digits = credentials.phone.replace(/\D/g, '');
  if (!/^\d{8}$/.test(digits)) return '';
  const text = encodeURIComponent(
    `Te comparto tus credenciales para entrar al sistema de ${tenantName.value}:\n\n` +
      `Usuario: ${credentials.email}\n` +
      `Contraseña: ${credentials.password}\n\n` +
      'Por seguridad, cambia esta contraseña al entrar (Mi Cuenta).',
  );
  return `https://wa.me/53${digits}?text=${text}`;
});

// Reset de credenciales
const resetDialog = ref(false);
const resetting = ref(false);
const resetTarget = ref<Employee | null>(null);
const resetGenerate = ref(true);
const resetPassword = ref('');
const showResetPassword = ref(false);

const tenantName = computed(() => tenantStore.tenant?.name || 'el negocio');

async function copyToClipboard(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    notification.success(`${label} copiada al portapapeles`);
  } catch {
    notification.error('No se pudo copiar automáticamente');
  }
}

function phoneRule(v: string) {
  return !v?.trim() || /^\d{8}$/.test(v.trim()) || 'Número de 8 dígitos (el +53 es fijo)';
}

const form = reactive({
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  role: 'employee' as 'admin' | 'employee',
  phone: '',
  color: '#FC4C13',
  category_ids: [] as string[],
});

const showEditDialog = ref(false);
const editingEmployee = ref<Employee | null>(null);

const roleOptions = [
  { label: 'Empleado', value: 'employee' },
  { label: 'Administrador', value: 'admin' },
];

const rules = {
  required: [(v: string) => !!v?.trim() || 'Campo requerido'],
  email: (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Email inválido',
  minLength: (min: number) => (v: string) => (v?.length ?? 0) >= min || `Mínimo ${min} caracteres`,
};

const categoryOptions = computed(() =>
  categoryStore.categories.map((c: any) => ({
    value: c.id,
    text: c.name,
  })),
);

function roleLabel(role?: string): string {
  const map: Record<string, string> = { owner: 'Propietario', admin: 'Admin', employee: 'Empleado' };
  return map[role ?? 'employee'] ?? role ?? 'Empleado';
}

onMounted(async () => {
  await Promise.all([
    employeeStore.fetchEmployeesWithRoles(),
    categoryStore.fetchCategories(),
    serviceStore.fetchServices(),
  ]);
  await resolveOwnEmployeeId();
  loading.value = false;
});

function canEditProfile(member: Employee): boolean {
  return member.id === ownEmployeeId.value;
}

function openCreateDialog() {
  form.first_name = '';
  form.last_name = '';
  form.email = '';
  // Contraseña inicial autogenerada: el admin puede usarla tal cual,
  // editarla o borrarla y escribir una manual.
  form.password = generatePassword();
  form.role = 'employee';
  form.phone = '';
  form.color = '#FC4C13';
  form.category_ids = [];
  formError.value = null;
  createDialog.value = true;
}

function closeCreateDialog() {
  createDialog.value = false;
  formError.value = null;
}

async function onCreate() {
  const { valid } = await formRef.value.validate();
  if (!valid) return;

  creating.value = true;
  formError.value = null;

  try {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const functionsBase = `${supabaseUrl}/functions/v1`;

    const res = await fetch(`${functionsBase}/create-team-member`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authStore.session?.access_token ?? ''}`,
      },
      body: JSON.stringify({
        email: form.email.trim(),
        password: form.password,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        role: form.role,
        phone: form.phone.trim() ? `+53${form.phone.trim()}` : undefined,
        color: form.color,
        category_ids: form.category_ids.length > 0 ? form.category_ids : undefined,
      }),
    });

    const result = await res.json();

    if (!res.ok || !result.success) {
      formError.value = result.error || 'Error al crear el empleado';
      return;
    }

    // Tarjeta de credenciales visible una sola vez (la contraseña la acaba
    // de escribir el admin y es la que comparte con el empleado).
    credentials.email = form.email.trim();
    credentials.password = form.password;
    credentials.phone = form.phone.trim();
    closeCreateDialog();
    alertMessage.value = `${form.first_name} ${form.last_name} fue agregado exitosamente. Puede iniciar sesión con ${form.email}.`;
    alertType.value = 'success';
    credentialsDialog.value = true;
    await Promise.all([
      employeeStore.fetchEmployeesWithRoles(),
      serviceStore.fetchServices(),
    ]);
  } catch (e: unknown) {
    formError.value = e instanceof Error ? e.message : 'Error de conexión. Intente de nuevo.';
  } finally {
    creating.value = false;
  }
}

function openResetDialog(employee: Employee) {
  resetTarget.value = employee;
  resetGenerate.value = true;
  resetPassword.value = '';
  showResetPassword.value = false;
  resetDialog.value = true;
}

async function onResetPassword() {
  if (!resetTarget.value) return;
  if (!resetGenerate.value && resetPassword.value.length < 8) return;

  resetting.value = true;
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/reset-team-member-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authStore.session?.access_token ?? ''}`,
      },
      body: JSON.stringify({
        employee_id: resetTarget.value.id,
        password: resetGenerate.value ? undefined : resetPassword.value,
      }),
    });

    const result = await res.json();

    if (!res.ok || !result.success) {
      notification.error(result.error || 'Error al restablecer la contraseña');
      return;
    }

    resetDialog.value = false;
    credentials.email = result.credentials.email || resetTarget.value.email || '';
    credentials.password = result.credentials.password;
    credentials.phone = resetTarget.value.phone || '';
    credentialsDialog.value = true;

    alertMessage.value = `Contraseña restablecida para ${resetTarget.value.first_name} ${resetTarget.value.last_name}.`;
    alertType.value = 'success';
    await employeeStore.fetchEmployeesWithRoles();
  } catch {
    notification.error('Error de conexión. Intente de nuevo.');
  } finally {
    resetting.value = false;
  }
}

function openEditDialog(employee: Employee) {
  editingEmployee.value = employee;
  showEditDialog.value = true;
}

function closeEditDialog() {
  showEditDialog.value = false;
  editingEmployee.value = null;
}

async function onEditSave(data: EmployeeFormData) {
  if (!editingEmployee.value) return;
  try {
    // Cambio de rol: requiere actualizar users.role Y los claims del JWT
    // (service role) — se delega a la Edge Function ANTES del resto.
    if (
      data.role &&
      editingEmployee.value.supabase_user_id &&
      data.role !== editingEmployee.value.role
    ) {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/update-team-member-role`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authStore.session?.access_token ?? ''}`,
        },
        body: JSON.stringify({
          employee_id: editingEmployee.value.id,
          role: data.role,
        }),
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        notification.error(result.error || 'Error al cambiar el rol');
        return;
      }
      notification.info(
        `Rol actualizado a ${data.role === 'admin' ? 'Administrador' : 'Empleado'}. El empleado debe iniciar sesión de nuevo para recibir sus nuevos permisos.`,
      );
    }

    const profileChanges = canEditProfile(editingEmployee.value)
      ? {
          first_name: data.first_name,
          last_name: data.last_name,
          email: data.email || undefined,
          phone: data.phone || undefined,
          color: data.color,
        }
      : {};
    await employeeStore.updateEmployee(editingEmployee.value.id, {
      ...profileChanges,
      is_active: data.is_active,
    });
    // Categorías asignadas + sincronización de los servicios que ofrece
    await employeeStore.updateEmployeeCategories(editingEmployee.value.id, data.category_ids);
    if (!data.role || data.role === editingEmployee.value.role) {
      notification.success('Empleado actualizado');
    }
    closeEditDialog();
  } catch {
    notification.error('Error al guardar empleado');
  }
}

async function toggleActive(member: Employee, value: boolean) {
  if (member.role === 'owner') return;
  try {
    await employeeStore.updateEmployee(member.id, { is_active: value });
  } catch {
    /* ignore */
  }
}

async function onDelete(member: Employee) {
  if (member.role === 'owner') return;
  const ok = await confirm(`¿Eliminar a "${member.first_name} ${member.last_name}"?`, 'Eliminar Empleado', {
    danger: true,
    confirmText: 'Eliminar',
  });
  if (!ok) return;
  try {
    await employeeStore.deleteEmployee(member.id);
    notification.success('Empleado eliminado');
  } catch {
    notification.error('Error al eliminar empleado');
  }
}
</script>

<style scoped>
.phone-prefix {
  color: rgba(0, 0, 0, 0.6);
  font-weight: 500;
  line-height: 1.2;
}

.credential-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* ===== Empleados — lenguaje del panel Agenda ===== */
.employees {
  --panel-hairline: rgb(var(--v-theme-on-surface), 0.14);
  --panel-soft: rgb(var(--v-theme-on-surface), 0.64);
  --panel-faint: rgb(var(--v-theme-on-surface), 0.44);
  --panel-hover: rgb(var(--v-theme-on-surface), 0.07);
  max-width: 1200px;
  margin: 0 auto;
  color: rgb(var(--v-theme-on-surface));
}

.emp-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--panel-hairline);
  margin-bottom: 14px;
}

.emp-head__eyebrow {
  margin: 0 0 4px;
  color: var(--panel-faint);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.emp-head__title {
  margin: 0;
  font-size: 22px;
  line-height: 1.2;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.emp-head__meta {
  margin: 4px 0 0;
  color: var(--panel-soft);
  font-size: 12px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.emp-create {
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
    transform 0.12s ease;
}

.emp-create:hover {
  filter: brightness(1.07);
}

.emp-create:active {
  transform: scale(0.98);
}

.emp-create:focus-visible,
.emp-filter:focus-visible,
.emp-icon-btn:focus-visible,
.emp-empty__reset:focus-visible,
.emp-chip--more:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.emp-alert {
  margin-bottom: 14px;
}

.emp-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.emp-search {
  flex: 1 1 280px;
  min-width: 220px;
}

.emp-search :deep(.v-field) {
  border-radius: 12px;
}

.emp-search :deep(.v-field__prepend-inner) {
  color: var(--panel-faint);
  align-self: center;
}

.emp-filters {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  background: transparent;
}

.emp-filter {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--panel-soft);
  font: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.emp-filter--active {
  background: rgb(var(--v-theme-on-surface), 0.12);
  color: rgb(var(--v-theme-on-surface));
}

.emp-filter-count {
  min-width: 20px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.07);
  color: var(--panel-soft);
  font-size: 10px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.emp-filter--active .emp-filter-count {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}

.emp-loading {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.emp-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 56px 20px;
  border: 1px dashed var(--panel-hairline);
  border-radius: 18px;
  text-align: center;
}

.emp-empty__icon {
  display: inline-grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 4px;
  border: 1px solid var(--panel-hairline);
  border-radius: 14px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  color: var(--panel-soft);
}

.emp-empty__title {
  margin: 0;
  font-size: 16px;
  font-weight: 750;
}

.emp-empty__copy {
  margin: 0 0 10px;
  max-width: 420px;
  color: var(--panel-soft);
  font-size: 13px;
  line-height: 1.5;
}

.emp-empty__reset {
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.emp-empty__reset:hover {
  background: var(--panel-hover);
}

.emp-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--panel-hairline);
  border-radius: 18px;
  background: rgb(var(--v-theme-surface));
  overflow: hidden;
}

.v-theme--dark .emp-list {
  background: rgb(var(--v-theme-surface-variant));
}

.emp-row {
  display: grid;
  grid-template-columns: minmax(240px, 340px) minmax(0, 1fr) auto;
  gap: 16px 20px;
  align-items: start;
  padding: 16px 18px;
}

.emp-row + .emp-row {
  border-top: 1px solid var(--panel-hairline);
}

.emp-row:hover {
  background: rgb(var(--v-theme-on-surface), 0.025);
}

.emp-row__identity {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.emp-avatar {
  display: inline-grid;
  place-items: center;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  border: 1px solid color-mix(in srgb, var(--emp-color) 42%, transparent);
  border-radius: 13px;
  background: color-mix(in srgb, var(--emp-color) 15%, rgb(var(--v-theme-surface)));
  color: rgb(var(--v-theme-on-surface));
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.01em;
}

.emp-row__person {
  min-width: 0;
  flex: 1 1 auto;
}

.emp-row__name-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.emp-row__name {
  margin: 0;
  max-width: 100%;
  overflow: hidden;
  font-size: 14px;
  line-height: 1.3;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.emp-row__email {
  margin: 3px 0 0;
  overflow: hidden;
  color: var(--panel-soft);
  font-size: 12px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.emp-seal {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 20px;
  padding: 1px 7px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  color: var(--panel-soft);
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.emp-seal--owner {
  border-color: color-mix(in srgb, rgb(var(--v-theme-primary)) 42%, transparent);
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 11%, transparent);
  color: rgb(var(--v-theme-on-surface), 0.9);
}

.emp-seal--admin {
  border-color: color-mix(in srgb, rgb(var(--v-theme-info)) 38%, transparent);
  background: color-mix(in srgb, rgb(var(--v-theme-info)) 10%, transparent);
}

.emp-seal-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.emp-seal--active {
  color: rgb(var(--v-theme-success));
}

.emp-seal--inactive {
  color: var(--panel-faint);
}

.emp-row--inactive .emp-row__name,
.emp-row--inactive .emp-avatar {
  opacity: 0.72;
}

.emp-row__detail {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  padding-top: 2px;
}

.emp-chips,
.emp-services {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.emp-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 24px;
  padding: 2px 8px;
  border: 1px solid var(--panel-hairline);
  border-radius: 999px;
  background: rgb(var(--v-theme-on-surface), 0.04);
  color: rgb(var(--v-theme-on-surface), 0.78);
  font-size: 11px;
  font-weight: 650;
}

.emp-chip--more {
  cursor: pointer;
  color: var(--panel-soft);
  font: inherit;
}

.emp-chip--more:hover {
  background: var(--panel-hover);
}

.emp-service {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--panel-soft);
  font-size: 11.5px;
  font-weight: 650;
}

.emp-service-dot {
  width: 8px;
  height: 8px;
  flex: 0 0 8px;
  border-radius: 50%;
}

.emp-row__muted {
  margin: 0;
  color: var(--panel-faint);
  font-size: 12px;
}

.emp-row__muted--small {
  font-size: 11px;
}

.emp-credential {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  font-size: 11px;
  font-weight: 650;
}

.emp-credential--pending {
  color: rgb(var(--v-theme-warning));
}

.emp-credential--ok {
  color: rgb(var(--v-theme-success));
}

.emp-row__actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.emp-row__status-control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.emp-switch {
  flex: 0 0 auto;
}

.emp-row__status-label {
  min-width: 44px;
  font-size: 11px;
  font-weight: 750;
}

.emp-row__status-label.is-active {
  color: rgb(var(--v-theme-success));
}

.emp-row__status-label.is-inactive {
  color: var(--panel-faint);
}

.emp-row__buttons {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.emp-icon-btn {
  display: inline-grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--panel-soft);
  cursor: pointer;
}

.emp-icon-btn:hover:not(:disabled) {
  background: var(--panel-hover);
  color: rgb(var(--v-theme-on-surface));
}

.emp-icon-btn--danger:hover:not(:disabled) {
  background: rgb(var(--v-theme-error), 0.1);
  color: rgb(var(--v-theme-error));
}

.emp-icon-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

@media (max-width: 900px) {
  .emp-row {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'identity actions'
      'detail detail';
  }

  .emp-row__identity {
    grid-area: identity;
  }

  .emp-row__detail {
    grid-area: detail;
  }

  .emp-row__actions {
    grid-area: actions;
  }
}

@media (max-width: 620px) {
  .emp-head {
    align-items: stretch;
  }

  .emp-create {
    width: 100%;
  }

  .emp-toolbar {
    align-items: stretch;
  }

  .emp-search {
    flex-basis: 100%;
    min-width: 0;
  }

  .emp-filters {
    width: 100%;
    overflow-x: auto;
  }

  .emp-row {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'identity'
      'detail'
      'actions';
    padding: 16px;
  }

  .emp-row__actions {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding-top: 10px;
    border-top: 1px solid var(--panel-hairline);
  }

  .emp-icon-btn {
    width: 40px;
    height: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .emp-create,
  .emp-filter,
  .emp-icon-btn {
    transition: none;
  }
}

.cursor-pointer {
  cursor: pointer;
}
</style>
