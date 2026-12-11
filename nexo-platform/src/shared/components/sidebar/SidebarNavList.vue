<template>
  <nav
    class="sb-nav"
    :class="[`sb-nav--${variant}`, { 'sb-nav--expanded': expanded }]"
    aria-label="Navegación de módulos"
  >
    <v-tooltip
      v-for="item in flatItems"
      :key="item.key"
      location="right"
      :offset="12"
      :open-delay="120"
      :close-delay="80"
      :disabled="variant === 'sheet' || expanded"
      :text="item.title"
    >
      <template #activator="{ props: tooltipProps }">
        <button
          v-bind="tooltipProps"
          type="button"
          class="sb-nav__item"
          :class="{ 'sb-nav__item--active': item.active }"
          :aria-label="item.title"
          :aria-current="item.active ? 'page' : undefined"
          @click="emit('navigate', item.to)"
        >
          <span class="sb-nav__glyph">
            <SidebarGlyph
              :icon="item.icon"
              :size="variant === 'sheet' ? 20 : 18"
              :active="item.active"
            />
          </span>
          <span class="sb-nav__label" :aria-hidden="!expanded">{{ item.title }}</span>
        </button>
      </template>
    </v-tooltip>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import SidebarGlyph from './SidebarGlyph.vue';
import type { SidebarModule, SidebarOption } from '@/shared/composables/useSidebarModules';

interface FlatNavItem {
  key: string;
  title: string;
  icon: string;
  to: string;
  active: boolean;
}

const props = withDefaults(
  defineProps<{
    modules: SidebarModule[];
    expanded: boolean;
    activeModuleKey: string;
    isActiveOption: (option: SidebarOption) => boolean;
    variant?: 'rail' | 'sheet';
  }>(),
  { variant: 'rail' },
);

const emit = defineEmits<{
  navigate: [to: string];
}>();

/**
 * Lista única: los módulos con subopciones se aplanan al mismo nivel que el resto,
 * conservando el orden lógico definido en `useSidebarModules`.
 */
const flatItems = computed<FlatNavItem[]>(() =>
  props.modules.flatMap((module) => {
    if (!module.options.length) {
      return [
        {
          key: module.key,
          title: module.title,
          icon: module.icon,
          to: module.to,
          active: module.key === props.activeModuleKey,
        },
      ];
    }

    return module.options.map((option) => ({
      key: `${module.key}:${option.title}`,
      title: option.title,
      icon: option.icon,
      to: option.to,
      active: props.isActiveOption(option),
    }));
  }),
);
</script>

<style scoped>
.sb-nav {
  --sb-muted: var(--sb-nav-muted, rgb(var(--v-theme-on-surface), 0.58));
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.sb-nav__item {
  all: unset;
  box-sizing: border-box;
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 36px;
  padding: 0 14px;
  border-radius: 0;
  color: var(--sb-muted);
  cursor: pointer;
  transition: color 0.14s ease;
}

.sb-nav__item::before {
  content: '';
  position: absolute;
  inset: 2px 6px;
  border-radius: 8px;
  background: transparent;
  box-shadow: inset 0 0 0 1px transparent;
  pointer-events: none;
  transition:
    background-color 0.14s ease,
    box-shadow 0.14s ease;
}

.sb-nav__item:hover::before {
  background: var(--sb-nav-hover-bg, rgb(var(--v-theme-on-surface), 0.05));
}

.sb-nav__item--active {
  color: var(
    --sb-nav-active-ink,
    var(--sb-brand)
  );
}

.sb-nav__item--active::before {
  background: var(--sb-nav-active-bg, color-mix(in srgb, var(--sb-brand) 10%, transparent));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sb-brand) 45%, transparent);
}

.sb-nav__item--active .sb-nav__label {
  font-weight: 700;
}

.sb-nav__item:active::before {
  background: rgb(var(--v-theme-on-surface), 0.09);
}

.sb-nav__item:focus-visible {
  outline: 2px solid var(--sb-nav-focus, rgb(var(--v-theme-on-surface), 0.7));
  outline-offset: 2px;
}

.sb-nav__glyph {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
}

.sb-nav__label {
  position: relative;
  z-index: 1;
  min-width: 0;
  max-width: 220px;
  flex: 1 1 auto;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.3;
  font-weight: 600;
  letter-spacing: 0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 1;
  transform: translateX(0);
  transition:
    max-width 0.18s ease,
    opacity 0.12s ease 60ms,
    transform 0.12s ease 60ms;
}

/* Rail cerrado: el contenido sigue montado, pero se retrae sin soltar los iconos.
   El icono va centrado en el botón (mismo centro que marca y demás botones). */
.sb-nav--rail:not(.sb-nav--expanded) .sb-nav__item {
  gap: 0;
  min-height: 34px;
  padding-inline: 8px;
  justify-content: center;
}

.sb-nav--rail:not(.sb-nav--expanded) .sb-nav__label {
  max-width: 0;
  opacity: 0;
  transform: translateX(-4px);
  pointer-events: none;
  transition:
    max-width 0.14s ease,
    opacity 0.08s ease,
    transform 0.08s ease;
}

.sb-nav--sheet .sb-nav__item {
  gap: 10px;
  min-height: 46px;
  padding: 0 6px;
  border-radius: 10px;
}

.sb-nav--sheet .sb-nav__item::before {
  inset: 3px 0;
}

.sb-nav--sheet .sb-nav__label {
  font-size: 14px;
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  .sb-nav__item,
  .sb-nav__item::before,
  .sb-nav__label {
    transition: none;
  }
}
</style>
