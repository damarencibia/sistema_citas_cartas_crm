<template>
  <section id="plataforma" class="nx-section">
    <div class="nx-container nx-framework__grid">
      <div class="nx-framework__intro reveal">
        <p class="nx-eyebrow">La plataforma Nexo</p>
        <h2 class="nx-title nx-framework__title">
          Una base sólida para<br />hacer crecer tu negocio.
        </h2>
        <p class="nx-lead nx-framework__lead">
          No es solo software. Es la manera de trabajar con honestidad,
          intención y foco en las personas que confían en ti.
        </p>
        <router-link to="/auth/register" class="nx-btn nx-btn--dark nx-framework__cta">
          Empieza hoy
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </router-link>
      </div>

      <div class="nx-framework__pillars">
        <article
          v-for="(pillar, i) in pillars"
          :key="pillar.title"
          class="pillar reveal"
          :class="`reveal-delay-${i + 1}`"
        >
          <span class="pillar__index">{{ String(i + 1).padStart(2, '0') }}</span>
          <h3 class="pillar__title">{{ pillar.title }}</h3>
          <p class="pillar__text">{{ pillar.text }}</p>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const pillars = [
  {
    title: 'Eficiencia',
    text: 'Automatiza tareas repetitivas y enfócate en lo que de verdad importa.',
  },
  {
    title: 'Profesionalismo',
    text: 'Dale a tu negocio una imagen profesional con herramientas de primera clase.',
  },
  {
    title: 'Comunidad',
    text: 'Conecta con otros emprendedores y aprende de sus experiencias.',
  },
  {
    title: 'Crecimiento',
    text: 'Escala tu negocio con datos claros y herramientas que crecen contigo.',
  },
];
</script>

<style scoped>
.nx-framework__grid {
  display: grid;
  grid-template-columns: 0.95fr 1.05fr;
  gap: clamp(36px, 6vw, 80px);
  align-items: start;
}

.nx-framework__title {
  margin-top: 18px;
}

.nx-framework__lead {
  margin-top: 18px;
  max-width: 44ch;
}

.nx-framework__cta {
  margin-top: 30px;
}

.nx-framework__pillars {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
  background: var(--nx-gray-200);
  border: 1px solid var(--nx-gray-200);
  border-radius: var(--nx-radius);
  overflow: hidden;
}

.pillar {
  padding: clamp(22px, 3vw, 32px);
  background: var(--nx-paper);
}

.pillar__index {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--nx-gray-400);
}

.pillar__title {
  margin: 16px 0 10px;
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.pillar__text {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.6;
  color: var(--nx-gray-600);
}

@media (max-width: 900px) {
  .nx-framework__grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .nx-framework__pillars {
    grid-template-columns: 1fr;
  }
}
</style>
