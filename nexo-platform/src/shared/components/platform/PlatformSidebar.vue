<template>
  <v-navigation-drawer
    v-model="drawer"
    :permanent="permanent"
    theme="dark"
    color="#171717"
    width="264"
    class="platform-drawer"
  >
    <div class="platform-drawer__brand">
      <span class="platform-drawer__mark">
        <v-icon size="20">mdi-shield-crown-outline</v-icon>
      </span>
      <div class="min-width-0">
        <div class="platform-drawer__name">Nexo</div>
        <div class="platform-drawer__subtitle">Consola de plataforma</div>
      </div>
    </div>

    <v-divider class="platform-drawer__divider" />

    <div class="platform-drawer__section">Consola</div>
    <v-list nav density="comfortable" class="platform-drawer__nav">
      <v-list-item
        v-for="item in items"
        :key="item.name"
        :to="item.to"
        :prepend-icon="item.icon"
        :title="item.title"
        :active="isActive(item)"
        color="primary"
        rounded="xl"
        class="platform-drawer__item"
      />
    </v-list>

    <template #append>
      <div class="platform-drawer__footer">
        <RouterLink
          to="/platform/account"
          class="platform-drawer__account-link"
          aria-label="Ir a mi cuenta"
        >
          <v-avatar size="34" color="primary" variant="tonal">
            <span class="text-caption font-weight-bold">{{ initials }}</span>
          </v-avatar>
          <span class="min-width-0 platform-drawer__user">
            <span class="platform-drawer__user-name text-truncate">{{ userName }}</span>
            <span class="platform-drawer__email text-truncate">{{ email }}</span>
          </span>
        </RouterLink>
        <v-btn
          icon="mdi-theme-light-dark"
          size="small"
          variant="text"
          aria-label="Cambiar tema claro u oscuro"
          @click="emit('toggle-theme')"
        />
        <v-btn
          icon="mdi-logout"
          size="small"
          variant="text"
          aria-label="Cerrar sesión"
          @click="emit('logout')"
        />
      </div>
    </template>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '@/shared/stores/auth.store';

defineProps<{
  permanent: boolean;
}>();

const emit = defineEmits<{ logout: []; 'toggle-theme': [] }>();
const drawer = defineModel<boolean>('drawer', { default: true });
const route = useRoute();
const authStore = useAuthStore();

const userName = computed(() => authStore.userName || 'Super Admin');
const email = computed(() => authStore.user?.email ?? '');
const initials = computed(() => authStore.initials);

const items = [
  {
    name: 'platform-overview',
    title: 'Resumen',
    icon: 'mdi-view-dashboard-outline',
    to: '/platform/overview',
  },
  {
    name: 'platform-tenants',
    title: 'Tenants',
    icon: 'mdi-store-outline',
    to: '/platform/tenants',
  },
  {
    name: 'platform-account',
    title: 'Mi cuenta',
    icon: 'mdi-account-circle-outline',
    to: '/platform/account',
  },
];

function isActive(item: { name: string }): boolean {
  if (route.name === item.name) return true;
  return item.name === 'platform-tenants' && route.name === 'platform-tenant-detail';
}
</script>

<style scoped>
.platform-drawer {
  border-right: 1px solid rgba(255, 255, 255, 0.08) !important;
}

.platform-drawer__brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 18px 16px;
}

.platform-drawer__mark {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  color: #fff;
  background: linear-gradient(
    135deg,
    rgb(var(--v-theme-primary)),
    rgba(var(--v-theme-primary), 0.55)
  );
  box-shadow: 0 8px 18px -6px rgba(var(--v-theme-primary), 0.65);
}

.platform-drawer__name {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
  color: #fff;
}

.platform-drawer__subtitle {
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.55);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.platform-drawer__divider {
  border-color: rgba(255, 255, 255, 0.08);
}

.platform-drawer__section {
  padding: 18px 22px 6px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.42);
}

.platform-drawer__nav {
  padding: 4px 12px 12px;
}

.platform-drawer__item {
  min-height: 44px;
  margin-bottom: 2px;
  font-weight: 550;
}

.platform-drawer__item.v-list-item--active {
  background: rgba(var(--v-theme-primary), 0.16);
  font-weight: 700;
}

.platform-drawer__footer {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(255, 255, 255, 0.04);
}

.platform-drawer__account-link {
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  min-width: 0;
  gap: 10px;
  color: inherit;
  text-decoration: none;
  border-radius: 10px;
}

.platform-drawer__account-link:hover {
  background: rgba(255, 255, 255, 0.06);
}

.platform-drawer__account-link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.platform-drawer__user {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.platform-drawer__user-name {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.25;
  color: #fff;
}

.platform-drawer__email {
  font-size: 11.5px;
  line-height: 1.3;
  color: rgba(255, 255, 255, 0.55);
}
</style>
