<template>
  <section id="top" class="nx-hero">
    <div class="nx-container nx-hero__grid">
      <div class="nx-hero__copy">
        <p class="nx-eyebrow reveal">Plataforma de gestión para negocios</p>

        <h1 class="nx-display nx-title--hero nx-hero__title reveal reveal-delay-1">
          Bienvenido a<br />
          <span class="nx-hero__brand">Nexo.</span>
        </h1>

        <p class="nx-lead nx-hero__lead reveal reveal-delay-2">
          Gestiona citas, clientes y eventos en una sola plataforma.
          Simple, honesto y potente — para que dediques tu tiempo a lo que de verdad importa.
        </p>

        <div class="nx-hero__actions reveal reveal-delay-3">
          <router-link to="/auth/register" class="nx-btn nx-btn--dark">
            Comenzar gratis
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </router-link>
          <a href="#como-funciona" class="nx-btn nx-btn--ghost">Ver cómo funciona</a>
        </div>

        <p class="nx-hero__note reveal reveal-delay-4">
          Sin tarjeta de crédito · Configúralo en minutos
        </p>
      </div>

      <div class="nx-hero__media reveal reveal-delay-2">
        <figure class="nx-hero__figure">
          <!-- Paisaje monocromo: identidad visual de la marca -->
          <svg
            class="nx-monoscale"
            viewBox="0 0 640 460"
            preserveAspectRatio="xMidYMid slice"
            role="img"
            aria-label="Paisaje de montañas en blanco y negro"
          >
            <defs>
              <linearGradient id="nx-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#f4f4f4" />
                <stop offset="100%" stop-color="#e9e9e9" />
              </linearGradient>
              <linearGradient id="nx-far" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#e2e2e2" />
                <stop offset="100%" stop-color="#cfcfcf" />
              </linearGradient>
              <linearGradient id="nx-mid" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#a9a9a9" />
                <stop offset="100%" stop-color="#8d8d8d" />
              </linearGradient>
              <linearGradient id="nx-front" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#4b4b4b" />
                <stop offset="100%" stop-color="#1d1d1d" />
              </linearGradient>
            </defs>

            <rect width="640" height="460" fill="url(#nx-sky)" />
            <circle cx="486" cy="108" r="46" fill="#ffffff" opacity="0.85" />

            <!-- Cadena lejana -->
            <path d="M0 250 L90 176 L150 214 L232 150 L320 226 L400 168 L470 210 L560 158 L640 222 L640 460 L0 460 Z"
              fill="url(#nx-far)" />
            <!-- Cadena media -->
            <path d="M0 320 L110 236 L196 300 L286 224 L372 306 L470 244 L556 312 L640 258 L640 460 L0 460 Z"
              fill="url(#nx-mid)" opacity="0.94" />
            <!-- Cadena frontal -->
            <path d="M0 396 L120 322 L214 384 L320 300 L430 388 L524 330 L640 402 L640 460 L0 460 Z"
              fill="url(#nx-front)" />

            <!-- Niebla -->
            <rect x="0" y="300" width="640" height="46" fill="#ffffff" opacity="0.18" />
            <rect x="0" y="358" width="640" height="30" fill="#ffffff" opacity="0.12" />
          </svg>

          <figcaption class="nx-hero__caption">
            <span class="nx-hero__caption-dot" aria-hidden="true"></span>
            Hecho para negocios que crecen
          </figcaption>
        </figure>
      </div>
    </div>
  </section>
</template>

<style scoped>
.nx-hero {
  position: relative;
  padding-top: clamp(112px, 14vw, 168px);
  padding-bottom: clamp(56px, 8vw, 100px);
  background:
    radial-gradient(60% 50% at 82% 8%, rgba(10, 10, 10, 0.05), transparent 60%),
    var(--nx-paper);
}

.nx-hero__grid {
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  gap: clamp(32px, 5vw, 72px);
  align-items: center;
}

.nx-hero__brand {
  display: inline-block;
}

.nx-hero__lead {
  margin-top: clamp(20px, 2.5vw, 30px);
  max-width: 46ch;
}

.nx-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: clamp(26px, 3vw, 38px);
}

.nx-hero__note {
  margin-top: 20px;
  font-size: 12.5px;
  letter-spacing: 0.02em;
  color: var(--nx-gray-500);
}

.nx-hero__media {
  position: relative;
}

.nx-hero__figure {
  position: relative;
  margin: 0;
  aspect-ratio: 4 / 3.4;
  border-radius: var(--nx-radius);
  overflow: hidden;
  border: 1px solid var(--nx-gray-200);
  box-shadow: 0 30px 70px rgba(10, 10, 10, 0.14);
}

.nx-monoscale {
  display: block;
  width: 100%;
  height: 100%;
}

.nx-hero__caption {
  position: absolute;
  right: 14px;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--nx-ink);
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid rgba(10, 10, 10, 0.08);
  border-radius: 999px;
  backdrop-filter: blur(6px);
}

.nx-hero__caption-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--nx-ink);
}

@media (max-width: 900px) {
  .nx-hero__grid {
    grid-template-columns: 1fr;
  }

  .nx-hero__media {
    order: -1;
    max-width: 520px;
  }

  .nx-hero__figure {
    aspect-ratio: 16 / 10;
  }
}
</style>
