import type { Component } from 'vue';
import {
  BookOpen,
  Calendar,
  CalendarClock,
  CalendarHeart,
  ChartColumn,
  ClipboardClock,
  ClipboardList,
  Clock,
  Globe,
  History,
  LayoutDashboard,
  Puzzle,
  Scissors,
  Settings,
  Star,
  Store,
  Tag,
  User,
  Users,
  UsersRound,
} from 'lucide-vue-next';

/**
 * Equivalencias MDI → Lucide para el sidebar.
 *
 * Los módulos siguen declarando su icono como string MDI (`useSidebarModules`),
 * pero el rail y la hoja móvil se dibujan con la misma familia que el dock
 * móvil (Lucide). Las claves sin equivalencia caen al `v-icon` de siempre.
 */
const SIDEBAR_ICONS: Record<string, Component> = {
  'mdi-clipboard-text-outline': ClipboardList,
  'mdi-account-clock-outline': ClipboardClock,
  'mdi-clock-outline': Clock,
  'mdi-account-outline': User,
  'mdi-tag-outline': Tag,
  'mdi-star-outline': Star,
  'mdi-store-outline': Store,
  'mdi-web': Globe,
  'mdi-puzzle-outline': Puzzle,
  'mdi-calendar-cursor': CalendarClock,
  'mdi-book-open-outline': BookOpen,
  'mdi-account-group-outline': Users,
  'mdi-account-multiple-outline': UsersRound,
  'mdi-history': History,
  'mdi-content-cut': Scissors,
  'mdi-chart-box-outline': ChartColumn,
  'mdi-view-dashboard-outline': LayoutDashboard,
  'mdi-calendar-star': CalendarHeart,
  'mdi-calendar-outline': Calendar,
  'mdi-cog-outline': Settings,
};

export function resolveSidebarIcon(icon: string): Component | null {
  return SIDEBAR_ICONS[icon] ?? null;
}
