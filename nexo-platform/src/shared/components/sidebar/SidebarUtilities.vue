<template>
  <div
    class="sb-utilities"
    :class="{
      'sb-utilities--expanded': expanded,
      'sb-utilities--sheet': variant === 'sheet',
      'sb-utilities--rail': variant === 'rail',
    }"
  >
    <div class="sb-utilities__actions">
      <v-tooltip
        location="right"
        :offset="12"
        :open-delay="120"
        :close-delay="80"
        :disabled="variant === 'sheet' || expanded"
        :text="notificationStore.hasUnread ? 'Notificaciones (sin leer)' : 'Notificaciones'"
      >
        <template #activator="{ props: tooltipProps }">
          <button
            v-bind="tooltipProps"
            type="button"
            class="sb-utilities__item"
            :aria-label="expanded ? undefined : 'Notificaciones'"
            :aria-expanded="uiStore.notificationsOpen"
            @click="uiStore.notificationsOpen = !uiStore.notificationsOpen"
          >
            <span class="sb-utilities__icon">
              <Bell :size="iconSize" :stroke-width="1.8" aria-hidden="true" />
              <span
                v-if="notificationStore.hasUnread"
                class="sb-utilities__unread"
                aria-hidden="true"
              />
            </span>
            <span class="sb-utilities__label" :aria-hidden="!expanded">Notificaciones</span>
          </button>
        </template>
      </v-tooltip>

      <v-tooltip
        v-if="!hideSharedActions"
        location="right"
        :offset="12"
        :open-delay="120"
        :close-delay="80"
        :disabled="variant === 'sheet' || expanded"
        :text="uiStore.theme === 'light' ? 'Tema oscuro' : 'Tema claro'"
      >
        <template #activator="{ props: tooltipProps }">
          <button
            v-bind="tooltipProps"
            type="button"
            class="sb-utilities__item"
            :aria-label="expanded ? undefined : 'Cambiar tema'"
            @click="emit('toggle-theme')"
          >
            <span class="sb-utilities__icon">
              <component
                :is="uiStore.theme === 'light' ? Moon : Sun"
                :size="iconSize"
                :stroke-width="1.8"
                aria-hidden="true"
              />
            </span>
            <span class="sb-utilities__label" :aria-hidden="!expanded">
              {{ uiStore.theme === 'light' ? 'Tema oscuro' : 'Tema claro' }}
            </span>
          </button>
        </template>
      </v-tooltip>

      <v-tooltip
        v-if="!hideSharedActions"
        location="right"
        :offset="12"
        :open-delay="120"
        :close-delay="80"
        :disabled="variant === 'sheet' || expanded"
        text="Mi Cuenta"
      >
        <template #activator="{ props: tooltipProps }">
          <button
            v-bind="tooltipProps"
            type="button"
            class="sb-utilities__item"
            :aria-label="expanded ? undefined : 'Mi Cuenta'"
            @click="emit('navigate', '/settings/account')"
          >
            <span class="sb-utilities__icon">
              <CircleUserRound :size="iconSize" :stroke-width="1.8" aria-hidden="true" />
            </span>
            <span class="sb-utilities__label" :aria-hidden="!expanded">Mi Cuenta</span>
          </button>
        </template>
      </v-tooltip>

      <v-tooltip
        v-if="!hideSharedActions"
        location="right"
        :offset="12"
        :open-delay="120"
        :close-delay="80"
        :disabled="variant === 'sheet' || expanded"
        text="Cerrar sesión"
      >
        <template #activator="{ props: tooltipProps }">
          <button
            v-bind="tooltipProps"
            type="button"
            class="sb-utilities__item"
            :aria-label="expanded ? undefined : 'Cerrar sesión'"
            @click="emit('logout')"
          >
            <span class="sb-utilities__icon">
              <LogOut :size="iconSize" :stroke-width="1.8" aria-hidden="true" />
            </span>
            <span class="sb-utilities__label" :aria-hidden="!expanded">Cerrar sesión</span>
          </button>
        </template>
      </v-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Bell, CircleUserRound, LogOut, Moon, Sun } from 'lucide-vue-next';
import { useUiStore } from '@/shared/stores/ui.store';
import { useNotificationStore } from '@/modules/notifications/stores/notification.store';

const props = withDefaults(
  defineProps<{
    expanded?: boolean;
    variant?: 'rail' | 'sheet';
    /** Oculta acciones que viven en la navbar superior de escritorio. */
    hideSharedActions?: boolean;
  }>(),
  { expanded: false, variant: 'rail', hideSharedActions: false },
);

const iconSize = computed(() => (props.variant === 'sheet' ? 19 : 17));

const emit = defineEmits<{
  navigate: [to: string];
  'toggle-theme': [];
  logout: [];
}>();

const uiStore = useUiStore();
const notificationStore = useNotificationStore();
</script>

<style scoped>
.sb-utilities {
  display: flex;
  flex-direction: column;
  gap: 1px;
  width: 100%;
}

/* Separador sutil entre navegación y utilidades (solo rail). */
.sb-utilities--rail::before {
  content: '';
  height: 1px;
  flex: 0 0 auto;
  margin: 3px 12px 5px;
  background: var(--sb-util-line, rgb(var(--v-theme-on-background), 0.1));
}

.sb-utilities__actions {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.sb-utilities__item {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 36px;
  padding: 0 14px;
  border-radius: 0;
  color: var(--sb-util-color, rgb(var(--v-theme-on-surface), 0.56));
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease;
}

.sb-utilities__item:hover {
  background: var(--sb-util-hover-bg, rgb(var(--v-theme-on-surface), 0.05));
}

.sb-utilities__item:active {
  background: var(--sb-util-active-bg, rgb(var(--v-theme-on-surface), 0.07));
}

.sb-utilities__item:focus-visible {
  outline: 2px solid var(--sb-util-focus, rgb(var(--v-theme-on-surface), 0.7));
  outline-offset: 2px;
}

.sb-utilities__icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  line-height: 1;
}

.sb-utilities__unread {
  position: absolute;
  top: 3px;
  right: 3px;
  width: 5px;
  height: 5px;
  border: 1px solid var(--sb-util-badge-ring, #ffffff);
  background: rgb(var(--v-theme-error));
}

.sb-utilities__label {
  min-width: 0;
  max-width: 200px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.3;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 1;
  transform: translateX(0);
  transition:
    max-width 0.18s ease,
    opacity 0.12s ease 60ms,
    transform 0.12s ease 60ms;
}

.sb-utilities:not(.sb-utilities--expanded) .sb-utilities__item {
  gap: 0;
  min-height: 34px;
  padding-inline: 8px;
  justify-content: center;
}

.sb-utilities--rail:not(.sb-utilities--expanded)::before {
  margin: 3px 8px 5px;
}

.sb-utilities:not(.sb-utilities--expanded) .sb-utilities__label {
  max-width: 0;
  opacity: 0;
  transform: translateX(-4px);
  pointer-events: none;
  transition:
    max-width 0.14s ease,
    opacity 0.08s ease,
    transform 0.08s ease;
}

.sb-utilities--sheet .sb-utilities__item {
  gap: 8px;
  min-height: 46px;
  padding: 0 6px;
  border-radius: 10px;
}

.sb-utilities--sheet .sb-utilities__label {
  font-size: 14px;
}

@media (prefers-reduced-motion: reduce) {
  .sb-utilities__item,
  .sb-utilities__label {
    transition: none;
  }
}
</style>
