<template>
  <v-navigation-drawer
    v-model="drawer"
    :permanent="permanent"
    theme="dark"
    color="#171717"
    width="252"
    class="platform-drawer"
  >
    <div class="pa-4 d-flex align-center ga-3">
      <v-avatar color="primary" size="34">
        <v-icon size="20">mdi-shield-crown-outline</v-icon>
      </v-avatar>
      <div class="min-width-0">
        <div class="text-body-1 font-weight-bold text-white">Nexo</div>
        <div class="platform-drawer__subtitle">Consola de plataforma</div>
      </div>
    </div>

    <v-divider class="platform-drawer__divider" />

    <v-list nav density="comfortable" class="mt-2">
      <v-list-item
        v-for="item in items"
        :key="item.name"
        :to="item.to"
        :prepend-icon="item.icon"
        :title="item.title"
        :active="isActive(item)"
        color="primary"
        rounded="lg"
      />
    </v-list>

    <template #append>
      <v-divider class="platform-drawer__divider" />
      <v-list nav density="comfortable" class="pb-3">
        <v-list-item
          prepend-icon="mdi-logout"
          title="Cerrar sesión"
          rounded="lg"
          @click="emit('logout')"
        />
      </v-list>
    </template>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router';

defineProps<{
  permanent: boolean;
}>();

const emit = defineEmits<{ logout: [] }>();
const drawer = defineModel<boolean>('drawer', { default: true });
const route = useRoute();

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

.platform-drawer__subtitle {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.55);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.platform-drawer__divider {
  border-color: rgba(255, 255, 255, 0.08);
}
</style>
