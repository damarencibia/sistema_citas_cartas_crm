<template>
  <section id="funciones" class="nx-section nx-section--soft">
    <div class="nx-container">
      <div class="nx-features__head reveal">
        <p class="nx-eyebrow">Todo en un solo lugar</p>
        <h2 class="nx-title nx-features__title">
          Empieza tu camino.<br />
          <span class="nx-muted">Con las herramientas correctas.</span>
        </h2>
        <p class="nx-lead nx-features__lead">
          Nexo reúne gestión de citas, clientes, eventos y tu página web pública
          en una sola plataforma, sin complicaciones.
        </p>
      </div>

      <div class="nx-grid-4 nx-features__grid">
        <article
          v-for="(feature, i) in features"
          :key="feature.title"
          class="nx-card feature reveal"
          :class="`reveal-delay-${i + 1}`"
        >
          <span class="nx-icon-badge">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"
              v-html="feature.icon" />
          </span>
          <h3 class="feature__title">{{ feature.title }}</h3>
          <p class="feature__text">{{ feature.text }}</p>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
interface Feature {
  title: string;
  text: string;
  icon: string;
}

const features: Feature[] = [
  {
    title: 'Gestión de citas',
    text: 'Agenda inteligente, recordatorios automáticos y lista de espera. Tus clientes reservan en segundos.',
    icon:
      '<rect x="3" y="4.5" width="18" height="16" rx="2.5" stroke="currentColor" stroke-width="1.6"/><path d="M3 9h18M8 3v3M16 3v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M12 13v3l2 1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    title: 'CRM y clientes',
    text: 'Fichas de clientes, seguimiento, etiquetas y fidelización. Conoce a quien confía en ti.',
    icon:
      '<circle cx="9" cy="8" r="3.2" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 19c.6-3 2.9-4.6 5.5-4.6s4.9 1.6 5.5 4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M16 5.2a3 3 0 0 1 0 5.6M17.5 14.6c2 .5 3.3 2 3.7 4.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
  {
    title: 'Eventos',
    text: 'Crea y gestiona eventos, controla registros y listas de espera desde un solo lugar.',
    icon:
      '<path d="M4 8.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2V9a2.5 2.5 0 0 0 0 5v.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V14a2.5 2.5 0 0 0 0-5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 6.5v10" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2.4" stroke-linecap="round"/>',
  },
  {
    title: 'Portal público',
    text: 'Tu página web profesional con reservas online automáticas. Sin código, sin complicaciones.',
    icon:
      '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
];
</script>

<style scoped>
.nx-features__head {
  max-width: 640px;
  margin-bottom: clamp(36px, 5vw, 60px);
}

.nx-features__title {
  margin-top: 18px;
}

.nx-features__lead {
  margin-top: 18px;
  max-width: 54ch;
}

.feature {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.feature__title {
  font-size: 1.12rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  margin: 4px 0 0;
}

.feature__text {
  font-size: 0.94rem;
  line-height: 1.6;
  color: var(--nx-gray-600);
  margin: 0;
}
</style>
