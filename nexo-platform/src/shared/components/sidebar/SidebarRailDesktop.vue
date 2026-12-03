<template>
  <aside
    ref="rootEl"
    class="sb-rail"
    :class="{
      'sb-rail--expanded': expanded,
      'sb-rail--collapsed': !expanded,
    }"
    @mouseenter="onEnter"
    @mouseleave="onLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @keydown.esc.prevent="collapse"
  >
    <div class="sb-rail__inner">
      <div class="sb-rail__header">
        <button type="button" class="sb-rail__brand" @click="emit('navigate', '/')">
          <span class="sb-rail__brand-avatar">{{ tenantInitial }}</span>
          <span class="sb-rail__brand-copy" :aria-hidden="!expanded">
            <span class="sb-rail__brand-name">{{ tenantStore.tenant?.name || 'Nexo' }}</span>
            <span class="sb-rail__brand-role">{{ authStore.userRole || 'Nexo' }}</span>
          </span>
        </button>
      </div>

      <div ref="bodyEl" class="sb-rail__body">
        <SidebarNavList
          :modules="modules"
          :expanded="expanded"
          :active-module-key="activeModuleKey"
          :is-active-option="isActiveOption"
          @navigate="emit('navigate', $event)"
        />

        <SidebarUtilities
          :expanded="expanded"
          @navigate="emit('navigate', $event)"
          @toggle-theme="emit('toggle-theme')"
          @logout="emit('logout')"
        />
      </div>

      <footer
        v-if="workspaceStore.canSwitch"
        class="sb-rail__mode"
        :class="{ 'sb-rail__mode--visible': expanded }"
      >
        <SidebarModeSwitch @change="emit('change-mode', $event)" />
      </footer>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import { useSidebarNav } from '@/shared/composables/useSidebarNav';
import type { WorkspaceMode } from '@/shared/stores/workspace.store';
import SidebarNavList from './SidebarNavList.vue';
import SidebarModeSwitch from './SidebarModeSwitch.vue';
import SidebarUtilities from './SidebarUtilities.vue';

const emit = defineEmits<{
  navigate: [to: string];
  'toggle-theme': [];
  logout: [];
  'change-mode': [mode: WorkspaceMode];
}>();

const authStore = useAuthStore();
const tenantStore = useTenantStore();
const workspaceStore = useWorkspaceStore();
const { modules, activeModuleKey, isActiveOption } = useSidebarNav();

const rootEl = ref<HTMLElement | null>(null);
const bodyEl = ref<HTMLElement | null>(null);
const hovered = ref(false);
let enterTimer: ReturnType<typeof setTimeout> | null = null;
let leaveTimer: ReturnType<typeof setTimeout> | null = null;
let anchorTimer: ReturnType<typeof setTimeout> | null = null;

const expanded = computed(() => hovered.value);

const tenantInitial = computed(() => {
  const name = tenantStore.tenant?.name?.trim();
  return name ? name.charAt(0).toUpperCase() : 'N';
});

function clearTimers() {
  if (enterTimer) clearTimeout(enterTimer);
  if (leaveTimer) clearTimeout(leaveTimer);
  enterTimer = null;
  leaveTimer = null;
}

function clearAnchorTimer() {
  if (anchorTimer) clearTimeout(anchorTimer);
  anchorTimer = null;
}

function activeNavItem(): HTMLElement | null {
  return (
    bodyEl.value?.querySelector<HTMLElement>('.sb-nav__item--active') ??
    null
  );
}

watch(
  expanded,
  async () => {
    const scroller = bodyEl.value;
    if (!scroller) return;

    const scrollerRect = scroller.getBoundingClientRect();
    const active = activeNavItem();
    const activeRect = active?.getBoundingClientRect() ?? null;
    const isVisible = activeRect
      ? activeRect.bottom > scrollerRect.top && activeRect.top < scrollerRect.bottom
      : false;
    const anchorOffset = activeRect && isVisible ? activeRect.top - scrollerRect.top : null;
    const previousScrollTop = scroller.scrollTop;

    await nextTick();

    if (anchorOffset === null) {
      scroller.scrollTop = previousScrollTop;
      return;
    }

    const alignActive = () => {
      const nextActive = activeNavItem();
      if (!nextActive) return;
      const nextRect = nextActive.getBoundingClientRect();
      const nextScrollerRect = scroller.getBoundingClientRect();
      scroller.scrollTop += nextRect.top - nextScrollerRect.top - anchorOffset;
    };

    alignActive();
    clearAnchorTimer();
    anchorTimer = setTimeout(alignActive, 280);
  },
  { flush: 'pre' },
);

function expand() {
  clearTimers();
  hovered.value = true;
}

function collapse() {
  clearTimers();
  hovered.value = false;
}

function onEnter() {
  clearTimers();
  enterTimer = setTimeout(expand, 80);
}

function scheduleCollapse() {
  clearTimers();
  leaveTimer = setTimeout(() => {
    hovered.value = false;
  }, 180);
}

function onLeave() {
  scheduleCollapse();
}

function onFocusIn() {
  expand();
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (next && rootEl.value?.contains(next)) return;
  scheduleCollapse();
}

onBeforeUnmount(() => {
  clearTimers();
  clearAnchorTimer();
});
</script>

<style scoped>
.sb-rail {
  --sb-inner-width: 288px;
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 990;
  width: 64px;
  overflow: hidden;
  background: rgba(var(--v-theme-surface), 0.94);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 0 0 rgb(0, 0, 0, 0);
  transition:
    width 0.2s cubic-bezier(0.2, 0.8, 0.2, 1),
    box-shadow 0.2s ease;
}

.sb-rail--expanded {
  width: var(--sb-inner-width);
  box-shadow: 12px 0 36px rgb(0, 0, 0, 0.08);
}

.sb-rail__inner {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 64px;
  height: 100%;
}

.sb-rail__header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  min-height: 56px;
  padding: 0 12px 0 16px;
}

.sb-rail__brand {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1 1 auto;
  min-width: 0;
  cursor: pointer;
}

.sb-rail__brand:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: -2px;
}

.sb-rail__mode {
  position: relative;
  display: flex;
  flex-shrink: 0;
  justify-content: center;
  max-height: 0;
  padding: 0 12px;
  overflow: hidden;
  opacity: 0;
  transform: translateY(6px);
  visibility: hidden;
  pointer-events: none;
  transition:
    max-height 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    padding 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.18s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s linear 0.24s;
}

.sb-rail__mode::before {
  content: '';
  position: absolute;
  top: 0;
  left: 20px;
  right: 20px;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    rgb(var(--v-theme-on-surface), 0.09),
    transparent
  );
  pointer-events: none;
}

.sb-rail__mode--visible {
  max-height: 96px;
  padding: 14px 12px 16px;
  opacity: 1;
  transform: translateY(0);
  visibility: visible;
  pointer-events: auto;
  transition:
    max-height 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    padding 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.18s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s;
}

.sb-rail__brand-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  border: 1px solid rgb(var(--v-theme-primary), 0.18);
  border-radius: 10px;
  background: rgb(var(--v-theme-primary), 0.08);
  color: rgb(var(--v-theme-primary));
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
}

.sb-rail__brand-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  max-width: 210px;
  overflow: hidden;
  opacity: 1;
  transform: translateX(0);
  transition:
    max-width 0.18s ease,
    opacity 0.12s ease 60ms,
    transform 0.12s ease 60ms;
}

.sb-rail--collapsed .sb-rail__brand {
  gap: 0;
}

.sb-rail--collapsed .sb-rail__brand-copy {
  max-width: 0;
  opacity: 0;
  transform: translateX(-4px);
  pointer-events: none;
  transition:
    max-width 0.14s ease,
    opacity 0.08s ease,
    transform 0.08s ease;
}

.sb-rail__brand-name {
  overflow: hidden;
  font-size: 13px;
  line-height: 1.2;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--v-theme-on-surface), 0.9);
}

.sb-rail__brand-role {
  font-size: 9px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.42);
}

.sb-rail__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  padding: 12px 0;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;
}

.sb-rail__body .sb-utilities {
  margin-top: 2px;
}

.sb-rail__body::-webkit-scrollbar {
  display: none;
}

@media (prefers-reduced-motion: reduce) {
  .sb-rail,
  .sb-rail__brand-copy,
  .sb-rail__mode {
    transition: none;
  }
}
</style>
