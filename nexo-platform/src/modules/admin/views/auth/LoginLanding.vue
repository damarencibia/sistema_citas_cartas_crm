<template>
  <div class="landing">
    <header class="landing-header">
      <h1 class="landing-title">Nexo</h1>
      <p class="landing-subtitle">Plataforma de gestión</p>
      <p class="landing-lead">Tu negocio, en orden.</p>
    </header>

    <section class="landing-desktop" v-if="!isMobile">
      <div class="landing-actions">
        <router-link to="/auth/login" class="btn-login" aria-label="Iniciar sesión">
          Acceder
        </router-link>
      </div>
    </section>

    <section class="landing-mobile" v-else>
      <div class="mobile-hero">
        <h2 class="mobile-title">Nexo</h2>
        <p class="mobile-sub">Plataforma de gestión</p>
        <p class="mobile-lead">Tu negocio, en orden.</p>
      </div>
      <div class="mobile-actions">
        <router-link to="/auth/login" class="btn-login-mobile" aria-label="Iniciar sesión">
          Acceder
        </router-link>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useDisplay } from 'vuetify';
import { ref as vueRef } from 'vue';

const { smAndDown } = useDisplay();
const isMobile = computed(() => smAndDown.value);
</script>

<style scoped>
.landing {
  font-family:
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    Roboto,
    Arial,
    sans-serif;
  color: #1d1d1f;
  background: #f5f5f7;
}

.landing-header {
  text-align: center;
  padding: 60px 20px;
}
.landing-title {
  font-size: 48px;
  font-weight: 700;
  margin-bottom: 8px;
}
.landing-subtitle {
  font-size: 20px;
  color: #86868b;
  margin-bottom: 16px;
}
.landing-lead {
  font-size: 16px;
  color: #86868b;
}

/* Desktop section */
.landing-desktop {
  max-width: 960px;
  margin: 0 auto;
  padding: 40px 20px;
}
.landing-actions {
  display: flex;
  justify-content: center;
}
.btn-login {
  display: inline-block;
  padding: 12px 28px;
  background: #007aff;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  border-radius: 0;
  text-decoration: none;
  transition: background 0.2s;
}
.btn-login:hover {
  background: #005fab;
}

/* Mobile section */
.landing-mobile {
  padding: 40px 16px;
  text-align: center;
}
.mobile-hero {
  margin-bottom: 40px;
}
.mobile-title {
  font-size: 36px;
  font-weight: 700;
  margin-bottom: 8px;
}
.mobile-sub {
  font-size: 18px;
  color: #86868b;
  margin-bottom: 8px;
}
.mobile-lead {
  font-size: 15px;
  color: #86868b;
}
.mobile-actions {
  display: flex;
  justify-content: center;
}
.btn-login-mobile {
  display: inline-block;
  padding: 14px 32px;
  background: #007aff;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  border-radius: 0;
  text-decoration: none;
  transition: background 0.2s;
}
.btn-login-mobile:hover {
  background: #005fab;
}
</style>
