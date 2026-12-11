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
        <!-- Grupo expandible (p. ej. Configuración) -->
        <button
          v-if="item.group"
          v-bind="tooltipProps"
          type="button"
          class="sb-nav__item sb-nav__group"
          :class="{ 'sb-nav__item--active': item.active, 'sb-nav__group--open': isGroupOpen(item.key) }"
          :aria-label="item.title"
          :aria-expanded="isGroupOpen(item.key)"
          @click="toggleGroup(item.key)"
        >
          <span class="sb-nav__glyph">
            <SidebarGlyph
              :icon="item.icon"
              :size="variant === 'sheet' ? 20 : 18"
              :active="item.active"
            />
          </span>
          <span class="sb-nav__label">{{ item.title }}</span>
          <span class="sb-nav__group-arrow">
            <v-icon size="14" aria-hidden="true">
              mdi-chevron-right
            </v-icon>
          </span>
        </button>

        <!-- Ítem suelto (sin submódulos) -->
        <button
          v-else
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
          <span class="sb-nav__label">{{ item.title }}</span>
        </button>

        <!-- Submódulos del grupo abierto -->
        <transition name="sb-nav-sub">
          <div
            v-if="item.group && isGroupOpen(item.key)"
            class="sb-nav__sub"
          >
            <button
              v-for="sub in item.subs"
              :key="sub.to"
              type="button"
              class="sb-nav__item sb-nav__sub__item"
              :class="{ 'sb-nav__item--active': isSubActive(sub) }"
              :aria-label="sub.title"
              :aria-current="isSubActive(sub) ? 'page' : undefined"
              @click="emit('navigate', sub.to)"
            >
              <span class="sb-nav__glyph sb-nav__sub__glyph">
                <SidebarGlyph
                  :icon="sub.icon"
                  :size="variant === 'sheet' ? 18 : 16"
                  :active="isSubActive(sub)"
                />
              </span>
              <span class="sb-nav__label sb-nav__sub__label">{{ sub.title }}</span>
            </button>
          </div>
        </transition>
      </template>
    </v-tooltip>
  </nav>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import SidebarGlyph from './SidebarGlyph.vue';
import type { SidebarModule, SidebarOption } from '@/shared/composables/useSidebarModules';

interface FlatNavItem {
  key: string;
  title: string;
  icon: string;
  to: string;
  active: boolean;
  /** Cuando tiene subs, es un grupo (p. ej. Configuración). */
  group?: boolean;
  subs?: SidebarOption[];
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

/** Claves de grupos abiertos (acordeón). */
const openGroups = ref<Set<string>>(new Set());

function isGroupOpen(key: string): boolean {
  return openGroups.value.has(key);
}

function toggleGroup(key: string) {
  if (openGroups.value.has(key)) {
    openGroups.value.delete(key);
  } else {
    openGroups.value.add(key);
  }
}

function isSubActive(sub: SidebarOption): boolean {
  return props.isActiveOption(sub);
}

/**
 * Plana los módulos. Los módulos con opciones se convierten en un grupo
 * expandible cuya clave es la clave del módulo; sus submódulos se muestran
 * solo cuando el grupo está abierto.
 */
const flatItems = computed<FlatNavItem[]>(() =>
  props.modules.map((module) => {
    if (!module.options.length) {
      return {
        key: module.key,
        title: module.title,
        icon: module.icon,
        to: module.to,
        active: module.key === props.activeModuleKey,
      };
    }

    return {
      key: module.key,
      title: module.title,
      icon: module.icon,
      to: module.to,
      active: module.options.some((o) => props.isActiveOption(o)),
      group: true,
      subs: module.options,
    };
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
  line-height: 1.3;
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
  border-radius: 8px;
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
  line-height: 1;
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

/* Grupo: padre con flecha */
.sb-nav__group {
  gap: 9px;
  justify-content: space-between;
  align-items: center;
  font-weight: 700;
}

.sb-nav__group .sb-nav__label {
  max-width: none;
}

.sb-nav__group-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  line-height: 1;
  font-size: 12px;
  transform-origin: center;
  transition: transform 0.2s ease;
}

.sb-nav__group--open .sb-nav__group-arrow {
  transform: rotate(90deg);
}

/* Submódulos: indentados bajo el grupo */
.sb-nav__sub {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding-left: 8px;
  border-left: 2px solid transparent;
}

.sb-nav__sub__item {
  gap: 6px;
  min-height: 34px;
  padding-inline: 34px 14px;
  font-weight: 600;
  font-size: 11.5px;
  opacity: 0.95;
}

.sb-nav__sub__glyph {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  font-size: 16px;
}

.sb-nav__sub__label {
  max-width: 190px;
  font-size: 11.5px;
  font-weight: 600;
}

/* Rail cerrado: se centra el icono, se oculta texto. */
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

/* Rail cerrado: ocultar el chevron del grupo para que quede alineado
   con los demás botones (solo icono centrado). */
.sb-nav--rail:not(.sb-nav--expanded) .sb-nav__group-arrow {
  display: none;
}

/* En rail cerrado, los submódulos se ocultan (no tiene sentido mostrar lista). */
.sb-nav--rail:not(.sb-nav--expanded) .sb-nav__sub {
  display: none;
}

.sb-nav--sheet .sb-nav__item {
  gap: 8px;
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
  .sb-nav__label,
  .sb-nav__group-arrow {
    transition: none;
  }
}

.sb-nav-sub-enter-from,
.sb-nav-sub-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
.sb-nav-sub-enter-active,
.sb-nav-sub-leave-active {
  transition: all 0.2s ease;
}
</style>
