<template>
  <div class="nx-landing">
    <LandingHeader />

    <main>
      <LandingHero />
      <LandingFeatures />
      <LandingHowItWorks />
      <LandingFramework />
      <LandingCTA />
    </main>

    <LandingFooter />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, nextTick } from 'vue';
import { useReveal } from '@/shared/composables/useReveal';
import LandingHeader from '../components/LandingHeader.vue';
import LandingHero from '../components/LandingHero.vue';
import LandingFeatures from '../components/LandingFeatures.vue';
import LandingHowItWorks from '../components/LandingHowItWorks.vue';
import LandingFramework from '../components/LandingFramework.vue';
import LandingCTA from '../components/LandingCTA.vue';
import LandingFooter from '../components/LandingFooter.vue';

const { observeReveal } = useReveal();

const TITLE = 'Nexo — Gestión de citas, clientes y eventos para tu negocio';
const DESCRIPTION =
  'Nexo es la plataforma para gestionar citas, clientes, eventos y tu página pública con reservas online. Simple, honesto y potente.';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

onMounted(async () => {
  document.title = TITLE;
  upsertMeta('name', 'description', DESCRIPTION);
  upsertMeta('property', 'og:title', TITLE);
  upsertMeta('property', 'og:description', DESCRIPTION);
  upsertMeta('property', 'og:type', 'website');

  await nextTick();
  observeReveal();
});

onBeforeUnmount(() => {
  document.title = 'Nexo Platform';
});
</script>
