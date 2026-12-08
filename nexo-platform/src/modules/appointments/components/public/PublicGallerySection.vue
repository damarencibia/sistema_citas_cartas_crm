<template>
  <section id="galeria" class="py-16 portal-section">
    <v-container max-width="1100">
      <div class="text-center mb-10 reveal">
        <h2 class="text-h4 text-md-h3 font-weight-bold portal-display">Galería</h2>
        <p class="text-body-1 text-medium-emphasis mt-2">
          Momentos y trabajos de nuestro espacio.
        </p>
      </div>

      <div class="public-gallery__grid">
        <router-link
          v-for="(svc, i) in services"
          :key="svc.id"
          class="public-gallery__item reveal"
          :class="`reveal-delay-${(i % 3) + 1}`"
          :to="`/${slug}/booking`"
          :aria-label="`Reservar ${svc.name}`"
        >
          <img
            class="public-gallery__img"
            :src="svc.image_url ?? ''"
            :alt="svc.name"
            loading="lazy"
          >
          <span class="public-gallery__shade">
            <span class="public-gallery__name">{{ svc.name }}</span>
            <span class="public-gallery__meta">
              {{ svc.duration_minutes }} min ·
              {{ formatPrice(svc.price, svc.currency) }}
            </span>
          </span>
        </router-link>
      </div>
    </v-container>
  </section>
</template>

<script setup lang="ts">
import type { Service } from '../../types/service.types';

defineProps<{
  services: Service[];
  slug: string;
}>();

function formatPrice(centavos: number, currency = 'CUP'): string {
  return `$${(centavos / 100).toFixed(2)} ${currency}`;
}
</script>

<style scoped>
.public-gallery__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
  gap: 16px;
}

.public-gallery__item {
  position: relative;
  display: block;
  border-radius: 16px;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  background: rgb(var(--v-theme-surface-variant));
}

.public-gallery__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}

.public-gallery__item:hover .public-gallery__img {
  transform: scale(1.05);
}

.public-gallery__shade {
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 36px 16px 14px;
  background: linear-gradient(180deg, transparent, rgba(10, 10, 12, 0.72));
  color: #fff;
}


.public-gallery__name {
  font-weight: 700;
  font-size: 15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.public-gallery__meta {
  font-size: 12px;
  opacity: 0.85;
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .public-gallery__img,
  .public-gallery__shade {
    transition: none;
  }

  .public-gallery__shade {
    transform: none;
  }
}
</style>
