<template>
  <div
    class="nx-landing portal-page"
    :class="[`portal-font-${config.fontPair}`, { 'portal-landing--preview': isPreview }]"
  >
    <!-- Cargando -->
    <div v-if="!isPreview && loading" class="portal-state">
      <span class="portal-spinner" aria-hidden="true" />
      <p class="portal-state__text">Cargando…</p>
    </div>

    <!-- Negocio no encontrado -->
    <div v-else-if="!isPreview && notFound" class="portal-state">
      <p class="nx-eyebrow">Portal</p>
      <h1 class="nx-title">Negocio no encontrado</h1>
      <p class="nx-lead">Verifica la dirección o contacta al negocio.</p>
    </div>

    <template v-else-if="data">
      <!-- ── Hero (sin navbar) ─────────────────────────────────────────── -->
      <header id="inicio" class="portal-hero">
        <div class="nx-container portal-hero__grid">
          <div class="portal-hero__copy">
            <p class="nx-eyebrow reveal">{{ heroEyebrow }}</p>

            <div v-if="showBrandRow" class="portal-brand reveal reveal-delay-1">
              <span class="portal-brand__mark">
                <img
                  v-if="tenant?.logo_url"
                  :src="tenant.logo_url"
                  :alt="tenant?.name"
                  class="nx-mono"
                >
                <span v-else>{{ (tenant?.name || 'N')[0] }}</span>
              </span>
              <span v-if="showBrandName" class="portal-brand__name">
                {{ tenant?.name }}
              </span>
            </div>

            <h1 class="nx-display nx-title--hero portal-hero__title reveal reveal-delay-2">
              {{ heroHeadline }}
            </h1>

            <p v-if="heroTagline" class="nx-lead portal-hero__lead reveal reveal-delay-2">
              {{ heroTagline }}
            </p>

            <div class="portal-hero__actions reveal reveal-delay-3">
              <router-link v-if="hasBooking" :to="`/${slug}/booking`" class="nx-btn nx-btn--dark">
                {{ ctaLabel }}
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 12h14M13 6l6 6-6 6"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </router-link>
              <a
                v-if="data.whatsappLink"
                :href="data.whatsappLink"
                target="_blank"
                rel="noopener"
                class="nx-btn nx-btn--ghost"
              >
                Escríbenos
              </a>
              <router-link
                v-else-if="hasCrm"
                :to="`/${slug}/portal`"
                class="nx-btn nx-btn--ghost"
              >
                Mi portal
              </router-link>
            </div>

            <div v-if="heroStats.length" class="portal-hero__stats reveal reveal-delay-4">
              <div v-for="stat in heroStats" :key="stat.label" class="portal-hero__stat">
                <span class="portal-hero__stat-value">{{ stat.value }}</span>
                <span class="portal-hero__stat-label">{{ stat.label }}</span>
              </div>
            </div>
          </div>

          <div class="portal-hero__media reveal reveal-delay-2">
            <figure class="portal-hero__figure">
              <img
                v-if="coverUrl"
                :src="coverUrl"
                alt=""
                class="portal-hero__cover nx-mono"
              >
              <svg
                v-else
                class="portal-hero__scene"
                viewBox="0 0 640 460"
                preserveAspectRatio="xMidYMid slice"
                role="img"
                aria-label="Paisaje de montañas en blanco y negro"
              >
                <defs>
                  <linearGradient
                    id="portal-sky"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stop-color="#f4f4f4" />
                    <stop offset="100%" stop-color="#e9e9e9" />
                  </linearGradient>
                  <linearGradient
                    id="portal-far"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stop-color="#e2e2e2" />
                    <stop offset="100%" stop-color="#cfcfcf" />
                  </linearGradient>
                  <linearGradient
                    id="portal-mid"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stop-color="#a9a9a9" />
                    <stop offset="100%" stop-color="#8d8d8d" />
                  </linearGradient>
                  <linearGradient
                    id="portal-front"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stop-color="#4b4b4b" />
                    <stop offset="100%" stop-color="#1d1d1d" />
                  </linearGradient>
                </defs>

                <rect width="640" height="460" fill="url(#portal-sky)" />
                <circle
                  cx="486"
                  cy="108"
                  r="46"
                  fill="#ffffff"
                  opacity="0.85"
                />
                <path
                  d="M0 250 L90 176 L150 214 L232 150 L320 226 L400 168 L470 210 L560 158 L640 222 L640 460 L0 460 Z"
                  fill="url(#portal-far)"
                />
                <path
                  d="M0 320 L110 236 L196 300 L286 224 L372 306 L470 244 L556 312 L640 258 L640 460 L0 460 Z"
                  fill="url(#portal-mid)"
                  opacity="0.94"
                />
                <path
                  d="M0 396 L120 322 L214 384 L320 300 L430 388 L524 330 L640 402 L640 460 L0 460 Z"
                  fill="url(#portal-front)"
                />
                <rect
                  x="0"
                  y="300"
                  width="640"
                  height="46"
                  fill="#ffffff"
                  opacity="0.18"
                />
                <rect
                  x="0"
                  y="358"
                  width="640"
                  height="30"
                  fill="#ffffff"
                  opacity="0.12"
                />
              </svg>

              <figcaption class="portal-hero__caption">
                <span class="portal-hero__caption-dot" aria-hidden="true" />
                {{ tenant?.address || 'Hecho para negocios que crecen' }}
              </figcaption>
            </figure>
          </div>
        </div>
      </header>

      <!-- ── Secciones configuradas ────────────────────────────────────── -->
      <template v-for="sec in orderedSections" :key="sec.id">
        <!-- Sobre nosotros -->
        <section
          v-if="sec.id === 'sobre' && tenant?.description"
          id="sobre"
          class="nx-section"
        >
          <div class="nx-container portal-about">
            <div class="portal-about__copy reveal">
              <p class="nx-eyebrow">Sobre nosotros</p>
              <p class="portal-about__statement">
                <span class="portal-about__lead">{{ aboutLead }}</span><template v-if="aboutRest">{{ aboutRest }}</template>
              </p>
              <div class="portal-about__sign">
                <span class="portal-about__rule" />
                <span>{{ tenant?.name }}</span>
              </div>
            </div>

            <div class="portal-about__aside reveal reveal-delay-2">
              <div class="portal-about__logo">
                <img
                  v-if="tenant?.logo_url"
                  :src="tenant.logo_url"
                  :alt="tenant?.name"
                  class="nx-mono"
                >
                <span v-else>{{ (tenant?.name || 'N')[0] }}</span>
              </div>

              <div v-if="stats.length" class="portal-about__stats about-stats">
                <div
                  v-for="stat in stats"
                  :key="stat.label"
                  class="portal-about__stat"
                >
                  <span class="portal-about__stat-label">{{ stat.label }}</span>
                  <span class="portal-about__stat-value">
                    {{ stat.count != null ? (counts[stat.label] ?? 0) : stat.value }}
                    <small v-if="stat.unit">{{ stat.unit }}</small>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Cómo funciona -->
        <section
          v-else-if="sec.id === 'como-funciona' && hasBooking"
          class="nx-section nx-section--soft"
        >
          <div class="nx-container">
            <div class="portal-head reveal">
              <p class="nx-eyebrow">El proceso</p>
              <h2 class="nx-title">¿Cómo funciona?</h2>
              <p class="nx-lead">Reserva tu cita en menos de un minuto.</p>
            </div>

            <div class="nx-grid-3 portal-steps">
              <article
                v-for="(step, i) in steps"
                :key="step.title"
                class="nx-card portal-step reveal"
                :class="`reveal-delay-${i + 1}`"
              >
                <span class="nx-eyebrow">Paso {{ String(i + 1).padStart(2, '0') }}</span>
                <h3 class="portal-step__title">{{ step.title }}</h3>
                <p class="portal-step__text">{{ step.text }}</p>
              </article>
            </div>
          </div>
        </section>

        <!-- Servicios -->
        <section
          v-else-if="sec.id === 'servicios' && hasBooking && data.groups.length"
          id="servicios"
          class="nx-section"
        >
          <div class="nx-container">
            <div class="portal-head portal-head--row reveal">
              <div>
                <p class="nx-eyebrow">Servicios</p>
                <h2 class="nx-title">Elige tu servicio</h2>
                <p class="nx-lead">Precios y duraciones claras, sin sorpresas.</p>
              </div>
              <label class="portal-search">
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle
                    cx="9"
                    cy="9"
                    r="5.5"
                    stroke="currentColor"
                    stroke-width="1.6"
                  />
                  <path
                    d="m13.5 13.5 3 3"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                  />
                </svg>
                <input
                  v-model="searchQuery"
                  type="search"
                  placeholder="Buscar servicio"
                  aria-label="Buscar servicio"
                >
              </label>
            </div>

            <div class="portal-chips reveal">
              <button
                type="button"
                class="portal-chip"
                :class="{ 'is-active': selectedCategory === '__all__' }"
                @click="selectedCategory = '__all__'"
              >
                Todos
              </button>
              <button
                v-for="group in data.groups"
                :key="group.name"
                type="button"
                class="portal-chip"
                :class="{ 'is-active': selectedCategory === group.name }"
                @click="selectedCategory = group.name"
              >
                {{ group.name }}
              </button>
            </div>

            <div v-for="group in visibleGroups" :key="group.name" class="portal-group">
              <h3 class="portal-group__title">{{ group.name }}</h3>
              <div class="portal-services">
                <router-link
                  v-for="svc in group.services"
                  :key="svc.id"
                  class="portal-service"
                  :to="bookingUrl(svc.id)"
                >
                  <span class="portal-service__thumb">
                    <img
                      v-if="svc.image_url"
                      :src="svc.image_url"
                      alt=""
                      class="nx-mono"
                    >
                    <span v-else class="portal-service__glyph">
                      {{ (svc.name || 'S')[0] }}
                    </span>
                  </span>

                  <span class="portal-service__body">
                    <span class="portal-service__name">{{ svc.name }}</span>
                    <span v-if="svc.description" class="portal-service__desc">
                      {{ svc.description }}
                    </span>
                    <span class="portal-service__meta">
                      {{ svc.duration_minutes }} min
                    </span>
                  </span>

                  <span class="portal-service__side">
                    <span class="portal-service__price">
                      {{ formatPrice(svc.price, svc.currency) }}
                    </span>
                    <span class="portal-service__cta">Reservar →</span>
                  </span>
                </router-link>
              </div>
            </div>

            <p v-if="!visibleGroups.length" class="portal-empty">
              No hay servicios que coincidan con tu búsqueda.
            </p>
          </div>
        </section>

        <!-- Galería -->
        <section
          v-else-if="sec.id === 'galeria' && hasBooking && galleryServices.length >= 2"
          id="galeria"
          class="nx-section nx-section--soft"
        >
          <div class="nx-container">
            <div class="portal-head reveal">
              <p class="nx-eyebrow">Galería</p>
              <h2 class="nx-title">Nuestro trabajo</h2>
              <p class="nx-lead">Momentos y trabajos de nuestro espacio.</p>
            </div>

            <div class="portal-gallery">
              <router-link
                v-for="(svc, i) in galleryServices"
                :key="svc.id"
                :to="`/${slug}/booking`"
                class="portal-gallery__item reveal"
                :class="`reveal-delay-${(i % 3) + 1}`"
                :aria-label="`Reservar ${svc.name}`"
              >
                <img
                  :src="svc.image_url ?? ''"
                  :alt="svc.name"
                  loading="lazy"
                  class="nx-mono"
                >
                <span class="portal-gallery__shade">
                  <span class="portal-gallery__name">{{ svc.name }}</span>
                  <span class="portal-gallery__meta">
                    {{ svc.duration_minutes }} min ·
                    {{ formatPrice(svc.price, svc.currency) }}
                  </span>
                </span>
              </router-link>
            </div>
          </div>
        </section>

        <!-- Equipo -->
        <section
          v-else-if="sec.id === 'equipo' && hasBooking && data.employees.length"
          id="equipo"
          class="nx-section"
        >
          <div class="nx-container">
            <div class="portal-head reveal">
              <p class="nx-eyebrow">Equipo</p>
              <h2 class="nx-title">Nuestro equipo</h2>
              <p class="nx-lead">Profesionales listos para atenderte.</p>
            </div>

            <div class="nx-grid-3 portal-team">
              <article
                v-for="(emp, i) in data.employees"
                :key="emp.id"
                class="nx-card portal-member reveal"
                :class="`reveal-delay-${(i % 3) + 1}`"
              >
                <span class="portal-member__avatar">{{ initials(emp) }}</span>
                <h3 class="portal-member__name">
                  {{ emp.first_name }} {{ emp.last_name }}
                </h3>
                <p class="portal-member__role">{{ emp.role || 'Especialista' }}</p>
                <a
                  v-if="emp.email"
                  :href="`mailto:${emp.email}`"
                  class="portal-member__email"
                >
                  {{ emp.email }}
                </a>
                <router-link
                  :to="`/${slug}/booking?employee_id=${emp.id}`"
                  class="portal-member__cta"
                >
                  Reservar con {{ emp.first_name }} →
                </router-link>
              </article>
            </div>
          </div>
        </section>

        <!-- Contacto -->
        <section
          v-else-if="sec.id === 'contacto' && contactItems.length"
          id="contacto"
          class="nx-section nx-section--soft"
        >
          <div class="nx-container">
            <div class="portal-head reveal">
              <p class="nx-eyebrow">Contacto</p>
              <h2 class="nx-title">Hablemos</h2>
              <p class="nx-lead">Escríbenos o visítanos — te esperamos.</p>
            </div>

            <div class="nx-grid-3 portal-contact">
              <component
                :is="item.href ? 'a' : 'div'"
                v-for="item in contactItems"
                :key="item.label"
                class="nx-card portal-contact__card reveal"
                :href="item.href || undefined"
                :target="item.href ? '_blank' : undefined"
                :rel="item.href ? 'noopener' : undefined"
              >
                <v-icon size="22" class="portal-contact__icon">{{ item.icon }}</v-icon>
                <span class="portal-contact__label">{{ item.label }}</span>
                <span class="portal-contact__value">{{ item.value }}</span>
              </component>
            </div>
          </div>
        </section>
      </template>

      <!-- ── CTA final ─────────────────────────────────────────────────── -->
      <section v-if="hasBooking" class="nx-section portal-cta-section">
        <div class="nx-container">
          <div class="portal-cta reveal">
            <div>
              <p class="portal-cta__eyebrow">Reservas online</p>
              <h2 class="portal-cta__title">¿Listo para reservar?</h2>
              <p class="portal-cta__text">
                Agenda tu cita ahora y ocúpate de lo que realmente importa.
              </p>
            </div>
            <router-link :to="`/${slug}/booking`" class="nx-btn portal-cta__btn">
              {{ ctaLabel }}
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5 12h14M13 6l6 6-6 6"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </router-link>
          </div>
        </div>
      </section>

      <!-- ── Footer ────────────────────────────────────────────────────── -->
      <footer class="portal-footer">
        <div class="nx-container portal-footer__inner">
          <div class="portal-footer__brand">
            <span class="portal-brand__mark portal-brand__mark--sm">
              <img
                v-if="tenant?.logo_url"
                :src="tenant.logo_url"
                :alt="tenant?.name"
                class="nx-mono"
              >
              <span v-else>{{ (tenant?.name || 'N')[0] }}</span>
            </span>
            <span>{{ tenant?.name }}</span>
          </div>

          <div class="portal-footer__meta">
            <span v-if="tenant?.address">{{ tenant.address }}</span>
            <a v-if="tenant?.phone" :href="`tel:${tenant.phone}`">{{ tenant.phone }}</a>
            <a
              v-if="data.whatsappLink"
              :href="data.whatsappLink"
              target="_blank"
              rel="noopener"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </footer>

      <!-- Reserva flotante al hacer scroll (sin barra de navegación) -->
      <div
        v-if="hasBooking && !isPreview"
        class="portal-booking-dock"
        :class="{ 'is-visible': scrolled }"
      >
        <router-link :to="`/${slug}/booking`" class="nx-btn nx-btn--dark nx-btn--block">
          {{ ctaLabel }}
        </router-link>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { useReveal } from '@/shared/composables/useReveal';
import type { Tenant } from '@/shared/types/tenant.types';
import {
  resolvePortalConfig,
  orderedPortalSections,
} from '@/shared/types/portal.types';
import {
  usePublicPortalData,
  type PublicPortalData,
} from '../composables/usePublicPortalData';

const props = defineProps<{
  /** Datos precargados para la vista previa del editor (sin fetch ni chrome flotante). */
  previewData?: PublicPortalData | null;
}>();

const route = useRoute();
const { observeReveal } = useReveal();
const portal = usePublicPortalData();

const isPreview = computed(() => !!props.previewData);
const data = computed(() => props.previewData ?? portal.data.value);
// Dentro del template solo se renderiza contenido cuando `data` existe.
const tenant = computed(() => data.value?.tenant as Tenant | undefined);
const slug = computed(() => tenant.value?.slug ?? (route.params.slug as string));
const loading = portal.loading;
const notFound = portal.notFound;

const config = computed(() => resolvePortalConfig(tenant.value?.config?.portal));
const orderedSections = computed(() => orderedPortalSections(config.value));

const hasBooking = computed(() => !!tenant.value?.modules?.appointments);
const hasCrm = computed(() => !!tenant.value?.modules?.crm);

const coverUrl = computed(() => config.value.hero.coverUrl.trim());
const heroHeadline = computed(
  () => config.value.hero.headline.trim() || tenant.value?.name || '',
);
const showBrandName = computed(() => heroHeadline.value !== (tenant.value?.name ?? ''));
const showBrandRow = computed(
  () => !!tenant.value?.logo_url || showBrandName.value,
);
const ctaLabel = computed(() => config.value.hero.ctaLabel.trim() || 'Reservar cita');
const heroEyebrow = computed(() => (hasBooking.value ? 'Reservas online' : 'Portal'));
const heroTagline = computed(() => {
  const custom = config.value.hero.tagline.trim();
  if (custom) return custom;
  if (hasBooking.value) return 'Reserva tu cita online en minutos, sin llamadas ni esperas.';
  return (tenant.value?.description ?? '').trim();
});

const minPriceLabel = computed(() => {
  const services = data.value?.services ?? [];
  if (!services.length) return null;
  const min = Math.min(...services.map((s) => s.price));
  const currency = services.find((s) => s.price === min)?.currency ?? 'CUP';
  return `$${(min / 100).toFixed(2)} ${currency}`;
});

const heroStats = computed(() => {
  const list: { value: string; label: string }[] = [];
  const services = data.value?.services?.length ?? 0;
  const employees = data.value?.employees?.length ?? 0;
  if (services) {
    list.push({
      value: String(services),
      label: services === 1 ? 'servicio' : 'servicios',
    });
  }
  if (employees) {
    list.push({
      value: String(employees),
      label: employees === 1 ? 'especialista' : 'especialistas',
    });
  }
  if (minPriceLabel.value) {
    list.push({ value: minPriceLabel.value, label: 'precio desde' });
  }
  return list;
});

const galleryServices = computed(() =>
  (data.value?.services ?? []).filter((s) => !!s.image_url),
);

/* ── Buscador y filtro de servicios ──────────────────────────────────── */
const selectedCategory = ref('__all__');
const searchQuery = ref('');

const visibleGroups = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return (data.value?.groups ?? [])
    .filter(
      (group) => selectedCategory.value === '__all__' || group.name === selectedCategory.value,
    )
    .map((group) => ({
      ...group,
      services: group.services.filter(
        (svc) =>
          !q ||
          svc.name.toLowerCase().includes(q) ||
          (svc.description ?? '').toLowerCase().includes(q),
      ),
    }))
    .filter((group) => group.services.length > 0);
});

function formatPrice(centavos: number, currency = 'CUP'): string {
  return `$${(centavos / 100).toFixed(2)} ${currency}`;
}

function bookingUrl(serviceId: string): string {
  return `/${slug.value}/booking?service_id=${serviceId}`;
}

function initials(emp: { first_name?: string; last_name?: string }): string {
  return `${(emp.first_name || '')[0] ?? ''}${(emp.last_name || '')[0] ?? ''}`;
}

/* ── Sobre nosotros ───────────────────────────────────────────────────── */
const aboutWords = computed(() => (tenant.value?.description ?? '').trim().split(/\s+/));
const aboutLead = computed(() => aboutWords.value.slice(0, 4).join(' '));
const aboutRest = computed(() => {
  const rest = aboutWords.value.slice(4).join(' ');
  return rest ? ` ${rest}` : '';
});

const steps = [
  { title: 'Elige tu servicio', text: 'Explora el catálogo y encuentra lo que necesitas.' },
  { title: 'Elige fecha y hora', text: 'Selecciona el momento que mejor te acomode.' },
  { title: 'Confirma en segundos', text: 'Recibe tu confirmación y listo, ¡nos vemos!' },
];

/* ── Contacto ─────────────────────────────────────────────────────────── */
interface ContactItem {
  icon: string;
  label: string;
  value: string;
  href?: string;
}

function socialHref(raw: string, domain: string): string {
  const value = raw.trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${domain}/${value.replace(/^@/, '').replace(/^\//, '')}`;
}

const contactItems = computed<ContactItem[]>(() => {
  const t = tenant.value;
  if (!t) return [];
  const items: ContactItem[] = [];
  if (t.address) {
    items.push({
      icon: 'mdi-map-marker-outline',
      label: 'Dirección',
      value: t.address,
      href: config.value.social.mapsUrl.trim() || undefined,
    });
  }
  if (t.phone) {
    items.push({
      icon: 'mdi-phone-outline',
      label: 'Teléfono',
      value: t.phone,
      href: `tel:${t.phone}`,
    });
  }
  if (data.value?.whatsappLink) {
    items.push({
      icon: 'mdi-whatsapp',
      label: 'WhatsApp',
      value: t.phone ?? '',
      href: data.value.whatsappLink,
    });
  }
  if (t.email) {
    items.push({
      icon: 'mdi-email-outline',
      label: 'Email',
      value: t.email,
      href: `mailto:${t.email}`,
    });
  }
  const instagram = socialHref(config.value.social.instagram, 'instagram.com');
  if (instagram) {
    items.push({
      icon: 'mdi-instagram',
      label: 'Instagram',
      value: config.value.social.instagram,
      href: instagram,
    });
  }
  const facebook = socialHref(config.value.social.facebook, 'facebook.com');
  if (facebook) {
    items.push({
      icon: 'mdi-facebook',
      label: 'Facebook',
      value: config.value.social.facebook,
      href: facebook,
    });
  }
  return items;
});

/* ── Estadísticas animadas ────────────────────────────────────────────── */
const counts = reactive<Record<string, number>>({});
let countersStarted = false;

const stats = computed(() => {
  const services = data.value?.services ?? [];
  const employees = data.value?.employees ?? [];
  const list: { label: string; value: string; count?: number; unit?: string }[] = [];
  if (services.length) {
    list.push({ label: 'Servicios', value: String(services.length), count: services.length });
  }
  if (employees.length) {
    list.push({ label: 'Especialistas', value: String(employees.length), count: employees.length });
  }
  if (services.length) {
    const minutes = services.map((s) => s.duration_minutes);
    const min = Math.min(...minutes);
    const max = Math.max(...minutes);
    list.push({ label: 'Duración', value: min === max ? `${min}` : `${min}–${max}`, unit: 'min' });
  }
  return list;
});

function startCounters() {
  if (countersStarted) return;
  countersStarted = true;
  for (const stat of stats.value) {
    if (stat.count == null) continue;
    counts[stat.label] = 0;
    const start = performance.now();
    const duration = 1100;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      counts[stat.label] = Math.round(eased * (stat.count ?? 0));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

function observeCounters() {
  if (countersStarted) return;
  const el = document.querySelector<HTMLElement>('.about-stats');
  if (!el || typeof IntersectionObserver === 'undefined') {
    startCounters();
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.intersectionRatio !== undefined && e.isIntersecting)) {
        io.disconnect();
        startCounters();
      }
    },
    { threshold: 0.4 },
  );
  io.observe(el);
}

/* ── Scroll (dock de reserva) ─────────────────────────────────────────── */
const scrolled = ref(false);

function onScroll() {
  scrolled.value = window.scrollY > 480;
}

onMounted(async () => {
  if (!props.previewData) {
    await portal.fetch(route.params.slug as string);
  }
  await nextTick();
  observeReveal();
  observeCounters();
});

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll);
});
</script>

<style scoped>
#inicio,
#sobre,
#servicios,
#galeria,
#equipo,
#contacto {
  scroll-margin-top: 24px;
}

.portal-page {
  min-height: 100vh;
  padding-bottom: 0;
}

/* En la vista previa todo es visible de inmediato (sin animaciones de entrada) */
.portal-landing--preview :deep(.reveal) {
  opacity: 1 !important;
  transform: none !important;
}

/* ── Estados ─────────────────────────────────────────────────────────── */
.portal-state {
  display: grid;
  place-content: center;
  gap: 12px;
  min-height: 100vh;
  padding: 48px 24px;
  text-align: center;
}

.portal-state__text {
  color: var(--nx-gray-500);
  font-size: 14px;
}

.portal-spinner {
  width: 30px;
  height: 30px;
  margin-inline: auto;
  border: 2px solid var(--nx-gray-200);
  border-top-color: var(--nx-ink);
  border-radius: 50%;
  animation: portal-spin 0.8s linear infinite;
}

@keyframes portal-spin {
  to {
    transform: rotate(360deg);
  }
}

/* ── Hero ────────────────────────────────────────────────────────────── */
.portal-hero {
  position: relative;
  padding-top: clamp(52px, 8vw, 96px);
  padding-bottom: clamp(52px, 8vw, 100px);
  background:
    radial-gradient(60% 50% at 82% 8%, rgba(10, 10, 10, 0.05), transparent 60%),
    var(--nx-paper);
}

.portal-hero__grid {
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  gap: clamp(32px, 5vw, 72px);
  align-items: center;
}

.portal-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-top: clamp(18px, 2.4vw, 26px);
}

.portal-brand__mark {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  overflow: hidden;
  border: 1px solid var(--nx-ink);
  border-radius: 10px;
  background: var(--nx-paper);
  color: var(--nx-ink);
  font-size: 16px;
  font-weight: 800;
}

.portal-brand__mark img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.portal-brand__mark--sm {
  width: 30px;
  height: 30px;
  font-size: 13px;
}

.portal-brand__name {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.portal-hero__title {
  margin-top: clamp(14px, 2vw, 22px);
  text-wrap: balance;
}

.portal-hero__lead {
  max-width: 46ch;
  margin-top: clamp(18px, 2.5vw, 28px);
}

.portal-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: clamp(26px, 3vw, 38px);
}

.portal-hero__stats {
  display: flex;
  flex-wrap: wrap;
  gap: clamp(22px, 4vw, 48px);
  margin-top: clamp(30px, 4vw, 46px);
  padding-top: clamp(20px, 3vw, 28px);
  border-top: 1px solid var(--nx-gray-200);
}

.portal-hero__stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.portal-hero__stat-value {
  font-size: clamp(1.3rem, 2.4vw, 1.75rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

.portal-hero__stat-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--nx-gray-500);
}

.portal-hero__figure {
  position: relative;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--nx-gray-200);
  border-radius: var(--nx-radius);
  aspect-ratio: 4 / 3;
  background: var(--nx-gray-100);
}

.portal-hero__scene,
.portal-hero__cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.portal-hero__caption {
  position: absolute;
  left: 16px;
  bottom: 16px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 13px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--nx-ink);
  box-shadow: 0 6px 20px rgba(10, 10, 10, 0.12);
}

.portal-hero__caption-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--nx-ink);
}

/* ── Cabeceras de sección ────────────────────────────────────────────── */
.portal-head {
  max-width: 640px;
  margin-bottom: clamp(30px, 4vw, 48px);
}

.portal-head .nx-title {
  margin-top: 12px;
}

.portal-head .nx-lead {
  margin-top: 12px;
}

.portal-head--row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  max-width: none;
}

/* ── Sobre nosotros ──────────────────────────────────────────────────── */
.portal-about {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: clamp(32px, 6vw, 80px);
  align-items: center;
}

.portal-about__statement {
  margin: 22px 0 0;
  font-size: clamp(1.4rem, 2.6vw, 2rem);
  font-weight: 600;
  line-height: 1.42;
  letter-spacing: -0.02em;
}

.portal-about__lead {
  white-space: pre-wrap;
}

.portal-about__sign {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 28px;
  font-weight: 600;
  font-size: 0.95rem;
}

.portal-about__rule {
  width: 42px;
  height: 2px;
  background: var(--nx-ink);
}

.portal-about__aside {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 26px;
}

.portal-about__logo {
  display: grid;
  place-items: center;
  width: 128px;
  height: 128px;
  overflow: hidden;
  border: 1px solid var(--nx-gray-200);
  border-radius: 50%;
  background: var(--nx-gray-50);
  font-size: 2.5rem;
  font-weight: 800;
}

.portal-about__logo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.portal-about__stats {
  width: 100%;
  max-width: 340px;
  border-top: 1px solid var(--nx-gray-200);
}

.portal-about__stat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid var(--nx-gray-200);
}

.portal-about__stat-label {
  font-size: 13px;
  color: var(--nx-gray-500);
}

.portal-about__stat-value {
  font-size: 1.15rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.portal-about__stat-value small {
  margin-left: 3px;
  font-size: 0.7em;
  font-weight: 600;
  color: var(--nx-gray-500);
}

/* ── Pasos ───────────────────────────────────────────────────────────── */
.portal-step {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.portal-step__title {
  margin: 4px 0 0;
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.portal-step__text {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.6;
  color: var(--nx-gray-600);
}

/* ── Servicios ───────────────────────────────────────────────────────── */
.portal-search {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: min(280px, 100%);
  padding: 11px 16px;
  border: 1px solid var(--nx-gray-300);
  border-radius: 999px;
  background: var(--nx-paper);
  color: var(--nx-gray-500);
  transition: border-color 0.2s ease;
}

.portal-search:focus-within {
  border-color: var(--nx-ink);
}

.portal-search svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.portal-search input {
  width: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  font: inherit;
  font-size: 14px;
  color: var(--nx-ink);
}

.portal-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: clamp(24px, 3vw, 36px);
}

.portal-chip {
  padding: 8px 16px;
  border: 1px solid var(--nx-gray-300);
  border-radius: 999px;
  background: transparent;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--nx-gray-600);
  cursor: pointer;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease;
}

.portal-chip:hover {
  border-color: var(--nx-ink);
  color: var(--nx-ink);
}

.portal-chip.is-active {
  background: var(--nx-ink);
  border-color: var(--nx-ink);
  color: #fff;
}

.portal-group + .portal-group {
  margin-top: clamp(30px, 4vw, 48px);
}

.portal-group__title {
  margin: 0 0 16px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--nx-gray-500);
}

.portal-services {
  display: grid;
  gap: 10px;
}

.portal-service {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 18px;
  padding: 16px 18px;
  border: 1px solid var(--nx-gray-200);
  border-radius: var(--nx-radius);
  background: var(--nx-paper);
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.2s ease,
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.portal-service:hover {
  border-color: var(--nx-gray-400);
  transform: translateY(-2px);
  box-shadow: 0 14px 34px rgba(10, 10, 10, 0.06);
}

.portal-service__thumb {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  overflow: hidden;
  border: 1px solid var(--nx-gray-200);
  border-radius: 12px;
  background: var(--nx-gray-100);
  font-weight: 800;
  color: var(--nx-gray-500);
}

.portal-service__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.portal-service__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.portal-service__name {
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.portal-service__desc {
  overflow: hidden;
  font-size: 13px;
  line-height: 1.45;
  color: var(--nx-gray-500);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.portal-service__meta {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--nx-gray-400);
}

.portal-service__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  text-align: right;
}

.portal-service__price {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.portal-service__cta {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--nx-gray-500);
}

.portal-empty {
  padding: 40px 0;
  text-align: center;
  color: var(--nx-gray-500);
}

/* ── Galería ─────────────────────────────────────────────────────────── */
.portal-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
  gap: 14px;
}

.portal-gallery__item {
  position: relative;
  display: block;
  overflow: hidden;
  border-radius: var(--nx-radius);
  aspect-ratio: 4 / 3;
  background: var(--nx-gray-100);
}

.portal-gallery__item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}

.portal-gallery__item:hover img {
  transform: scale(1.05);
}

.portal-gallery__shade {
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 40px 16px 14px;
  background: linear-gradient(180deg, transparent, rgba(10, 10, 10, 0.72));
  color: #fff;
}

.portal-gallery__name {
  overflow: hidden;
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.portal-gallery__meta {
  font-size: 12px;
  opacity: 0.85;
  font-variant-numeric: tabular-nums;
}

/* ── Equipo ──────────────────────────────────────────────────────────── */
.portal-team {
  grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr));
}

.portal-member {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 4px;
}

.portal-member__avatar {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  margin-bottom: 10px;
  border: 1px solid var(--nx-ink);
  border-radius: 50%;
  background: var(--nx-paper);
  font-size: 1.2rem;
  font-weight: 800;
}

.portal-member__name {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.portal-member__role {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--nx-gray-500);
}

.portal-member__email {
  font-size: 13px;
  color: var(--nx-gray-500);
  text-decoration: none;
  overflow-wrap: anywhere;
}

.portal-member__cta {
  margin-top: 14px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--nx-ink);
  text-decoration: none;
  border-bottom: 1px solid transparent;
  transition: border-color 0.18s ease;
}

.portal-member__cta:hover {
  border-color: currentColor;
}

/* ── Contacto ────────────────────────────────────────────────────────── */
.portal-contact__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
  color: inherit;
  text-decoration: none;
}

.portal-contact__icon {
  margin-bottom: 6px;
  color: var(--nx-ink);
}

.portal-contact__label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--nx-gray-500);
}

.portal-contact__value {
  font-size: 14px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

/* ── CTA final ───────────────────────────────────────────────────────── */
.portal-cta-section {
  padding-block: clamp(40px, 6vw, 72px);
}

.portal-cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  padding: clamp(28px, 4vw, 52px);
  border-radius: var(--nx-radius);
  background: var(--nx-ink);
  color: #fff;
}

.portal-cta__eyebrow {
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.6);
}

.portal-cta__title {
  margin: 0;
  font-size: clamp(1.6rem, 3.4vw, 2.6rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.05;
}

.portal-cta__text {
  margin: 10px 0 0;
  max-width: 46ch;
  font-size: 0.98rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.72);
}

.portal-cta__btn {
  border-color: #fff;
  background: #fff;
  color: var(--nx-ink);
}

.portal-cta__btn:hover {
  background: transparent;
  color: #fff;
}

/* ── Footer ──────────────────────────────────────────────────────────── */
.portal-footer {
  border-top: 1px solid var(--nx-gray-200);
  background: var(--nx-paper);
}

.portal-footer__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-block: 28px;
}

.portal-footer__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 0.95rem;
}

.portal-footer__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  font-size: 13px;
  color: var(--nx-gray-500);
}

.portal-footer__meta a {
  color: inherit;
  text-decoration: none;
  transition: color 0.18s ease;
}

.portal-footer__meta a:hover {
  color: var(--nx-ink);
}

/* ── Dock de reserva ─────────────────────────────────────────────────── */
.portal-booking-dock {
  position: fixed;
  left: 50%;
  bottom: calc(18px + env(safe-area-inset-bottom, 0px));
  z-index: 300;
  width: min(360px, calc(100vw - 32px));
  opacity: 0;
  transform: translate(-50%, 16px);
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
  pointer-events: none;
}

.portal-booking-dock.is-visible {
  opacity: 1;
  transform: translate(-50%, 0);
  pointer-events: auto;
}

.portal-booking-dock :deep(.nx-btn) {
  box-shadow: 0 16px 40px rgba(10, 10, 10, 0.28);
}

/* ── Responsive ──────────────────────────────────────────────────────── */
@media (max-width: 900px) {
  .portal-hero__grid,
  .portal-about {
    grid-template-columns: minmax(0, 1fr);
  }

  .portal-hero__media {
    order: -1;
  }

  .portal-hero__figure {
    aspect-ratio: 16 / 10;
  }

  .portal-head--row {
    flex-direction: column;
    align-items: stretch;
  }

  .portal-search {
    width: 100%;
  }
}

@media (max-width: 600px) {
  .portal-service {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .portal-service__side {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding-top: 10px;
    border-top: 1px solid var(--nx-gray-100);
  }

  .portal-cta {
    align-items: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .portal-page :deep(.reveal) {
    opacity: 1 !important;
    transform: none !important;
  }

  .portal-gallery__item img,
  .portal-service,
  .portal-booking-dock {
    transition: none;
  }
}
</style>
