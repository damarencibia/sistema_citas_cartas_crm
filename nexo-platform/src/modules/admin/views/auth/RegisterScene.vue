<template>
  <AuthShell
    :eyebrow="content.panelEyebrow"
    :headline="content.headline"
    :lead="content.lead"
    :points="content.points"
    :footnote="content.footnote"
    :switch-label="content.switchLabel"
    :switch-action="content.switchAction"
    switch-to="/auth/login"
    wide
  >
    <form class="auth-form" novalidate @submit.prevent="onSubmit">
      <header class="auth-form__head">
        <span class="auth-eyebrow">{{ content.formEyebrow }}</span>
        <h1 class="auth-title">{{ content.title }}</h1>
        <p class="auth-sub">{{ content.subtitle }}</p>
      </header>

      <p v-if="authError" class="auth-alert" role="alert">
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle
            cx="8"
            cy="8"
            r="6.5"
            stroke="currentColor"
            stroke-width="1.4"
          />
          <path
            d="M8 4.8v3.6M8 11.2h.01"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
        <span>{{ authError }}</span>
      </p>

      <p v-if="hasActiveSession" class="auth-notice" role="status">
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle
            cx="8"
            cy="8"
            r="6.5"
            stroke="currentColor"
            stroke-width="1.4"
          />
          <path
            d="M8 7.2v4M8 4.6h.01"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
        <span>{{ content.sessionNotice }}</span>
      </p>

      <section class="auth-section">
        <div class="auth-section__head">
          <span class="auth-section__index">01</span>
          <span class="auth-section__label">{{ content.sections.business }}</span>
          <span class="auth-section__rule" aria-hidden="true" />
        </div>

        <div class="auth-field">
          <label class="auth-field__label" for="register-business">
            {{ content.labels.businessName }}
          </label>
          <div class="auth-field__shell" :class="{ 'is-error': !!errors.businessName }">
            <svg
              class="auth-field__icon"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 5.5V13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V5.5M6.5 14V10h3v4M1 5.5l1.2-2.4A1 1 0 0 1 3.1 2.5h9.8a1 1 0 0 1 .9.6L15 5.5M5.8 5.5h4.4"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <input
              id="register-business"
              ref="businessNameRef"
              v-model="form.businessName"
              class="auth-field__input"
              type="text"
              :placeholder="content.placeholders.businessName"
              autocomplete="organization"
              :aria-invalid="errors.businessName ? 'true' : undefined"
              :aria-describedby="errors.businessName ? 'register-business-name-error' : undefined"
            >
          </div>
          <p v-if="errors.businessName" id="register-business-name-error" class="auth-field__error">
            {{ errors.businessName }}
          </p>
        </div>
      </section>

      <section class="auth-section">
        <div class="auth-section__head">
          <span class="auth-section__index">02</span>
          <span class="auth-section__label">{{ content.sections.account }}</span>
          <span class="auth-section__rule" aria-hidden="true" />
        </div>

        <div class="auth-form__grid">
          <div class="auth-field">
            <label class="auth-field__label" for="register-first">
              {{ content.labels.firstName }}
            </label>
            <div class="auth-field__shell" :class="{ 'is-error': !!errors.firstName }">
              <svg
                class="auth-field__icon"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="8"
                  cy="5.5"
                  r="2.8"
                  stroke="currentColor"
                  stroke-width="1.4"
                />
                <path
                  d="M2.8 14c.7-2.6 2.7-4 5.2-4s4.5 1.4 5.2 4"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                />
              </svg>
              <input
                id="register-first"
                ref="firstNameRef"
                v-model="form.firstName"
                class="auth-field__input"
                type="text"
                :placeholder="content.placeholders.firstName"
                autocomplete="given-name"
                :aria-invalid="errors.firstName ? 'true' : undefined"
                :aria-describedby="errors.firstName ? 'register-first-name-error' : undefined"
              >
            </div>
            <p v-if="errors.firstName" id="register-first-name-error" class="auth-field__error">
              {{ errors.firstName }}
            </p>
          </div>

          <div class="auth-field">
            <label class="auth-field__label" for="register-last">
              {{ content.labels.lastName }}
            </label>
            <div class="auth-field__shell" :class="{ 'is-error': !!errors.lastName }">
              <svg
                class="auth-field__icon"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="8"
                  cy="5.5"
                  r="2.8"
                  stroke="currentColor"
                  stroke-width="1.4"
                />
                <path
                  d="M2.8 14c.7-2.6 2.7-4 5.2-4s4.5 1.4 5.2 4"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                />
              </svg>
              <input
                id="register-last"
                ref="lastNameRef"
                v-model="form.lastName"
                class="auth-field__input"
                type="text"
                :placeholder="content.placeholders.lastName"
                autocomplete="family-name"
                :aria-invalid="errors.lastName ? 'true' : undefined"
                :aria-describedby="errors.lastName ? 'register-last-name-error' : undefined"
              >
            </div>
            <p v-if="errors.lastName" id="register-last-name-error" class="auth-field__error">
              {{ errors.lastName }}
            </p>
          </div>

          <div class="auth-field auth-field--full">
            <label class="auth-field__label" for="register-email">
              {{ content.labels.email }}
            </label>
            <div class="auth-field__shell" :class="{ 'is-error': !!errors.email }">
              <svg
                class="auth-field__icon"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="1.5"
                  y="3"
                  width="13"
                  height="10"
                  rx="2"
                  stroke="currentColor"
                  stroke-width="1.4"
                />
                <path
                  d="m2 4 6 4.5L14 4"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                />
              </svg>
              <input
                id="register-email"
                ref="emailRef"
                v-model="form.email"
                class="auth-field__input"
                type="email"
                :placeholder="content.placeholders.email"
                autocomplete="email"
                :aria-invalid="errors.email ? 'true' : undefined"
                :aria-describedby="errors.email ? 'register-email-error' : undefined"
              >
            </div>
            <p v-if="errors.email" id="register-email-error" class="auth-field__error">
              {{ errors.email }}
            </p>
          </div>

          <div class="auth-field auth-field--full">
            <label class="auth-field__label" for="register-phone">
              {{ content.labels.phone }}
            </label>
            <div
              class="auth-field__shell auth-field__shell--prefix"
              :class="{ 'is-error': !!errors.phone }"
            >
              <svg
                class="auth-field__icon"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5.2 2.5 6.6 5c.2.4.1.9-.3 1.2l-1 .9c.6 1.3 2.3 3 3.6 3.6l.9-1c.3-.4.8-.5 1.2-.3l2.5 1.4c.5.3.6.9.3 1.4l-.8 1.2c-.4.6-1.1.9-1.8.7-3-.8-5.9-3.2-7.4-6.3-.9-1.7-1.3-3.4-1.5-5.2L2.4 2c.1-.6.7-1.1 1.3-1.1l.7.1c.4 0 .7.3.8.5Z"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linejoin="round"
                />
              </svg>
              <span class="auth-field__prefix" aria-hidden="true">{{ content.phonePrefix }}</span>
              <input
                id="register-phone"
                ref="phoneRef"
                v-model="form.phone"
                class="auth-field__input"
                type="tel"
                inputmode="numeric"
                maxlength="8"
                :placeholder="content.placeholders.phone"
                autocomplete="tel-national"
                :aria-invalid="errors.phone ? 'true' : undefined"
                :aria-describedby="errors.phone ? 'register-phone-error' : undefined"
              >
            </div>
            <p v-if="errors.phone" id="register-phone-error" class="auth-field__error">
              {{ errors.phone }}
            </p>
          </div>
        </div>
      </section>

      <section class="auth-section">
        <div class="auth-section__head">
          <span class="auth-section__index">03</span>
          <span class="auth-section__label">{{ content.sections.security }}</span>
          <span class="auth-section__rule" aria-hidden="true" />
        </div>

        <div class="auth-form__grid">
          <div class="auth-field">
            <label class="auth-field__label" for="register-password">
              {{ content.labels.password }}
            </label>
            <div
              class="auth-field__shell auth-field__shell--action"
              :class="{ 'is-error': !!errors.password }"
            >
              <svg
                class="auth-field__icon"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="2.5"
                  y="7"
                  width="11"
                  height="7"
                  rx="2"
                  stroke="currentColor"
                  stroke-width="1.4"
                />
                <path
                  d="M5 7V5.5a3 3 0 0 1 6 0V7"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                />
              </svg>
              <input
                id="register-password"
                ref="passwordRef"
                v-model="form.password"
                class="auth-field__input"
                :type="showPassword ? 'text' : 'password'"
                :placeholder="content.placeholders.password"
                autocomplete="new-password"
                :aria-invalid="errors.password ? 'true' : undefined"
                :aria-describedby="errors.password ? 'register-password-error' : undefined"
              >
              <button
                type="button"
                class="auth-field__action"
                :aria-label="showPassword ? content.hidePassword : content.showPassword"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <svg
                  v-if="showPassword"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 4l16 16M9.9 5.2A10.7 10.7 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17.6 17.6 0 0 0 2.5 12s3.5 7 9.5 7c1.3 0 2.6-.4 3.7-1M9.9 9.9a3 3 0 0 0 4.2 4.2"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <svg
                  v-else
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linejoin="round"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="2.5"
                    stroke="currentColor"
                    stroke-width="1.6"
                  />
                </svg>
              </button>
            </div>
            <p v-if="errors.password" id="register-password-error" class="auth-field__error">
              {{ errors.password }}
            </p>
          </div>

          <div class="auth-field">
            <label class="auth-field__label" for="register-confirm">
              {{ content.labels.confirmPassword }}
            </label>
            <div
              class="auth-field__shell auth-field__shell--action"
              :class="{ 'is-error': !!errors.confirmPassword }"
            >
              <svg
                class="auth-field__icon"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="2.5"
                  y="7"
                  width="11"
                  height="7"
                  rx="2"
                  stroke="currentColor"
                  stroke-width="1.4"
                />
                <path
                  d="m5.5 10.5 1.8 1.8 3.2-3.6"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              <input
                id="register-confirm"
                ref="confirmRef"
                v-model="form.confirmPassword"
                class="auth-field__input"
                :type="showConfirm ? 'text' : 'password'"
                :placeholder="content.placeholders.confirmPassword"
                autocomplete="new-password"
                :aria-invalid="errors.confirmPassword ? 'true' : undefined"
                :aria-describedby="errors.confirmPassword ? 'register-confirm-password-error' : undefined"
              >
              <button
                type="button"
                class="auth-field__action"
                :aria-label="showConfirm ? content.hidePassword : content.showPassword"
                :aria-pressed="showConfirm"
                @click="showConfirm = !showConfirm"
              >
                <svg
                  v-if="showConfirm"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 4l16 16M9.9 5.2A10.7 10.7 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17.6 17.6 0 0 0 2.5 12s3.5 7 9.5 7c1.3 0 2.6-.4 3.7-1M9.9 9.9a3 3 0 0 0 4.2 4.2"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <svg
                  v-else
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linejoin="round"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="2.5"
                    stroke="currentColor"
                    stroke-width="1.6"
                  />
                </svg>
              </button>
            </div>
            <p
              v-if="errors.confirmPassword"
              id="register-confirm-password-error"
              class="auth-field__error"
            >
              {{ errors.confirmPassword }}
            </p>
          </div>
        </div>

        <div
          v-if="form.password"
          class="auth-strength"
          :data-score="strength.score"
          role="status"
          aria-live="polite"
        >
          <div class="auth-strength__bars" aria-hidden="true">
            <span v-for="bar in 4" :key="bar" />
          </div>
          <span class="auth-strength__label">
            {{ content.strengthLabel }} · {{ strength.label }}
          </span>
        </div>
      </section>

      <button
        type="submit"
        class="auth-cta"
        :disabled="loading"
        :aria-label="loading ? content.submitting : content.submitLabel"
      >
        <span v-if="loading" class="auth-cta__spinner" aria-hidden="true" />
        <span>{{ loading ? content.submitting : content.submitLabel }}</span>
        <svg
          v-if="!loading"
          class="auth-cta__arrow"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2 8h11M9.5 4.5 13 8l-3.5 3.5"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>

      <p class="auth-legal">{{ content.legal }}</p>
    </form>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { emailSchema } from '@/shared/utils/validators';
import AuthShell from './AuthShell.vue';
import { getPasswordScore, getPasswordStrengthKey } from './password-strength';

const props = withDefaults(
  defineProps<{
    loading?: boolean;
    authError?: string | null;
    /** True = hay sesión activa de otra cuenta (se avisará que se cerrará al registrar). */
    hasActiveSession?: boolean;
  }>(),
  { loading: false, authError: null, hasActiveSession: false },
);

const emit = defineEmits<{
  (
    e: 'submit',
    payload: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      businessName: string;
      phone: string;
    },
  ): void;
}>();

const { t } = useI18n();

const content = computed(() => ({
  panelEyebrow: t('auth.registerScene.panelEyebrow'),
  headline: t('auth.registerScene.headline'),
  lead: t('auth.registerScene.lead'),
  points: [
    {
      title: t('auth.registerScene.points.business.title'),
      description: t('auth.registerScene.points.business.description'),
    },
    {
      title: t('auth.registerScene.points.team.title'),
      description: t('auth.registerScene.points.team.description'),
    },
    {
      title: t('auth.registerScene.points.growth.title'),
      description: t('auth.registerScene.points.growth.description'),
    },
  ],
  footnote: t('auth.registerScene.footnote'),
  switchLabel: t('auth.registerScene.switchLabel'),
  switchAction: t('auth.registerScene.switchAction'),
  formEyebrow: t('auth.registerScene.formEyebrow'),
  title: t('auth.registerScene.title'),
  subtitle: t('auth.registerScene.subtitle'),
  labels: {
    businessName: t('auth.registerScene.labels.businessName'),
    firstName: t('auth.registerScene.labels.firstName'),
    lastName: t('auth.registerScene.labels.lastName'),
    email: t('auth.registerScene.labels.email'),
    phone: t('auth.registerScene.labels.phone'),
    password: t('auth.registerScene.labels.password'),
    confirmPassword: t('auth.registerScene.labels.confirmPassword'),
  },
  placeholders: {
    businessName: t('auth.registerScene.placeholders.businessName'),
    firstName: t('auth.registerScene.placeholders.firstName'),
    lastName: t('auth.registerScene.placeholders.lastName'),
    email: t('auth.registerScene.placeholders.email'),
    phone: t('auth.registerScene.placeholders.phone'),
    password: t('auth.registerScene.placeholders.password'),
    confirmPassword: t('auth.registerScene.placeholders.confirmPassword'),
  },
  phonePrefix: t('auth.registerScene.phonePrefix'),
  legal: t('auth.registerScene.legal'),
  submitLabel: t('auth.registerScene.submitLabel'),
  submitting: t('auth.registerScene.submitting'),
  sessionNotice: t('auth.registerScene.sessionNotice'),
  sections: {
    business: t('auth.registerScene.sections.business'),
    account: t('auth.registerScene.sections.account'),
    security: t('auth.registerScene.sections.security'),
  },
  strengthLabel: t('auth.strength.label'),
  showPassword: t('auth.showPassword'),
  hidePassword: t('auth.hidePassword'),
  errors: {
    required: t('auth.registerScene.errors.required'),
    email: t('auth.registerScene.errors.email'),
    phone: t('auth.registerScene.errors.phone'),
    passwordMin: t('auth.registerScene.errors.passwordMin'),
    passwordMatch: t('auth.registerScene.errors.passwordMatch'),
  },
}));

const form = reactive({
  businessName: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
});

const errors = reactive({
  businessName: null as string | null,
  firstName: null as string | null,
  lastName: null as string | null,
  email: null as string | null,
  phone: null as string | null,
  password: null as string | null,
  confirmPassword: null as string | null,
});

const strength = computed(() => {
  const score = getPasswordScore(form.password);
  const key = getPasswordStrengthKey(score);
  return { score, label: t(`auth.strength.${key}`) };
});

const showPassword = ref(false);
const showConfirm = ref(false);

// Refs de los inputs, para enfocar el primer campo inválido.
const businessNameRef = ref<HTMLInputElement | null>(null);
const firstNameRef = ref<HTMLInputElement | null>(null);
const lastNameRef = ref<HTMLInputElement | null>(null);
const emailRef = ref<HTMLInputElement | null>(null);
const phoneRef = ref<HTMLInputElement | null>(null);
const passwordRef = ref<HTMLInputElement | null>(null);
const confirmRef = ref<HTMLInputElement | null>(null);

const fieldOrder: Array<keyof typeof form> = [
  'businessName',
  'firstName',
  'lastName',
  'email',
  'phone',
  'password',
  'confirmPassword',
];

const refMap = {
  businessName: businessNameRef,
  firstName: firstNameRef,
  lastName: lastNameRef,
  email: emailRef,
  phone: phoneRef,
  password: passwordRef,
  confirmPassword: confirmRef,
};

function validate(): boolean {
  const rs = content.value.errors;

  errors.businessName = form.businessName.trim() ? null : rs.required;
  errors.firstName = form.firstName.trim() ? null : rs.required;
  errors.lastName = form.lastName.trim() ? null : rs.required;

  const email = form.email.trim();
  if (!email) {
    errors.email = rs.required;
  } else {
    errors.email = emailSchema.safeParse(email).success ? null : rs.email;
  }

  errors.phone = /^\d{8}$/.test(form.phone.trim()) ? null : rs.phone;

  errors.password = !form.password
    ? rs.required
    : form.password.length >= 8
      ? null
      : rs.passwordMin;

  errors.confirmPassword = !form.confirmPassword
    ? rs.required
    : form.confirmPassword === form.password
      ? null
      : rs.passwordMatch;

  return fieldOrder.every((key) => !errors[key]);
}

function onSubmit() {
  if (props.loading) return;
  if (!validate()) {
    void nextTick(() => {
      const first = fieldOrder.find((key) => errors[key]);
      if (!first) return;
      refMap[first].value?.focus();
    });
    return;
  }
  emit('submit', {
    email: form.email.trim(),
    password: form.password,
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    businessName: form.businessName.trim(),
    phone: form.phone.trim(),
  });
}
</script>

<style scoped lang="scss">
@use './auth-form';
</style>
