<template>
  <nav
    class="sb-nav"
    :class="[`sb-nav--${variant}`, { 'sb-nav--expanded': expanded }]"
    aria-label="Navegación de módulos"
  >
    <button
      v-for="item in flatItems"
      :key="item.key"
      type="button"
      class="sb-nav__item"
      :class="{ 'sb-nav__item--active': item.active }"
      :aria-label="item.title"
      :aria-current="item.active ? 'page' : undefined"
      :title="variant === 'rail' && !expanded ? item.title : undefined"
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
  --sb-muted: rgb(var(--v-theme-on-surface), 0.58);
  --sb-ink: rgb(var(--v-theme-on-surface), 0.9);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sb-nav__item {
  all: unset;
  box-sizing: border-box;
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 0 20px;
  border-radius: 10px;
  color: var(--sb-muted);
  cursor: pointer;
  transition: color 0.14s ease;
}

.sb-nav__item::before {
  content: '';
  position: absolute;
  inset: 4px 8px;
  border-radius: 10px;
  background: transparent;
  box-shadow: inset 0 0 0 1px transparent;
  pointer-events: none;
  transition:
    background-color 0.14s ease,
    box-shadow 0.14s ease;
}

.sb-nav__item--active {
  color: rgb(var(--v-theme-on-surface), 0.95);
}

.sb-nav__item--active::before {
  background: rgb(var(--v-theme-primary), 0.1);
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary), 0.14);
}

.sb-nav__item--active .sb-nav__label {
  font-weight: 700;
}

.sb-nav__item:active::before {
  background: rgb(var(--v-theme-on-surface), 0.09);
}

.sb-nav__item:focus-visible {
  outline: 2px solid rgb(var(--v-theme-on-surface), 0.7);
  outline-offset: 2px;
}

.sb-nav__glyph {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  flex: 0 0 24px;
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

/* Rail cerrado: el contenido sigue montado, pero se retrae sin soltar los iconos. */
.sb-nav--rail:not(.sb-nav--expanded) .sb-nav__item {
  gap: 0;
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
  min-height: 52px;
  padding: 0 4px;
  border-radius: 10px;
}

.sb-nav--sheet .sb-nav__item::before {
  inset: 4px 0;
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
