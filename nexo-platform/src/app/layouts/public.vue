<template>
  <v-layout :class="`portal-font-${portalConfig.fontPair}`">
    <v-app-bar
      v-if="tenantStore.tenant && !isPortalHome && !isBlocked"
      color="transparent"
      elevation="0"
      density="comfortable"
      class="public-nav"
      :class="{ 'public-nav--scrolled': scrolled }"
    >
      <v-container max-width="1100">
        <div class="public-nav__pill">
          <router-link
            :to="`/${tenantStore.tenant.slug}`"
            class="public-nav__brand"
          >
            <v-avatar
              v-if="tenantStore.tenant.logo_url"
              :image="tenantStore.tenant.logo_url"
              size="32"
            />
            <v-avatar v-else color="primary" size="32">
              <span class="text-white text-body-2 font-weight-bold">{{
                (tenantStore.tenant.name || 'N')[0]
              }}</span>
            </v-avatar>
            <span class="public-nav__brand-name portal-display">{{ tenantStore.tenant.name }}</span>
          </router-link>
          <v-spacer />
          <template v-if="route.name === 'public-business-profile'">
            <v-btn
              v-for="anchor in landingAnchors"
              :key="anchor.id"
              variant="text"
              size="small"
              class="d-none d-md-inline-flex"
              @click="scrollToSection(anchor.id)"
            >
              <span class="public-nav__anchor-label">{{ anchor.label }}</span>
            </v-btn>
          </template>
          <v-btn
            v-if="tenantStore.activeModules.events"
            variant="text"
            size="small"
            rounded="pill"
            :to="`/${tenantStore.tenant.slug}/events`"
          >
            <span class="public-nav__anchor-label">Eventos</span>
          </v-btn>
          <v-btn
            v-if="tenantStore.activeModules.appointments"
            color="primary"
            variant="flat"
            size="small"
            rounded="pill"
            class="public-nav__cta ml-1"
            :to="`/${tenantStore.tenant.slug}/booking`"
          >
            <v-icon start size="16">mdi-calendar-check</v-icon>
            Reservar
            <v-icon end size="16" class="public-nav__cta-arrow">mdi-arrow-right</v-icon>
          </v-btn>
        </div>
      </v-container>
    </v-app-bar>

    <v-main>
      <div v-if="isBlocked" class="public-blocked">
        <v-card max-width="520" class="pa-8 text-center">
          <v-icon size="48" color="error">mdi-lock-alert</v-icon>
          <h1 class="text-h6 font-weight-bold mt-3">Este negocio no está disponible</h1>
          <p class="text-body-2 text-medium-emphasis mt-2">
            La cuenta venció o está suspendida. Contactá directamente al negocio.
          </p>
        </v-card>
      </div>
      <router-view v-else />
    </v-main>
  </v-layout>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, computed } from 'vue';
import { useRoute } from 'vue-router';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { resolvePortalConfig } from '@/shared/types/portal.types';

const route = useRoute();
const tenantStore = useTenantStore();

/** Para ocultar la navbar global solo en la portada del negocio. */
const isPortalHome = computed(() => route.name === 'public-business-profile');

const BLOCKED_STATUSES = ['expired', 'suspended', 'cancelled'];
/** Un tenant vencido/suspendido no muestra su portal público. */
const isBlocked = computed(() =>
  BLOCKED_STATUSES.includes(String(tenantStore.tenant?.status ?? '')),
);

const landingAnchors = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'sobre', label: 'Sobre' },
  { id: 'servicios', label: 'Servicios' },
  { id: 'equipo', label: 'Equipo' },
];

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function loadTenant() {
  const slug = route.params.slug as string;
  if (!slug) return;
  if (tenantStore.tenant?.slug !== slug) {
    await tenantStore.fetchTenantBySlug(slug);
  }
}

const portalConfig = computed(() =>
  resolvePortalConfig((tenantStore.tenant as { config?: Record<string, unknown> } | null)?.config?.portal),
);

// ─── SEO por tenant ──────────────────────────────────────────────────
function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

watch(
  () => tenantStore.tenant,
  (tenant) => {
    if (!tenant) return;
    const headline = portalConfig.value.hero.headline.trim() || tenant.name;
    const title = `${headline} | Reservas`;
    document.title = title;
    const description =
      portalConfig.value.hero.tagline.trim()
      || tenant.description
      || `${tenant.name} — Reservas online`;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:type', 'website');
    const image = portalConfig.value.hero.coverUrl || tenant.logo_url || '';
    if (image) upsertMeta('property', 'og:image', image);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  document.title = 'Nexo Platform';
});

onMounted(loadTenant);
watch(() => route.params.slug, loadTenant);

// ─── Navbar: sombra al hacer scroll ──────────────────────────────────
const scrolled = ref(false);

function onScroll() {
  scrolled.value = window.scrollY > 8;
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
});
</script>
<style scoped>
.public-nav {
  background: transparent !important;
  box-shadow: none !important;
}

.public-nav__pill {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 46px;
  padding: 4px 6px 4px 12px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 999px;
  background: color-mix(in srgb, rgb(var(--v-theme-surface)) 82%, transparent);
  backdrop-filter: blur(12px);
  transition:
    box-shadow 0.25s ease,
    border-color 0.25s ease;
}

.public-nav--scrolled .public-nav__pill {
  border-color: rgb(var(--v-border-strong));
  box-shadow: 0 12px 32px rgba(29, 29, 29, 0.12);
}

.public-nav__brand {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  text-decoration: none;
  color: rgb(var(--v-theme-on-surface));
}

.public-nav__brand-name {
  font-weight: 700;
  font-size: 1rem;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.public-nav__anchor-label {
  padding-bottom: 2px;
  background-image: linear-gradient(currentColor, currentColor);
  background-size: 0% 2px;
  background-repeat: no-repeat;
  background-position: left bottom;
  transition: background-size 0.3s ease;
}

.v-btn:hover .public-nav__anchor-label {
  background-size: 100% 2px;
}

.public-nav__cta-arrow {
  transition: transform 0.2s ease;
}

.public-nav__cta:hover .public-nav__cta-arrow {
  transform: translateX(3px);
}

@media (prefers-reduced-motion: reduce) {
  .public-nav__pill,
  .public-nav__anchor-label,
  .public-nav__cta-arrow {
    transition: none;
  }
}

.public-blocked {
  min-height: 70dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
</style>
