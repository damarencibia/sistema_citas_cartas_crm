<template>
  <section id="como-funciona" class="nx-section">
    <div class="nx-container">
      <div class="nx-how__head reveal">
        <p class="nx-eyebrow">Así de simple</p>
        <h2 class="nx-title nx-how__title">Pon tu negocio en marcha<br />en tres pasos.</h2>
      </div>

      <div class="nx-how__steps">
        <div
          v-for="(step, i) in steps"
          :key="step.title"
          class="how-step reveal"
          :class="`reveal-delay-${i + 1}`"
        >
          <div class="how-step__number">{{ String(i + 1).padStart(2, '0') }}</div>
          <h3 class="how-step__title">{{ step.title }}</h3>
          <p class="how-step__text">{{ step.text }}</p>
        </div>
      </div>

      <div class="nx-how__cta reveal reveal-delay-4">
        <router-link to="/auth/register" class="nx-link-arrow">
          Da el primer paso hoy
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </router-link>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const steps = [
  {
    title: 'Crea tu cuenta',
    text: 'Regístrate gratis en minutos. Sin tarjeta de crédito y sin compromisos.',
  },
  {
    title: 'Configura tu negocio',
    text: 'Añade tus servicios, horarios y equipo. Deja que Nexo haga el resto.',
  },
  {
    title: 'Recibe reservas',
    text: 'Tus clientes reservan online 24/7. Tú solo te dedicas a tu negocio.',
  },
];
</script>

<style scoped>
.nx-how__head {
  max-width: 620px;
  margin-bottom: clamp(40px, 5vw, 64px);
}

.nx-how__title {
  margin-top: 18px;
}

.nx-how__steps {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: clamp(24px, 4vw, 48px);
}

.how-step {
  position: relative;
  padding-top: 30px;
  border-top: 1px solid var(--nx-gray-200);
}

.how-step__number {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--nx-gray-400);
  margin-bottom: 18px;
}

.how-step__title {
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  margin: 0 0 10px;
}

.how-step__text {
  font-size: 0.94rem;
  line-height: 1.62;
  color: var(--nx-gray-600);
  margin: 0;
}

.nx-how__cta {
  margin-top: clamp(40px, 5vw, 60px);
}

@media (max-width: 760px) {
  .nx-how__steps {
    grid-template-columns: 1fr;
    gap: 28px;
  }
}
</style>
