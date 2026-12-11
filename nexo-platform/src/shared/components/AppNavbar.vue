<template>
  <v-app-bar
    class="app-navbar"
    color="surface"
    density="compact"
    flat
    height="52"
    location="top"
  >
    <template #append>
      <div class="app-navbar__actions" role="group" aria-label="Preferencias de cuenta">
        <v-tooltip
          :text="themeToggleLabel"
          location="bottom"
          :offset="8"
          :open-delay="120"
          :close-delay="80"
        >
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              class="app-navbar__icon app-navbar__theme"
              type="button"
              variant="text"
              density="compact"
              size="34"
              rounded="lg"
              :aria-label="themeToggleLabel"
              @click="emit('toggle-theme')"
            >
              <component
                :is="uiStore.theme === 'light' ? Moon : Sun"
                :size="17"
                :stroke-width="1.9"
                aria-hidden="true"
              />
            </v-btn>
          </template>
        </v-tooltip>

        <v-menu
          v-model="accountOpen"
          location="bottom end"
          :offset="8"
          content-class="app-navbar__menu"
          :close-on-content-click="true"
        >
          <template #activator="{ props: menuProps }">
            <v-btn
              v-bind="menuProps"
              class="app-navbar__account"
              :class="{ 'app-navbar__account--open': accountOpen }"
              type="button"
              variant="text"
              density="compact"
              rounded="lg"
              aria-label="Mi Cuenta"
              :aria-expanded="accountOpen"
            >
              <span class="app-navbar__avatar" aria-hidden="true">{{ initials }}</span>
              <ChevronDown
                class="app-navbar__chevron"
                :size="13"
                :stroke-width="1.9"
                aria-hidden="true"
              />
            </v-btn>
          </template>

          <v-list density="compact" class="app-navbar__menu-list" min-width="236">
            <div class="app-navbar__menu-user">
              <span class="app-navbar__avatar app-navbar__avatar--menu" aria-hidden="true">
                {{ initials }}
              </span>
              <span class="app-navbar__menu-user-copy">
                <span class="app-navbar__menu-name">{{ displayName }}</span>
                <span v-if="email" class="app-navbar__menu-mail">{{ email }}</span>
              </span>
            </div>

            <v-divider class="app-navbar__menu-divider" />

            <v-list-item
              prepend-icon="mdi-account-outline"
              title="Mi Cuenta"
              class="app-navbar__menu-item"
              rounded="lg"
              @click="openAccount"
            />
            <v-list-item
              prepend-icon="mdi-logout"
              title="Cerrar sesión"
              class="app-navbar__menu-item app-navbar__menu-item--danger"
              rounded="lg"
              color="error"
              @click="logout"
            />
          </v-list>
        </v-menu>
      </div>
    </template>
  </v-app-bar>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronDown, Moon, Sun } from 'lucide-vue-next';
import { useUiStore } from '@/shared/stores/ui.store';
import { useAuthStore } from '@/shared/stores/auth.store';

const emit = defineEmits<{
  navigate: [to: string];
  'toggle-theme': [];
  logout: [];
}>();

const uiStore = useUiStore();
const authStore = useAuthStore();

const accountOpen = ref(false);

const themeToggleLabel = computed(() =>
  uiStore.theme === 'light' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro',
);

const displayName = computed(() => {
  const name = (authStore.userName || '').trim();
  return name || email.value || 'Mi Cuenta';
});

const email = computed(() => String(authStore.session?.user?.email ?? '').trim());

const initials = computed(() => {
  const name = (authStore.userName || '').trim();
  if (!name) return 'NX';

  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
});

function openAccount() {
  accountOpen.value = false;
  emit('navigate', '/settings/account');
}

function logout() {
  accountOpen.value = false;
  emit('logout');
}
</script>

<style scoped>
.app-navbar {
  /* Pasa por debajo del sidebar; el contenido recibe su padding top. */
  left: 0 !important;
  right: 0 !important;
  width: auto !important;
  z-index: 980 !important; /* sidebar permanece encima (z-index 990) */
  margin-inline-start: 0 !important;
  margin-inline-end: 0 !important;
  margin-left: 0 !important;
  margin-right: 0 !important;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)) !important;
  background: rgb(var(--v-theme-surface)) !important;
  color: rgb(var(--v-theme-on-surface)) !important;
  box-shadow: none !important;
}

.app-navbar :deep(.v-toolbar__content) {
  min-height: 52px;
  padding-inline: 12px;
  gap: 4px;
}

.app-navbar__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
}

.app-navbar__icon,
.app-navbar__account {
  color: rgba(var(--v-theme-on-surface), 0.68) !important;
  transition:
    background-color 0.14s ease,
    color 0.14s ease,
    border-color 0.14s ease;
}

.app-navbar__icon {
  width: 34px;
  height: 34px;
  min-width: 34px;
  padding: 0;
}

.app-navbar__account {
  height: 34px;
  min-width: 0;
  padding-inline: 5px 7px;
  margin-inline-start: 2px;
  border: 1px solid transparent;
  color: rgb(var(--v-theme-on-surface)) !important;
}

.app-navbar__icon:hover,
.app-navbar__account:hover,
.app-navbar__account--open {
  background: rgba(var(--v-theme-on-surface), 0.055) !important;
  color: rgb(var(--v-theme-on-surface)) !important;
}

.app-navbar__account--open {
  border-color: rgba(var(--v-border-color), var(--v-border-opacity)) !important;
}

.app-navbar__icon:focus-visible,
.app-navbar__account:focus-visible {
  outline: 2px solid rgba(var(--v-theme-primary), 0.55);
  outline-offset: 2px;
}

.app-navbar__icon:active,
.app-navbar__account:active {
  background: rgba(var(--v-theme-on-surface), 0.08) !important;
}

.app-navbar__avatar {
  display: inline-grid;
  flex: 0 0 auto;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background:
    linear-gradient(135deg, rgba(var(--v-theme-primary), 0.16), rgba(var(--v-theme-primary), 0.07)),
    rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  border: 1px solid rgba(var(--v-theme-primary), 0.13);
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.02em;
  line-height: 1;
}

.app-navbar__account :deep(.v-btn__content) {
  gap: 4px;
}

.app-navbar__chevron {
  flex: 0 0 auto;
  color: rgba(var(--v-theme-on-surface), 0.48);
  transition: transform 0.14s ease;
}

.app-navbar__account--open .app-navbar__chevron {
  transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
  .app-navbar__icon,
  .app-navbar__account,
  .app-navbar__chevron {
    transition: none;
  }
}
</style>

<style>
.app-navbar__menu-list {
  padding: 6px !important;
}

.app-navbar__menu-user {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 9px 10px 10px;
}

.app-navbar__menu-user-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}

.app-navbar__menu-name {
  overflow: hidden;
  color: rgb(var(--v-theme-on-surface));
  font-size: 12px;
  font-weight: 700;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-navbar__menu-mail {
  overflow: hidden;
  color: rgba(var(--v-theme-on-surface), 0.55);
  font-size: 11px;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-navbar__avatar--menu {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  font-size: 11px;
}

.app-navbar__menu-divider {
  margin: 3px 4px 4px;
  opacity: 0.65;
}

.app-navbar__menu-item {
  min-height: 36px;
  margin-top: 2px;
  color: rgba(var(--v-theme-on-surface), 0.78);
  font-size: 12px;
  font-weight: 600;
}

.app-navbar__menu-item .v-list-item__prepend .v-icon {
  margin-inline-end: 10px;
  color: rgba(var(--v-theme-on-surface), 0.55);
  font-size: 17px;
}

.app-navbar__menu-item--danger,
.app-navbar__menu-item--danger .v-list-item__prepend .v-icon {
  color: rgb(var(--v-theme-error)) !important;
}
</style>
