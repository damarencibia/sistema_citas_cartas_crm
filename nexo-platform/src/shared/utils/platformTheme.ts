/**
 * Colores de la consola de plataforma (Modo Dios).
 * Se persisten en `public.users.ui_preferences` y se aplican con
 * `applyTenantTheme` (mismo mecanismo que la marca del tenant).
 */

export interface PlatformColors {
  primary: string;
  secondary: string;
}

export const DEFAULT_PLATFORM_COLORS: PlatformColors = {
  primary: '#FC4C13',
  secondary: '#808080',
};

export interface PlatformColorPreset extends PlatformColors {
  name: string;
}

export const PLATFORM_COLOR_PRESETS: PlatformColorPreset[] = [
  { name: 'Nexo', primary: '#FC4C13', secondary: '#808080' },
  { name: 'Océano', primary: '#2563EB', secondary: '#64748B' },
  { name: 'Violeta', primary: '#7C3AED', secondary: '#7F7D8F' },
  { name: 'Esmeralda', primary: '#059669', secondary: '#737373' },
  { name: 'Ámbar', primary: '#D97706', secondary: '#78716C' },
  { name: 'Carmesí', primary: '#DC2626', secondary: '#8A8A8A' },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

export function normalizeHexColor(value: string): string {
  return value.trim().toUpperCase();
}

/**
 * Extrae colores válidos desde `ui_preferences` (jsonb).
 * Devuelve null si no hay ambos colores válidos.
 */
export function resolvePlatformColors(prefs: unknown): PlatformColors | null {
  if (!prefs || typeof prefs !== 'object') return null;

  const record = prefs as Record<string, unknown>;
  const primary = record.primary;
  const secondary = record.secondary;

  if (!isValidHexColor(primary) || !isValidHexColor(secondary)) return null;

  return {
    primary: normalizeHexColor(primary),
    secondary: normalizeHexColor(secondary),
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex);
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Ratio de contraste WCAG entre dos colores hex (#RRGGBB). */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}
