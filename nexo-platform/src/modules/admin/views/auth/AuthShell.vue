<template>
  <div class="auth-scene">
    <div class="auth-scene__atmosphere" aria-hidden="true">
      <span class="auth-scene__glow auth-scene__glow--one" />
      <span class="auth-scene__glow auth-scene__glow--two" />
      <span class="auth-scene__grid" />
      <span class="auth-scene__noise" />
    </div>

    <main class="auth-shell">
      <aside class="auth-brand" aria-hidden="true">
        <!-- Paisaje monocromo: misma identidad visual que la landing -->
        <svg
          class="auth-brand__scene"
          viewBox="0 0 640 460"
          preserveAspectRatio="xMidYMax slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="auth-far"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stop-color="#3b3b3b" />
              <stop offset="100%" stop-color="#2a2a2a" />
            </linearGradient>
            <linearGradient
              id="auth-mid"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stop-color="#202020" />
              <stop offset="100%" stop-color="#161616" />
            </linearGradient>
            <linearGradient
              id="auth-front"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stop-color="#0d0d0d" />
              <stop offset="100%" stop-color="#000000" />
            </linearGradient>
          </defs>
          <path
            d="M0 250 L90 176 L150 214 L232 150 L320 226 L400 168 L470 210 L560 158 L640 222 L640 460 L0 460 Z"
            fill="url(#auth-far)"
          />
          <path
            d="M0 320 L110 236 L196 300 L286 224 L372 306 L470 244 L556 312 L640 258 L640 460 L0 460 Z"
            fill="url(#auth-mid)"
          />
          <path
            d="M0 396 L120 322 L214 384 L320 300 L430 388 L524 330 L640 402 L640 460 L0 460 Z"
            fill="url(#auth-front)"
          />
        </svg>

        <div class="auth-brand__top">
          <div class="auth-brand__brand">
            <span class="auth-brand__monogram">N</span>
            <span class="auth-brand__wordmark">Nexo</span>
          </div>
          <span class="auth-brand__eyebrow">{{ eyebrow }}</span>
        </div>

        <div class="auth-brand__body">
          <span class="auth-brand__rule" />
          <p class="auth-brand__title">{{ headline }}</p>
          <p v-if="lead" class="auth-brand__lead">{{ lead }}</p>

          <ul v-if="points.length" class="auth-brand__points">
            <li v-for="(point, index) in points" :key="point.title" class="auth-brand__point">
              <span class="auth-brand__point-index">{{ String(index + 1).padStart(2, '0') }}</span>
              <span class="auth-brand__point-copy">
                <span class="auth-brand__point-title">{{ point.title }}</span>
                <span v-if="point.description" class="auth-brand__point-desc">
                  {{ point.description }}
                </span>
              </span>
            </li>
          </ul>
        </div>

        <footer v-if="footnote" class="auth-brand__foot">
          <span>{{ footnote }}</span>
        </footer>
      </aside>

      <section class="auth-panel">
        <header class="auth-panel__top">
          <div class="auth-panel__mobile-brand">
            <span class="auth-panel__mobile-monogram">N</span>
            <span class="auth-panel__mobile-name">Nexo</span>
          </div>

          <div v-if="switchLabel || switchAction" class="auth-panel__switch">
            <span v-if="switchLabel">{{ switchLabel }}</span>
            <router-link v-if="switchAction" :to="switchTo" class="auth-panel__switch-link">
              {{ switchAction }}
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M2 8h11M9.5 4.5 13 8l-3.5 3.5"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </router-link>
          </div>
        </header>

        <div class="auth-panel__content" :class="{ 'auth-panel__content--wide': wide }">
          <div class="auth-panel__content-inner">
            <slot />
          </div>
        </div>

        <footer v-if="footnote" class="auth-panel__foot">{{ footnote }}</footer>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
interface AuthPoint {
  title: string;
  description?: string;
}

withDefaults(
  defineProps<{
    eyebrow?: string;
    headline: string;
    lead?: string;
    points?: AuthPoint[];
    footnote?: string;
    switchLabel?: string;
    switchAction?: string;
    switchTo?: string;
    wide?: boolean;
  }>(),
  {
    eyebrow: '',
    lead: '',
    points: () => [],
    footnote: '',
    switchLabel: '',
    switchAction: '',
    switchTo: '/auth/login',
    wide: false,
  },
);
</script>

<style scoped lang="scss">
/* ============================================================
   Nexo auth — Split monocromo (estilo landing «Authentik»)
   Tinta negra sobre papel blanco, con grises finos.
   ============================================================ */
.auth-scene {
  --nx-onyx: #0a0a0a;
  --nx-onyx-deep: #000000;
  --nx-platinum: #f4f4f4;
  --nx-ink: #0a0a0a;
  --nx-orange: #0a0a0a; // compat: el acento ya es monocromo
  --nx-hairline: rgba(29, 29, 29, 0.12);
  --nx-hairline-strong: rgba(29, 29, 29, 0.22);
  --nx-surface: #ffffff;
  --nx-field: #ffffff;
  --nx-cta-bg: var(--nx-onyx);
  --nx-cta-fg: var(--nx-platinum);
  --nx-cta-shadow: rgba(10, 10, 10, 0.28);
  // Vuetify dentro de auth también en blanco y negro.
  --v-theme-primary: 10, 10, 10;
  --v-theme-secondary: 82, 82, 82;
  --v-theme-primary-darken-1: 38, 38, 38;
  --v-theme-primary-lighten-1: 115, 115, 115;
  --nx-motion: 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
  --nx-panel-pad: clamp(24px, 4vw, 56px);

  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  overflow-x: clip;
  background: rgb(var(--v-theme-background));
  color: rgb(var(--v-theme-on-surface));
  font-family: inherit;
}

:global(.v-theme--dark .auth-scene) {
  --nx-hairline: rgba(245, 245, 245, 0.12);
  --nx-hairline-strong: rgba(245, 245, 245, 0.22);
  --nx-surface: #262626;
  --nx-field: #2b2b2b;
  --nx-cta-bg: var(--nx-platinum);
  --nx-cta-fg: var(--nx-onyx);
  --nx-cta-shadow: rgba(0, 0, 0, 0.42);
}

/* ---------- Atmósfera CSS (sin imágenes) ---------- */
.auth-scene__atmosphere {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.auth-scene__glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
}

.auth-scene__glow--one {
  top: -160px;
  right: -120px;
  width: 440px;
  height: 440px;
  background: rgba(10, 10, 10, 0.05);
}

.auth-scene__glow--two {
  bottom: -180px;
  left: 34%;
  width: 400px;
  height: 400px;
  background: rgba(10, 10, 10, 0.03);
}

.auth-scene__grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(29, 29, 29, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(29, 29, 29, 0.045) 1px, transparent 1px);
  background-size: 52px 52px;
  mask-image: radial-gradient(72% 64% at 72% 28%, #000 0%, transparent 76%);
  -webkit-mask-image: radial-gradient(72% 64% at 72% 28%, #000 0%, transparent 76%);
}

:global(.v-theme--dark .auth-scene__grid) {
  background-image:
    linear-gradient(rgba(245, 245, 245, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(245, 245, 245, 0.05) 1px, transparent 1px);
}

.auth-scene__noise {
  position: absolute;
  inset: 0;
  opacity: 0.035;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
}

/* ---------- Split layout ---------- */
.auth-shell {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 44%) minmax(0, 1fr);
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
}

/* ---------- Panel de marca ---------- */
.auth-brand {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  padding: var(--nx-panel-pad);
  overflow: hidden;
  color: var(--nx-platinum);
  background:
    radial-gradient(90% 70% at 10% 0%, rgba(255, 255, 255, 0.1), transparent 56%),
    radial-gradient(80% 60% at 92% 100%, rgba(255, 255, 255, 0.05), transparent 60%),
    linear-gradient(160deg, #141414 0%, var(--nx-onyx) 46%, var(--nx-onyx-deep) 100%);
}

.auth-brand::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(224, 224, 224, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(224, 224, 224, 0.055) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: radial-gradient(80% 70% at 20% 20%, #000 0%, transparent 72%);
  -webkit-mask-image: radial-gradient(80% 70% at 20% 20%, #000 0%, transparent 72%);
  pointer-events: none;
}

.auth-brand::after {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0.05;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
  pointer-events: none;
}

.auth-brand > * {
  position: relative;
  z-index: 1;
}

.auth-brand > .auth-brand__scene {
  position: absolute;
  inset: auto 0 0 0;
  z-index: 0;
  width: 100%;
  height: min(58%, 430px);
  opacity: 0.55;
  pointer-events: none;
}

.auth-brand__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
}

.auth-brand__brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.auth-brand__monogram {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #ffffff;
  color: #0a0a0a;
  font-size: 15px;
  font-weight: 800;
  letter-spacing: -0.02em;
  box-shadow: 0 10px 28px rgba(255, 255, 255, 0.16);
}

.auth-brand__wordmark {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: #ffffff;
}

.auth-brand__eyebrow {
  max-width: 140px;
  padding-top: 3px;
  font-size: 9px;
  line-height: 1.5;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-align: right;
  text-transform: uppercase;
  color: rgba(224, 224, 224, 0.42);
}

.auth-brand__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  padding: clamp(40px, 8vh, 96px) 0;
}

.auth-brand__rule {
  width: 36px;
  height: 2px;
  margin-bottom: 24px;
  background: #ffffff;
}

.auth-brand__title {
  max-width: 12ch;
  margin: 0;
  font-size: clamp(2.2rem, 3.2vw, 3.6rem);
  font-weight: 700;
  line-height: 1.02;
  letter-spacing: -0.045em;
  color: #ffffff;
  text-wrap: balance;
}

.auth-brand__lead {
  max-width: 34ch;
  margin: 20px 0 0;
  font-size: clamp(13px, 1.1vw, 15px);
  line-height: 1.6;
  color: rgba(224, 224, 224, 0.62);
}

.auth-brand__points {
  max-width: 390px;
  margin: clamp(32px, 6vh, 64px) 0 0;
  padding: 0;
  list-style: none;
}

.auth-brand__point {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 12px;
  padding: 14px 0;
  border-top: 1px solid rgba(224, 224, 224, 0.12);
}

.auth-brand__point:last-child {
  border-bottom: 1px solid rgba(224, 224, 224, 0.12);
}

.auth-brand__point-index {
  padding-top: 2px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: rgba(244, 244, 244, 0.62);
}

.auth-brand__point-title {
  display: block;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.35;
  color: #ffffff;
}

.auth-brand__point-desc {
  display: block;
  margin-top: 2px;
  font-size: 11.5px;
  line-height: 1.45;
  color: rgba(224, 224, 224, 0.5);
}

.auth-brand__foot {
  padding-top: 20px;
  border-top: 1px solid rgba(224, 224, 224, 0.1);
  font-size: 10.5px;
  line-height: 1.5;
  color: rgba(224, 224, 224, 0.38);
}

/* ---------- Panel de formulario ---------- */
.auth-panel {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  overflow-y: auto;
  background: transparent;
}

.auth-panel__top {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  min-height: 76px;
  padding: 24px clamp(20px, 3.4vw, 48px);
}

.auth-panel__mobile-brand {
  display: none;
  align-items: center;
  gap: 8px;
}

.auth-panel__mobile-monogram {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--nx-ink, #0a0a0a);
  color: #ffffff;
  font-size: 13px;
  font-weight: 800;
}

.auth-panel__mobile-name {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.auth-panel__switch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
  margin-left: auto;
  font-size: 12px;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), 0.55);
}

.auth-panel__switch-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding-bottom: 1px;
  border-bottom: 1px solid transparent;
  color: rgb(var(--v-theme-on-surface));
  font-weight: 700;
  text-decoration: none;
  transition:
    border-color var(--nx-motion),
    color var(--nx-motion);
}

.auth-panel__switch-link:hover {
  border-color: currentColor;
}

.auth-panel__switch-link svg {
  width: 13px;
  height: 13px;
  transition: transform var(--nx-motion);
}

.auth-panel__switch-link:hover svg {
  transform: translateX(2px);
}

.auth-panel__content {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  justify-content: center;
  padding: clamp(20px, 3.5vh, 48px) clamp(20px, 4vw, 56px);
}

.auth-panel__content-inner {
  width: 100%;
  max-width: 460px;
  margin-inline: auto;
}

.auth-panel__content--wide .auth-panel__content-inner {
  max-width: 560px;
}

.auth-panel__foot {
  display: none;
  flex: 0 0 auto;
  padding: 0 20px calc(18px + env(safe-area-inset-bottom, 0px));
  font-size: 10.5px;
  line-height: 1.5;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), 0.4);
}

/* ---------- Entrada ---------- */
@media (prefers-reduced-motion: no-preference) {
  .auth-brand__body {
    animation: auth-rise 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .auth-brand__foot {
    animation: auth-fade 0.7s ease-out 0.16s both;
  }

  .auth-panel__content-inner {
    animation: auth-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.06s both;
  }
}

@keyframes auth-rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes auth-fade {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

/* ---------- Responsive ---------- */
@media (max-width: 1023px) {
  .auth-shell {
    grid-template-columns: minmax(0, 40%) minmax(0, 1fr);
  }

  .auth-brand__title {
    font-size: clamp(2rem, 4vw, 2.8rem);
  }

  .auth-brand__lead {
    display: none;
  }
}

@media (max-width: 899px) {
  .auth-shell {
    grid-template-columns: minmax(0, 1fr);
  }

  .auth-brand {
    display: none;
  }

  .auth-panel {
    height: auto;
    min-height: 100vh;
    min-height: 100dvh;
    overflow: visible;
  }

  .auth-panel__top {
    justify-content: space-between;
    min-height: 0;
    padding: 20px 20px 10px;
  }

  .auth-panel__mobile-brand {
    display: flex;
  }

  .auth-panel__content {
    flex: 1 0 auto;
    justify-content: flex-start;
    padding: 12px 16px 24px;
  }

  .auth-panel__content-inner {
    max-width: 520px;
  }

  .auth-panel__foot {
    display: block;
  }
}

@media (max-width: 420px) {
  .auth-panel__switch {
    gap: 4px;
    font-size: 11px;
  }

  .auth-panel__content {
    padding-inline: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-scene *,
  .auth-scene *::before,
  .auth-scene *::after {
    animation-duration: 0.001ms !important;
    transition-duration: 0.001ms !important;
  }
}
</style>
