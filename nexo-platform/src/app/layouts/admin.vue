<template>
  <v-layout class="app-layout--rail">
    <AppSidebar />
    <NotificationDrawer />
    <v-main class="app-main">
      <v-container fluid class="pa-6">
        <router-view />
      </v-container>
    </v-main>
  </v-layout>
</template>

<script setup lang="ts">
import AppSidebar from '@/shared/components/AppSidebar.vue';
import NotificationDrawer from '@/modules/notifications/components/NotificationDrawer.vue';
</script>

<style scoped>
.app-layout--rail {
  --sb-collapsed-width: 56px;
  --sb-expanded-width: 280px;
  --sb-content-gap: 12px;
}

.app-main {
  min-height: 0;
}

@media (min-width: 960px) {
  .app-main {
    padding-left: calc(var(--sb-collapsed-width) + var(--sb-content-gap)) !important;
  }
}
</style>
