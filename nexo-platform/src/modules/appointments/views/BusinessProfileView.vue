<template>
  <div
    class="portal-landing"
    :class="[
      `portal-font-${config.fontPair}`,
      { 'portal-landing--preview': isPreview },
    ]"
  >
    <div v-if="!isPreview && loading" class="py-16 text-center">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="!isPreview && notFound" class="py-16 text-center">
      <h1 class="text-h5 font-weight-bold mb-2">Negocio no encontrado</h1>
      <p class="text-body-1 text-medium-emphasis">Verifica la dirección o contacta al negocio.</p>
    </div>

    <template v-else-if="data">
      <PublicHero
        :tenant="tenant"
        :config="config"
        :whatsapp-link="data.whatsappLink"
        :services-count="data.services.length"
        :employees-count="data.employees.length"
        :min-price-label="minPriceLabel"
      />

      <template v-for="sec in orderedSections" :key="sec.id">
        <!-- Sobre nosotros -->
        <section
          v-if="sec.id === 'sobre' && tenant.description"
          id="sobre"
          class="py-16"
        >
          <v-container max-width="1100">
            <div class="about-card rounded-2xl reveal">
              <v-row align="center">
                <v-col cols="12" md="7" class="pa-4 pa-md-6">
                  <div class="about-badge reveal reveal-delay-1">
                    <v-icon size="16">mdi-heart</v-icon>
                    Sobre Nosotros
                  </div>
                  <p class="about-statement mt-5 reveal reveal-delay-2">
                    <span class="about-lead">{{ aboutLead }}</span>
                    <template v-if="aboutRest">{{ aboutRest }}</template>
                  </p>
                  <div class="d-flex align-center ga-3 mt-6 reveal reveal-delay-3">
                    <span class="about-hairline" />
                    <span class="about-signature">{{ tenant.name }}</span>
                  </div>
                </v-col>
                <v-col cols="12" md="5" class="pa-4 pa-md-6">
                  <div class="d-flex flex-column align-center">
                    <div class="about-logo-wrap mb-6 reveal reveal-delay-3">
                      <v-avatar
                        v-if="tenant?.logo_url"
                        :image="tenant.logo_url"
                        size="112"
                      />
                      <v-avatar v-else color="primary" size="112">
                        <span class="text-white text-h4 font-weight-bold">{{ (tenant?.name || 'N')[0] }}</span>
                      </v-avatar>
                    </div>
                    <div
                      v-if="stats.length"
                      class="about-stats w-100 reveal reveal-delay-4"
                      style="max-width: 320px"
                    >
                      <div
                        v-for="stat in stats"
                        :key="stat.label"
                        class="about-stat d-flex align-center justify-space-between ga-3 py-3"
                      >
                        <span class="text-body-2 text-medium-emphasis">{{ stat.label }}</span>
                        <span class="text-subtitle-1 font-weight-bold">
                          <span>
                            {{ stat.count != null ? (counts[stat.label] ?? 0) : stat.value }}
                          </span>
                          <span v-if="stat.unit" class="about-stat-unit text-medium-emphasis">{{ stat.unit }}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </v-col>
              </v-row>
            </div>
          </v-container>
        </section>

        <!-- Cómo funciona -->
        <v-container
          v-else-if="sec.id === 'como-funciona' && hasBooking"
          max-width="1100"
          class="py-16 portal-section"
        >
          <div class="text-center mb-12 reveal">
            <h2 class="text-h4 text-md-h3 font-weight-bold portal-display">¿Cómo funciona?</h2>
            <p class="text-body-1 text-medium-emphasis mt-2">Reserva tu cita en menos de un minuto.</p>
          </div>
          <div class="portal-steps__grid">
            <v-card
              v-for="(step, i) in steps"
              :key="step.title"
              class="soft-shadow h-100 hover-lift pa-6 text-center rounded-xl reveal"
              :class="`reveal-delay-${i + 1}`"
            >
              <v-avatar :color="`rgba(var(--v-theme-primary), 0.12)`" size="64" class="mx-auto mb-4">
                <v-icon size="28" color="primary">{{ step.icon }}</v-icon>
              </v-avatar>
              <div class="text-caption font-weight-bold text-primary mb-1">
                PASO {{ i + 1 }}
              </div>
              <h3 class="text-h6 font-weight-bold mb-1">{{ step.title }}</h3>
              <p class="text-body-2 text-medium-emphasis mb-0">{{ step.text }}</p>
            </v-card>
          </div>
        </v-container>

        <!-- Servicios -->
        <PublicServicesSection
          v-else-if="sec.id === 'servicios' && hasBooking && data.groups.length"
          :groups="data.groups"
          :slug="slug"
        />

        <!-- Galería -->
        <PublicGallerySection
          v-else-if="sec.id === 'galeria' && hasBooking && galleryServices.length >= 2"
          :services="galleryServices"
          :slug="slug"
        />

        <!-- Equipo -->
        <PublicTeamSection
          v-else-if="sec.id === 'equipo' && hasBooking && data.employees.length"
          :employees="data.employees"
          :slug="slug"
        />

        <!-- Contacto -->
        <section
          v-else-if="sec.id === 'contacto' && contactItems.length"
          id="contacto"
          class="py-16 portal-panel"
          style="background: rgba(var(--v-theme-primary), 0.05)"
        >
          <v-container max-width="1100">
            <div class="text-center mb-10 reveal">
              <h2 class="text-h4 text-md-h3 font-weight-bold portal-display">Contacto</h2>
              <p class="text-body-1 text-medium-emphasis mt-2">
                Escríbenos o visítanos — te esperamos.
              </p>
            </div>
            <div class="portal-contact__grid">
              <component
                :is="item.href ? 'a' : 'div'"
                v-for="item in contactItems"
                :key="item.label"
                class="portal-contact__card reveal"
                :href="item.href"
                :target="item.href ? '_blank' : undefined"
                :rel="item.href ? 'noopener' : undefined"
              >
                <v-avatar color="primary" variant="tonal" size="44">
                  <v-icon>{{ item.icon }}</v-icon>
                </v-avatar>
                <span class="portal-contact__label">{{ item.label }}</span>
                <span class="portal-contact__value">{{ item.value }}</span>
              </component>
            </div>
          </v-container>
        </section>
      </template>

      <section v-if="hasBooking" class="pb-16 px-4">
        <v-container max-width="900">
          <v-card class="public-gradient rounded-2xl pa-8 text-center reveal">
            <h2 class="text-h4 font-weight-bold text-white portal-display">¿Listo para reservar?</h2>
            <p class="text-white opacity-80 mt-2 mb-0">
              Agenda tu cita ahora y ocúpate de lo que realmente importa.
            </p>
            <v-btn
              color="white"
              size="x-large"
              rounded="lg"
              variant="flat"
              class="mt-6 text-primary font-weight-bold"
              :to="`/${slug}/booking`"
            >
              <v-icon start>mdi-calendar-check</v-icon>
              Agenda tu cita
            </v-btn>
          </v-card>
        </v-container>
      </section>

      <div v-if="hasBooking && !isPreview" class="d-sm-none" style="height: 84px" />

      <footer class="py-10" style="border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity))">
        <v-container max-width="1100">
          <div class="d-flex flex-column flex-md-row align-center ga-4">
            <div class="d-flex align-center ga-2">
              <v-avatar v-if="tenant?.logo_url" :image="tenant.logo_url" size="32" />
              <v-avatar v-else color="primary" size="32">
                <span class="text-white text-body-2 font-weight-bold">{{ (tenant?.name || 'N')[0] }}</span>
              </v-avatar>
              <span class="font-weight-bold">{{ tenant?.name }}</span>
            </div>
            <v-spacer />
            <div class="d-flex flex-wrap justify-center ga-3 text-body-2 text-medium-emphasis">
              <span v-if="tenant?.address" class="d-flex align-center ga-1">
                <v-icon size="16">mdi-map-marker</v-icon>{{ tenant.address }}
              </span>
              <a
                v-if="tenant?.phone"
                :href="`tel:${tenant.phone}`"
                class="d-flex align-center ga-1 text-decoration-none"
              >
                <v-icon size="16">mdi-phone</v-icon>{{ tenant.phone }}
              </a>
              <a
                v-if="data.whatsappLink"
                :href="data.whatsappLink"
                target="_blank"
                rel="noopener"
                class="d-flex align-center ga-1 text-decoration-none"
              >
                <v-icon size="16">mdi-whatsapp</v-icon>WhatsApp
              </a>
            </div>
          </div>
        </v-container>
      </footer>

      <v-btn
        v-if="hasBooking && !isPreview"
        class="booking-fab d-none d-sm-flex"
        :class="{ 'is-visible': scrolled }"
        color="primary"
        rounded="xl"
        elevation="6"
        size="large"
        aria-label="Reservar cita"
        :to="`/${slug}/booking`"
      >
        <v-icon start>mdi-calendar-check</v-icon>
        Reservar
      </v-btn>

      <div
        v-if="hasBooking && !isPreview"
        class="booking-bottom-bar d-flex d-sm-none"
        :class="{ 'is-visible': scrolled }"
      >
        <v-btn
          block
          color="primary"
          rounded="lg"
          elevation="4"
          size="large"
          :to="`/${slug}/booking`"
        >
          <v-icon start>mdi-calendar-check</v-icon>
          Reservar Cita
        </v-btn>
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
import PublicHero from '../components/public/PublicHero.vue';
import PublicServicesSection from '../components/public/PublicServicesSection.vue';
import PublicTeamSection from '../components/public/PublicTeamSection.vue';
import PublicGallerySection from '../components/public/PublicGallerySection.vue';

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
const tenant = computed(() => data.value?.tenant as Tenant);
const slug = computed(() => tenant.value?.slug ?? (route.params.slug as string));
const loading = portal.loading;
const notFound = portal.notFound;

const config = computed(() => resolvePortalConfig(tenant.value?.config?.portal));
const orderedSections = computed(() => orderedPortalSections(config.value));

const minPriceLabel = computed(() => {
  const services = data.value?.services ?? [];
  if (!services.length) return null;
  const min = Math.min(...services.map((s) => s.price));
  const currency = services.find((s) => s.price === min)?.currency ?? 'CUP';
  return `$${(min / 100).toFixed(2)} ${currency}`;
});

const hasBooking = computed(() => !!tenant.value?.modules?.appointments);
const galleryServices = computed(() =>
  (data.value?.services ?? []).filter((s) => !!s.image_url),
);

const scrolled = ref(false);

function onScroll() {
  scrolled.value = window.scrollY > 480;
}

const aboutWords = computed(() => (tenant.value?.description ?? '').trim().split(/\s+/));
const aboutLead = computed(() => aboutWords.value.slice(0, 4).join(' '));
const aboutRest = computed(() => {
  const rest = aboutWords.value.slice(4).join(' ');
  return rest ? ` ${rest}` : '';
});

const steps = [
  { icon: 'mdi-spa-outline', title: 'Elige tu servicio', text: 'Explora el catálogo y encuentra lo que necesitas.' },
  { icon: 'mdi-calendar-check-outline', title: 'Elige fecha y hora', text: 'Selecciona el momento que mejor te acomode.' },
  { icon: 'mdi-check-decagram', title: 'Confirma en segundos', text: 'Recibe tu confirmación y listo, ¡nos vemos!' },
];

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
    items.push({ icon: 'mdi-phone-outline', label: 'Teléfono', value: t.phone, href: `tel:${t.phone}` });
  }
  if (data.value?.whatsappLink) {
    items.push({ icon: 'mdi-whatsapp', label: 'WhatsApp', value: t.phone ?? '', href: data.value.whatsappLink });
  }
  if (t.email) {
    items.push({ icon: 'mdi-email-outline', label: 'Email', value: t.email, href: `mailto:${t.email}` });
  }
  const instagram = socialHref(config.value.social.instagram, 'instagram.com');
  if (instagram) {
    items.push({ icon: 'mdi-instagram', label: 'Instagram', value: config.value.social.instagram, href: instagram });
  }
  const facebook = socialHref(config.value.social.facebook, 'facebook.com');
  if (facebook) {
    items.push({ icon: 'mdi-facebook', label: 'Facebook', value: config.value.social.facebook, href: facebook });
  }
  return items;
});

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
  scroll-margin-top: 72px;
}

/* En la vista previa todo es visible de inmediato (sin animaciones de entrada) */
.portal-landing--preview :global(.reveal) {
  opacity: 1 !important;
  transform: none !important;
}

.portal-steps__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
  gap: 20px;
}

.portal-contact__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
  gap: 16px;
}

.portal-contact__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 24px 16px;
  border-radius: 16px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
  text-align: center;
  color: inherit;
  text-decoration: none;
}

.portal-contact__label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.portal-contact__value {
  font-size: 14px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.booking-fab,
.booking-bottom-bar {
  position: fixed;
  z-index: 300;
  opacity: 0;
  transform: translateY(16px);
  transition: opacity 0.3s ease, transform 0.3s ease;
  pointer-events: none;
}

.booking-fab {
  bottom: 24px;
  right: 24px;
}

.booking-bottom-bar {
  left: 12px;
  right: 12px;
  bottom: 12px;
}

.booking-fab.is-visible,
.booking-bottom-bar.is-visible {
  opacity: 1;
  transform: none;
  pointer-events: auto;
}

.about-card {
  position: relative;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
  padding: clamp(24px, 4vw, 48px);
}

.about-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(var(--v-theme-primary), 0.35);
  background: rgba(var(--v-theme-primary), 0.08);
  color: rgb(var(--v-theme-primary));
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
}

.about-statement {
  font-size: clamp(1.35rem, 2.6vw, 1.9rem);
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: -0.015em;
  color: rgb(var(--v-theme-on-surface));
  margin-bottom: 0;
}

.about-lead {
  white-space: pre-wrap;
}

.about-hairline {
  width: 40px;
  height: 2px;
  border-radius: 99px;
  background: rgb(var(--v-theme-primary));
  flex-shrink: 0;
}

.about-signature {
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
}

.about-logo-wrap {
  position: relative;
  line-height: 0;
}

.about-stats {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.about-stat + .about-stat {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.about-stat-unit {
  margin-left: 3px;
  font-size: 0.78em;
  font-weight: 600;
}
</style>
