<template>
  <section id="inicio" class="public-hero hero-pro">
    <v-container class="relative" max-width="1100">
      <div class="hero-pro__grid">
        <!-- Copia -->
        <div class="hero-pro__copy">
          <div class="hero-pro__brand">
            <v-avatar
              v-if="tenant.logo_url"
              :image="tenant.logo_url"
              size="44"
            />
            <v-avatar v-else color="primary" size="44">
              <span class="text-white text-subtitle-1 font-weight-bold">
                {{ (tenant.name || 'N')[0] }}
              </span>
            </v-avatar>
            <span class="hero-pro__brand-name">{{ tenant.name }}</span>
          </div>

          <h1 class="hero-pro__title portal-display">{{ headline }}</h1>
          <p v-if="tagline" class="hero-pro__tagline">{{ tagline }}</p>

          <div
            v-if="tenant.address || tenant.phone || whatsappLink"
            class="hero-pro__meta"
          >
            <span v-if="tenant.address" class="hero-pro__meta-item">
              <v-icon size="16" color="primary">mdi-map-marker-outline</v-icon>
              {{ tenant.address }}
            </span>
            <a
              v-if="tenant.phone"
              class="hero-pro__meta-item hero-pro__meta-link"
              :href="`tel:${tenant.phone}`"
            >
              <v-icon size="16" color="primary">mdi-phone-outline</v-icon>
              {{ tenant.phone }}
            </a>
            <a
              v-if="whatsappLink"
              class="hero-pro__meta-item hero-pro__meta-link"
              :href="whatsappLink"
              target="_blank"
              rel="noopener"
            >
              <v-icon size="16" color="primary">mdi-whatsapp</v-icon>
              WhatsApp
            </a>
          </div>

          <div class="d-flex flex-wrap ga-3 mt-7">
            <v-btn
              v-if="hasBooking"
              color="primary"
              size="x-large"
              rounded="lg"
              elevation="2"
              :to="bookingTo"
            >
              <v-icon start>mdi-calendar-check</v-icon>
              {{ ctaLabel }}
            </v-btn>
            <v-btn
              v-if="whatsappLink"
              variant="outlined"
              size="x-large"
              rounded="lg"
              :href="whatsappLink"
              target="_blank"
              rel="noopener"
            >
              <v-icon start>mdi-whatsapp</v-icon>
              Escríbenos
            </v-btn>
            <v-btn
              v-else-if="hasCrm"
              variant="outlined"
              size="x-large"
              rounded="lg"
              :to="portalTo"
            >
              <v-icon start>mdi-account-heart</v-icon>
              Mi Portal
            </v-btn>
          </div>

          <div
            v-if="servicesCount || employeesCount || minPriceLabel"
            class="hero-pro__stats"
          >
            <span v-if="servicesCount" class="hero-pro__stat">
              <strong>{{ servicesCount }}</strong>
              {{ servicesCount === 1 ? 'servicio' : 'servicios' }}
            </span>
            <span v-if="employeesCount" class="hero-pro__stat">
              <strong>{{ employeesCount }}</strong>
              {{ employeesCount === 1 ? 'especialista' : 'especialistas' }}
            </span>
            <span v-if="minPriceLabel" class="hero-pro__stat">
              desde <strong>{{ minPriceLabel }}</strong>
            </span>
          </div>
        </div>

        <!-- Imagen / marca -->
        <div class="hero-pro__media">
          <div class="hero-pro__visual" :style="visualStyle">
            <div v-if="!coverUrl" class="hero-pro__visual-fallback">
              <v-avatar
                v-if="tenant.logo_url"
                :image="tenant.logo_url"
                size="84"
                class="hero-pro__visual-logo"
              />
              <v-avatar
                v-else
                color="primary"
                size="84"
                class="hero-pro__visual-logo"
              >
                <span class="text-white text-h4 font-weight-bold">
                  {{ (tenant.name || 'N')[0] }}
                </span>
              </v-avatar>
              <span class="hero-pro__visual-name portal-display">{{ tenant.name }}</span>
            </div>
          </div>

          <div v-if="hasBooking" class="hero-pro__floating-card">
            <v-icon size="22" color="primary">mdi-calendar-check</v-icon>
            <span>
              <strong>Reservación en línea</strong>
              <small>Elige servicio, fecha y hora en minutos</small>
            </span>
          </div>
        </div>
      </div>
    </v-container>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Tenant } from '@/shared/types/tenant.types';
import type { PublicPortalConfig } from '@/shared/types/portal.types';

const props = defineProps<{
  tenant: Tenant;
  config: PublicPortalConfig;
  whatsappLink: string;
  servicesCount: number;
  employeesCount: number;
  minPriceLabel: string | null;
}>();

const hasBooking = computed(() => !!props.tenant.modules?.appointments);
const hasCrm = computed(() => !!props.tenant.modules?.crm);
const bookingTo = computed(() => `/${props.tenant.slug}/booking`);
const portalTo = computed(() => `/${props.tenant.slug}/portal`);

const headline = computed(() => props.config.hero.headline.trim() || props.tenant.name);
const tagline = computed(
  () => props.config.hero.tagline.trim() || props.tenant.description || '',
);
const ctaLabel = computed(() => props.config.hero.ctaLabel.trim() || 'Reservar Cita');
const coverUrl = computed(() => props.config.hero.coverUrl);

const visualStyle = computed(() => {
  const cover = coverUrl.value;
  return cover
    ? { backgroundImage: `url(${cover})` }
    : {
        backgroundImage:
          'linear-gradient(140deg, rgb(var(--v-theme-primary)) 0%, rgb(var(--v-theme-secondary)) 100%)',
      };
});
</script>

<style scoped>
.relative {
  position: relative;
}

.hero-pro {
  padding: 52px 0 64px;
}

.hero-pro__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(380px, 100%), 1fr));
  gap: clamp(28px, 5vw, 56px);
  align-items: center;
}

.hero-pro__brand {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
}

.hero-pro__brand-name {
  font-weight: 700;
  font-size: 1.05rem;
  letter-spacing: -0.01em;
}

.hero-pro__title {
  font-size: clamp(2.2rem, 5vw, 3.4rem);
  font-weight: 700;
  line-height: 1.08;
  letter-spacing: -0.025em;
  margin: 0;
  color: rgb(var(--v-theme-on-surface));
}

.hero-pro__tagline {
  margin: 18px 0 0;
  font-size: 1.08rem;
  line-height: 1.65;
  color: rgb(var(--v-theme-on-surface), 0.72);
  max-width: 52ch;
}

.hero-pro__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 22px;
  margin-top: 22px;
  font-size: 13px;
  color: rgb(var(--v-theme-on-surface), 0.72);
}

.hero-pro__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.hero-pro__meta-link {
  color: inherit;
  text-decoration: none;
}

.hero-pro__meta-link:hover {
  color: rgb(var(--v-theme-primary));
}

.hero-pro__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 28px;
  margin-top: 34px;
  padding-top: 20px;
  border-top: 1px solid rgb(var(--v-border));
  font-size: 13px;
  color: rgb(var(--v-theme-on-surface), 0.62);
}

.hero-pro__stat strong {
  color: rgb(var(--v-theme-on-surface));
  font-variant-numeric: tabular-nums;
}

.hero-pro__media {
  position: relative;
}

.hero-pro__visual {
  aspect-ratio: 4 / 3;
  border-radius: 20px;
  overflow: hidden;
  background-size: cover;
  background-position: center;
  box-shadow: 0 24px 56px rgba(29, 29, 29, 0.14);
}

.hero-pro__visual-fallback {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 24px;
  text-align: center;
}

.hero-pro__visual-logo {
  border: 2px solid rgba(255, 255, 255, 0.7);
}

.hero-pro__visual-name {
  color: #fff;
  font-size: 1.4rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.hero-pro__floating-card {
  position: absolute;
  left: 18px;
  bottom: 18px;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: calc(100% - 36px);
  padding: 13px 18px 13px 15px;
  border-radius: 14px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 16px 38px rgba(29, 29, 29, 0.16);
  font-size: 13px;
  line-height: 1.35;
}

.hero-pro__floating-card strong {
  display: block;
  font-size: 13.5px;
}

.hero-pro__floating-card small {
  color: rgb(var(--v-theme-on-surface), 0.62);
}
</style>
