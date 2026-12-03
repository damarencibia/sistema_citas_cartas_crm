<template>
  <AuthShell
    :eyebrow="content.panelEyebrow"
    :headline="content.headline"
    :lead="content.lead"
    :points="content.points"
    :footnote="content.footnote"
    :switch-label="content.switchLabel"
    :switch-action="content.switchAction"
    switch-to="/auth/register"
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

      <div class="auth-field">
        <label class="auth-field__label" for="login-email">{{ content.labels.email }}</label>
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
            id="login-email"
            ref="emailInputRef"
            v-model="form.email"
            class="auth-field__input"
            type="email"
            :placeholder="content.placeholders.email"
            autocomplete="email"
            :aria-invalid="errors.email ? 'true' : undefined"
            :aria-describedby="errors.email ? 'login-email-error' : undefined"
          >
        </div>
        <p v-if="errors.email" id="login-email-error" class="auth-field__error">
          {{ errors.email }}
        </p>
      </div>

      <div class="auth-field">
        <div class="auth-field__label-row">
          <label class="auth-field__label" for="login-password">{{ content.labels.password }}</label>
          <router-link class="auth-link" to="/auth/forgot-password">
            {{ content.forgot }}
          </router-link>
        </div>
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
            id="login-password"
            v-model="form.password"
            class="auth-field__input"
            :type="showPassword ? 'text' : 'password'"
            :placeholder="content.placeholders.password"
            autocomplete="current-password"
            :aria-invalid="errors.password ? 'true' : undefined"
            :aria-describedby="errors.password ? 'login-password-error' : undefined"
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
        <p v-if="errors.password" id="login-password-error" class="auth-field__error">
          {{ errors.password }}
        </p>
      </div>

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

const props = withDefaults(
  defineProps<{
    loading?: boolean;
    authError?: string | null;
  }>(),
  { loading: false, authError: null },
);

const emit = defineEmits<{
  (e: 'submit', payload: { email: string; password: string }): void;
}>();

const { t } = useI18n();

const content = computed(() => ({
  panelEyebrow: t('auth.loginScene.panelEyebrow'),
  headline: t('auth.loginScene.headline'),
  lead: t('auth.loginScene.lead'),
  points: [
    {
      title: t('auth.loginScene.points.agenda.title'),
      description: t('auth.loginScene.points.agenda.description'),
    },
    {
      title: t('auth.loginScene.points.letters.title'),
      description: t('auth.loginScene.points.letters.description'),
    },
    {
      title: t('auth.loginScene.points.crm.title'),
      description: t('auth.loginScene.points.crm.description'),
    },
  ],
  footnote: t('auth.loginScene.footnote'),
  switchLabel: t('auth.loginScene.switchLabel'),
  switchAction: t('auth.loginScene.switchAction'),
  formEyebrow: t('auth.loginScene.formEyebrow'),
  title: t('auth.loginScene.title'),
  subtitle: t('auth.loginScene.subtitle'),
  labels: {
    email: t('auth.loginScene.labels.email'),
    password: t('auth.loginScene.labels.password'),
  },
  placeholders: {
    email: t('auth.loginScene.placeholders.email'),
    password: t('auth.loginScene.placeholders.password'),
  },
  forgot: t('auth.loginScene.forgot'),
  legal: t('auth.loginScene.legal'),
  submitLabel: t('auth.loginScene.submitLabel'),
  submitting: t('auth.loginScene.submitting'),
  showPassword: t('auth.showPassword'),
  hidePassword: t('auth.hidePassword'),
  errors: {
    required: t('auth.loginScene.errors.required'),
    email: t('auth.loginScene.errors.email'),
  },
}));

const form = reactive({ email: '', password: '' });
const errors = reactive({ email: null as string | null, password: null as string | null });
const emailInputRef = ref<HTMLInputElement | null>(null);
const showPassword = ref(false);

function validate(): boolean {
  const trimmed = form.email.trim();
  if (!trimmed) {
    errors.email = content.value.errors.required;
  } else {
    errors.email = emailSchema.safeParse(trimmed).success ? null : content.value.errors.email;
  }
  errors.password = form.password ? null : content.value.errors.required;
  return !errors.email && !errors.password;
}

function onSubmit() {
  if (props.loading) return;
  if (!validate()) {
    void nextTick(() => emailInputRef.value?.focus());
    return;
  }
  emit('submit', { email: form.email.trim(), password: form.password });
}
</script>

<style scoped lang="scss">
@use './auth-form';
</style>
