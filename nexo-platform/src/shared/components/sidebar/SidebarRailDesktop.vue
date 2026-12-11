<template>
  <aside
    ref="rootEl"
    class="sb-rail"
    :style="{ '--sb-brand': tenantPrimary }"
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
        <v-tooltip
          location="right"
          :offset="12"
          :open-delay="120"
          :close-delay="80"
          :disabled="expanded"
          :text="brandTooltip"
        >
          <template #activator="{ props: tooltipProps }">
            <button
              v-bind="tooltipProps"
              type="button"
              class="sb-rail__brand"
              :aria-label="`${tenantName} — Inicio`"
              @click="emit('navigate', '/')"
            >
              <span class="sb-rail__avatar">
                <img
                  v-if="tenantLogo"
                  :src="tenantLogo"
                  :alt="tenantName"
                  class="sb-rail__avatar-img"
                >
                <span v-else class="sb-rail__avatar-initial">{{ tenantInitial }}</span>
                <span
                  v-if="isTenantActive"
                  class="sb-rail__avatar-dot"
                  aria-hidden="true"
                />
              </span>
              <span class="sb-rail__brand-copy" :aria-hidden="!expanded">
                <span class="sb-rail__brand-name">{{ tenantName }}</span>
                <span class="sb-rail__brand-meta">
                  <span class="sb-rail__brand-role">{{ roleLabel }}</span>
                  <span v-if="tenantSlug" class="sb-rail__brand-slug">@{{ tenantSlug }}</span>
                </span>
              </span>
            </button>
          </template>
        </v-tooltip>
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
          :hide-shared-actions="hideSharedActions"
          @navigate="emit('navigate', $event)"
          @toggle-theme="emit('toggle-theme')"
          @logout="emit('logout')"
        />

        <div v-if="workspaceStore.canSwitch" class="sb-rail__mode">
          <SidebarModeSwitch :collapsed="!expanded" @change="emit('change-mode', $event)" />
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';
import { useSidebarNav } from '@/shared/composables/useSidebarNav';
import { useSidebarIdentity } from './useSidebarIdentity';
import type { WorkspaceMode } from '@/shared/stores/workspace.store';
import SidebarNavList from './SidebarNavList.vue';
import SidebarModeSwitch from './SidebarModeSwitch.vue';
import SidebarUtilities from './SidebarUtilities.vue';

withDefaults(
  defineProps<{
    /** La navbar superior ya agrupa tema, cuenta y logout en escritorio. */
    hideSharedActions?: boolean;
  }>(),
  { hideSharedActions: false },
);

const emit = defineEmits<{
  navigate: [to: string];
  'toggle-theme': [];
  logout: [];
  'change-mode': [mode: WorkspaceMode];
}>();

const workspaceStore = useWorkspaceStore();
const { modules, activeModuleKey, isActiveOption } = useSidebarNav();

const rootEl = ref<HTMLElement | null>(null);
const bodyEl = ref<HTMLElement | null>(null);
const hovered = ref(false);

// Entrada más pausada que antes (80ms): perdona pases rápidos sobre el borde
// y da ventana al tooltip en colapsado. Salida 250ms: menos flicker en diagonal.
const HOVER_EXPAND_DELAY_MS = 200;
const HOVER_COLLAPSE_DELAY_MS = 250;
let enterTimer: ReturnType<typeof setTimeout> | null = null;
let leaveTimer: ReturnType<typeof setTimeout> | null = null;
let anchorTimer: ReturnType<typeof setTimeout> | null = null;

const expanded = computed(() => hovered.value);

const {
  tenantName,
  tenantInitial,
  tenantLogo,
  tenantSlug,
  isTenantActive,
  roleLabel,
  tenantPrimary,
} = useSidebarIdentity();

const brandTooltip = computed(() =>
  tenantSlug.value
    ? `${tenantName.value} · ${roleLabel.value} · @${tenantSlug.value}`
    : `${tenantName.value} · ${roleLabel.value}`,
);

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
  return bodyEl.value?.querySelector<HTMLElement>('.sb-nav__item--active') ?? null;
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
  enterTimer = setTimeout(expand, HOVER_EXPAND_DELAY_MS);
}

function scheduleCollapse() {
  clearTimers();
  leaveTimer = setTimeout(() => {
    hovered.value = false;
  }, HOVER_COLLAPSE_DELAY_MS);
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
  /* Fondo blanco sólido, igual que el calendario y el panel lateral de agenda,
     en modo claro y oscuro. La marca se inyecta por la variable --sb-brand. */
  --sb-surface: rgb(var(--v-theme-background));
  --sb-brand: #FC4C13;
  --sb-text: rgb(var(--v-theme-on-background), 0.92);
  --sb-text-dim: rgb(var(--v-theme-on-background), 0.56);
  --sb-line: rgb(var(--v-theme-on-background), 0.12);
  --sb-hover: rgb(var(--v-theme-on-background), 0.08);

  /* Tokens consumidos por los componentes hijos (con fallback al tema). */
  --sb-nav-muted: rgb(var(--v-theme-on-background), 0.64);
  --sb-nav-ink: rgb(var(--v-theme-on-background), 0.96);
  --sb-nav-focus: rgb(var(--v-theme-on-background), 0.8);
  --sb-nav-hover-bg: var(--sb-hover);
  --sb-nav-active-bg: color-mix(in srgb, var(--sb-brand) 10%, transparent);
  --sb-nav-active-ring: var(--sb-brand);
  --sb-nav-active-ink: var(--sb-brand);
  --sb-glyph-color: rgb(var(--v-theme-on-background), 0.62);
  --sb-glyph-active: var(--sb-brand);
  --sb-util-color: rgb(var(--v-theme-on-background), 0.6);
  --sb-util-hover-bg: var(--sb-hover);
  --sb-util-active-bg: rgb(var(--v-theme-on-background), 0.12);
  --sb-util-focus: rgb(var(--v-theme-on-background), 0.8);
  --sb-util-badge-ring: rgb(var(--v-theme-background));
  --sb-mode-track: rgb(var(--v-theme-on-background), 0.06);
  --sb-mode-track-ring: rgb(var(--v-theme-on-background), 0.08);
  --sb-mode-text: rgb(var(--v-theme-on-background), 0.45);
  --sb-mode-text-hover: rgb(var(--v-theme-on-background), 0.7);
  --sb-mode-text-active: var(--sb-brand);
  --sb-mode-focus: rgb(var(--v-theme-on-background), 0.8);

  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 990;
  width: var(--sb-collapsed-width, 56px);
  overflow: hidden;
  /* Única delimitación del perímetro: línea fina (sin lado izquierdo, va al borde). */
  border: 1px solid var(--sb-line);
  border-left: none;
  border-radius: 0;
  background: var(--sb-surface);
  transition: width 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.sb-rail--expanded {
  width: var(--sb-expanded-width, 280px);
}

.sb-rail__inner {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: var(--sb-collapsed-width, 56px);
  height: 100%;
}

.sb-rail__header {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  min-height: 58px;
  padding: 10px;
  border-bottom: 1px solid var(--sb-line);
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
  outline: 2px solid var(--sb-nav-focus);
  outline-offset: 2px;
  border-radius: 12px;
}

/* Siempre visible: en colapsado muestra el mini icono de modo; al expandir, el pill. */
.sb-rail__mode {
  display: flex;
  flex-shrink: 0;
  justify-content: center;
  padding: 6px 10px 10px;
}

.sb-rail__avatar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  overflow: visible;
  border: 1px solid color-mix(in srgb, var(--sb-brand) 40%, transparent);
  border-radius: 11px;
  background:
    linear-gradient(
      160deg,
      color-mix(in srgb, var(--sb-brand) 24%, transparent),
      color-mix(in srgb, var(--sb-brand) 10%, transparent)
    );
  box-shadow: inset 0 1px 0 rgb(255, 255, 255, 0.12);
  color: var(--sb-brand);
}

.sb-rail__avatar-img {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}

.sb-rail__avatar-initial {
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
}

.sb-rail__avatar-dot {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 9px;
  height: 9px;
  border: 2px solid var(--sb-surface);
  border-radius: 50%;
  background: rgb(var(--v-theme-success));
}

.sb-rail__brand-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  max-width: 200px;
  overflow: hidden;
  opacity: 1;
  transform: translateX(0);
  transition:
    max-width 0.18s ease,
    opacity 0.12s ease 60ms,
    transform 0.12s ease 60ms;
}

.sb-rail--collapsed .sb-rail__header {
  justify-content: center;
  padding-inline: 10px;
}

.sb-rail--collapsed .sb-rail__brand {
  flex: 0 0 auto;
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
  color: var(--sb-text);
}

.sb-rail__brand-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.sb-rail__brand-role {
  flex: 0 0 auto;
  padding: 2px 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--sb-brand) 14%, transparent);
  color: var(--sb-brand);
  font-size: 8px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
}

.sb-rail__brand-slug {
  min-width: 0;
  overflow: hidden;
  font-size: 10px;
  line-height: 1.2;
  font-weight: 600;
  color: var(--sb-text-dim);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sb-rail__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  /* Lista única continua: módulos, utilities y switch en el mismo scroll. */
  padding: 8px 0 0;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;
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
