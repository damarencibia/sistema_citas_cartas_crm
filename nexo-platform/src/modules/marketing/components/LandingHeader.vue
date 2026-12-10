<template>
  <header class="nx-header" :class="{ 'nx-header--solid': scrolled }">
    <div class="nx-container nx-header__inner">
      <a href="#top" class="nx-brand" aria-label="Nexo — inicio">
        <span class="nx-brand__mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <path d="M4 20V4l16 16V4" stroke="currentColor" stroke-width="2.1"
              stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
        <span class="nx-brand__name">Nexo</span>
      </a>

      <nav class="nx-nav" aria-label="Principal">
        <a href="#funciones" class="nx-nav__link">Funciones</a>
        <a href="#como-funciona" class="nx-nav__link">Cómo funciona</a>
        <a href="#plataforma" class="nx-nav__link">La plataforma</a>
      </nav>

      <div class="nx-header__actions">
        <router-link to="/auth/login" class="nx-nav__link nx-nav__link--auth">
          Iniciar sesión
        </router-link>
        <router-link to="/auth/register" class="nx-btn nx-btn--dark nx-header__cta">
          Comenzar gratis
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </router-link>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';

const scrolled = ref(false);

function onScroll() {
  scrolled.value = window.scrollY > 12;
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
.nx-header {
  position: fixed;
  inset: 0 0 auto 0;
  z-index: 40;
  transition:
    background 0.25s ease,
    border-color 0.25s ease,
    box-shadow 0.25s ease;
  border-bottom: 1px solid transparent;
}

.nx-header--solid {
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(14px);
  border-bottom-color: var(--nx-gray-200);
}

.nx-header__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  height: 72px;
}

.nx-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--nx-ink);
}

.nx-brand__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1.5px solid var(--nx-ink);
  border-radius: 9px;
}

.nx-brand__name {
  font-weight: 700;
  font-size: 1.15rem;
  letter-spacing: -0.02em;
}

.nx-nav {
  display: flex;
  align-items: center;
  gap: 30px;
}

.nx-nav__link {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--nx-ink-soft);
  text-decoration: none;
  transition: color 0.18s ease;
}

.nx-nav__link:hover {
  color: var(--nx-ink);
}

.nx-header__actions {
  display: flex;
  align-items: center;
  gap: 18px;
}

.nx-header__cta {
  padding: 11px 20px;
  font-size: 11.5px;
}

@media (max-width: 860px) {
  .nx-nav {
    display: none;
  }

  .nx-nav__link--auth {
    display: none;
  }
}

@media (max-width: 480px) {
  .nx-header__cta {
    padding: 10px 16px;
  }
}
</style>
