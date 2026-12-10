<template>
  <section id="empezar" class="nx-cta">
    <div class="nx-container nx-cta__grid">
      <div class="nx-cta__copy reveal">
        <p class="nx-eyebrow nx-cta__eyebrow">Empieza hoy</p>
        <h2 class="nx-display nx-cta__title">Tu negocio,<br />en orden.</h2>
        <p class="nx-cta__lead">
          Únete a los negocios que ya gestionan citas, clientes y eventos
          con Nexo. Sin permanencia, sin letra pequeña.
        </p>
        <ul class="nx-cta__list">
          <li v-for="item in perks" :key="item">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
              <path d="M4 12.5l5 5L20 6.5" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            {{ item }}
          </li>
        </ul>
      </div>

      <div class="nx-cta__card reveal reveal-delay-2">
        <template v-if="!submitted">
          <h3 class="nx-cta__form-title">Crea tu cuenta</h3>
          <p class="nx-cta__form-sub">Empieza gratis. Sin tarjeta de crédito.</p>

          <form class="nx-form" @submit.prevent="submit">
            <label class="nx-field">
              <span class="nx-field__label">Nombre</span>
              <input
                v-model.trim="form.name"
                type="text"
                class="nx-field__input"
                placeholder="Tu nombre"
                autocomplete="given-name"
                required
              />
            </label>

            <label class="nx-field">
              <span class="nx-field__label">Email</span>
              <input
                v-model.trim="form.email"
                type="email"
                class="nx-field__input"
                placeholder="tu@negocio.com"
                autocomplete="email"
                required
              />
            </label>

            <label class="nx-check">
              <input v-model="form.accepted" type="checkbox" required />
              <span>
                Acepto los <a href="#terminos" @click.prevent>términos de servicio</a>
                y la <a href="#privacidad" @click.prevent>política de privacidad</a>.
              </span>
            </label>

            <p v-if="error" class="nx-form__error" role="alert">{{ error }}</p>

            <button type="submit" class="nx-btn nx-btn--dark nx-btn--block" :disabled="loading">
              <template v-if="loading">Creando…</template>
              <template v-else>
                Comenzar gratis
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2"
                    stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </template>
            </button>
          </form>
        </template>

        <template v-else>
          <div class="nx-cta__done">
            <span class="nx-cta__done-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none">
                <path d="M4 12.5l5 5L20 6.5" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
            <h3 class="nx-cta__form-title">¡Gracias, {{ form.name || 'crack' }}!</h3>
            <p class="nx-cta__form-sub">
              Hemos recibido tus datos. Continúa para crear tu cuenta y empezar
              a configurar tu negocio.
            </p>
            <router-link to="/auth/register" class="nx-btn nx-btn--dark nx-btn--block">
              Continuar al registro
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </router-link>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';

const perks = [
  'Acceso completo desde el primer día',
  'Configúralo en minutos, sin código',
  'Cancela cuando quieras',
];

const form = reactive({
  name: '',
  email: '',
  accepted: false,
});

const loading = ref(false);
const submitted = ref(false);
const error = ref('');

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function submit() {
  error.value = '';
  if (!form.name) {
    error.value = 'Dinos tu nombre para continuar.';
    return;
  }
  if (!emailRe.test(form.email)) {
    error.value = 'Introduce un email válido.';
    return;
  }
  if (!form.accepted) {
    error.value = 'Debes aceptar los términos para continuar.';
    return;
  }
  loading.value = true;
  // Envío simulado: la captación real se concreta en el registro.
  setTimeout(() => {
    loading.value = false;
    submitted.value = true;
  }, 600);
}
</script>

<style scoped>
.nx-cta {
  position: relative;
  background: #0a0a0a;
  color: #fff;
  padding-block: clamp(64px, 9vw, 118px);
  overflow: hidden;
}

.nx-cta__grid {
  display: grid;
  grid-template-columns: 1fr 0.92fr;
  gap: clamp(36px, 6vw, 80px);
  align-items: center;
}

.nx-cta__eyebrow {
  color: rgba(255, 255, 255, 0.6);
}

.nx-cta__title {
  margin-top: 18px;
  color: #fff;
  font-size: clamp(2.4rem, 5.4vw, 4rem);
}

.nx-cta__lead {
  margin-top: 20px;
  max-width: 44ch;
  font-size: 1.02rem;
  line-height: 1.65;
  color: rgba(255, 255, 255, 0.72);
}

.nx-cta__list {
  list-style: none;
  margin: 30px 0 0;
  padding: 0;
  display: grid;
  gap: 14px;
}

.nx-cta__list li {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.95rem;
  color: rgba(255, 255, 255, 0.9);
}

.nx-cta__list svg {
  color: #fff;
  flex: none;
}

.nx-cta__card {
  background: #fff;
  color: var(--nx-ink);
  border-radius: var(--nx-radius);
  padding: clamp(26px, 3.4vw, 40px);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.4);
}

.nx-cta__form-title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.nx-cta__form-sub {
  margin: 8px 0 0;
  font-size: 0.9rem;
  color: var(--nx-gray-500);
}

.nx-form {
  margin-top: 24px;
  display: grid;
  gap: 16px;
}

.nx-field {
  display: block;
}

.nx-field__label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--nx-gray-500);
  margin-bottom: 8px;
}

.nx-field__input {
  width: 100%;
  padding: 13px 15px;
  border: 1px solid var(--nx-gray-300);
  border-radius: 10px;
  font-family: inherit;
  font-size: 0.95rem;
  color: var(--nx-ink);
  background: var(--nx-paper);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.nx-field__input::placeholder {
  color: var(--nx-gray-400);
}

.nx-field__input:focus {
  outline: none;
  border-color: var(--nx-ink);
  box-shadow: 0 0 0 3px rgba(10, 10, 10, 0.08);
}

.nx-check {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 0.82rem;
  line-height: 1.5;
  color: var(--nx-gray-600);
}

.nx-check input {
  margin-top: 2px;
  accent-color: #0a0a0a;
  flex: none;
}

.nx-check a {
  color: var(--nx-ink);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.nx-form__error {
  margin: 0;
  font-size: 0.82rem;
  color: #c0392b;
}

.nx-cta__done {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.nx-cta__done-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #0a0a0a;
  color: #fff;
  margin-bottom: 8px;
}

.nx-cta__done .nx-btn {
  margin-top: 18px;
}

@media (max-width: 900px) {
  .nx-cta__grid {
    grid-template-columns: 1fr;
  }
}
</style>
