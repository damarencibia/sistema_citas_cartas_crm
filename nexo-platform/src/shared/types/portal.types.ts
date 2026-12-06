/**
 * Configuración de la página pública del tenant (`/:slug` + wizard de reserva).
 * Vive en `tenants.config.portal` (JSON) para no requerir migración por cada
 * ajuste visual; los defaults mantienen el aspecto histórico de la landing.
 */
export type PortalTemplateId = 'esencial' | 'editorial' | 'reservas';

export type PortalFontPair = 'inter' | 'editorial' | 'moderna';

export type PortalSectionId =
  | 'sobre'
  | 'como-funciona'
  | 'servicios'
  | 'galeria'
  | 'equipo'
  | 'contacto';

export interface PortalSectionConfig {
  id: PortalSectionId;
  visible: boolean;
  order: number;
}

export interface PublicPortalConfig {
  template: PortalTemplateId;
  fontPair: PortalFontPair;
  hero: {
    headline: string;
    tagline: string;
    ctaLabel: string;
    /** Foto de portada (bucket `logos`, prefijo del tenant). Vacío = degradado de marca. */
    coverUrl: string;
  };
  sections: PortalSectionConfig[];
  social: {
    instagram: string;
    facebook: string;
    mapsUrl: string;
  };
}

export const PORTAL_SECTION_LABELS: Record<PortalSectionId, string> = {
  sobre: 'Sobre nosotros',
  'como-funciona': '¿Cómo funciona?',
  servicios: 'Servicios',
  galeria: 'Galería',
  equipo: 'Equipo',
  contacto: 'Contacto',
};

export const DEFAULT_PORTAL_CONFIG: PublicPortalConfig = {
  template: 'esencial',
  fontPair: 'inter',
  hero: { headline: '', tagline: '', ctaLabel: '', coverUrl: '' },
  sections: [
    { id: 'sobre', visible: true, order: 0 },
    { id: 'como-funciona', visible: true, order: 1 },
    { id: 'servicios', visible: true, order: 2 },
    { id: 'galeria', visible: true, order: 3 },
    { id: 'equipo', visible: true, order: 4 },
    { id: 'contacto', visible: true, order: 5 },
  ],
  social: { instagram: '', facebook: '', mapsUrl: '' },
};

const TEMPLATE_IDS: PortalTemplateId[] = ['esencial', 'editorial', 'reservas'];
const FONT_PAIRS: PortalFontPair[] = ['inter', 'editorial', 'moderna'];
const SECTION_IDS: PortalSectionId[] = [
  'sobre',
  'como-funciona',
  'servicios',
  'galeria',
  'equipo',
  'contacto',
];

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

/**
 * Normaliza cualquier valor crudo (JSON del tenant) a una config válida,
 * rellenando defaults y descartando claves desconocidas.
 */
export function resolvePortalConfig(raw: unknown): PublicPortalConfig {
  const base = structuredClone(DEFAULT_PORTAL_CONFIG);
  if (!raw || typeof raw !== 'object') return base;

  const source = raw as Record<string, unknown>;

  if (TEMPLATE_IDS.includes(source.template as PortalTemplateId)) {
    base.template = source.template as PortalTemplateId;
  }
  if (FONT_PAIRS.includes(source.fontPair as PortalFontPair)) {
    base.fontPair = source.fontPair as PortalFontPair;
  }

  const hero = asRecord(source.hero);
  if (hero) {
    base.hero.headline = asString(hero.headline);
    base.hero.tagline = asString(hero.tagline);
    base.hero.ctaLabel = asString(hero.ctaLabel);
    base.hero.coverUrl = asString(hero.coverUrl);
  }

  const social = asRecord(source.social);
  if (social) {
    base.social.instagram = asString(social.instagram);
    base.social.facebook = asString(social.facebook);
    base.social.mapsUrl = asString(social.mapsUrl);
  }

  if (Array.isArray(source.sections)) {
    const byId = new Map<PortalSectionId, PortalSectionConfig>();
    for (const item of source.sections) {
      if (!item || typeof item !== 'object') continue;
      const id = (item as PortalSectionConfig).id;
      if (!SECTION_IDS.includes(id)) continue;
      byId.set(id, {
        id,
        visible: (item as PortalSectionConfig).visible !== false,
        order: Number.isFinite((item as PortalSectionConfig).order)
          ? (item as PortalSectionConfig).order
          : base.sections.find((s) => s.id === id)!.order,
      });
    }
    base.sections = base.sections.map((section) => byId.get(section.id) ?? section);
  }

  return base;
}

export function orderedPortalSections(config: PublicPortalConfig): PortalSectionConfig[] {
  return [...config.sections].filter((s) => s.visible).sort((a, b) => a.order - b.order);
}
