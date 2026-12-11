<template>
  <div class="auth-scene">
    <main class="auth-shell">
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

// La escena oscura de marca (aside negro + atmósfera) fue eliminada a
// propósito: el shell de auth es ahora una tarjeta centrada sobre el
// fondo del tema. Las props de marca se mantienen por compatibilidad
// con las escenas existentes aunque ya no se renderizan.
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

<style scoped>
.auth-scene {
  --nx-motion: 180ms ease;

  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background:
    radial-gradient(720px 400px at 50% -10%, rgb(var(--v-theme-primary) / 0.06), transparent 60%),
    rgb(var(--v-theme-background));
}

.auth-shell {
  width: min(560px, 100%);
}

.auth-panel {
  display: flex;
  flex-direction: column;
  border: 1px solid rgb(var(--v-theme-on-surface) / 0.09);
  border-radius: 24px;
  background: rgb(var(--v-theme-surface));
  box-shadow:
    0 2px 6px rgb(15 23 42 / 0.05),
    0 24px 48px -20px rgb(15 23 42 / 0.18);
  overflow: hidden;
}

.auth-panel__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 0;
}

.auth-panel__mobile-brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.auth-panel__mobile-monogram {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: linear-gradient(
    135deg,
    rgb(var(--v-theme-primary)),
    rgb(var(--v-theme-primary) / 0.6)
  );
  color: #ffffff;
  font-size: 13px;
  font-weight: 800;
}

.auth-panel__mobile-name {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: rgb(var(--v-theme-on-surface));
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
  color: rgb(var(--v-theme-on-surface) / 0.55);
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
  padding: 26px 28px 30px;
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
  padding: 0 24px 20px;
  font-size: 11px;
  line-height: 1.5;
  text-align: center;
  color: rgb(var(--v-theme-on-surface) / 0.45);
}

@media (max-width: 480px) {
  .auth-scene {
    padding: 0;
    align-items: stretch;
  }

  .auth-panel {
    border: none;
    border-radius: 0;
    box-shadow: none;
    min-height: 100dvh;
  }

  .auth-panel__content {
    padding: 22px 20px 26px;
  }
}
</style>
