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
        <label class="auth-field__label" for="reset-password">{{ content.labels.password }}</label>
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
            id="reset-password"
            ref="passwordInputRef"
            v-model="form.password"
            class="auth-field__input"
            :type="showPassword ? 'text' : 'password'"
            :placeholder="content.placeholders.password"
            autocomplete="new-password"
            :aria-invalid="errors.password ? 'true' : undefined"
            :aria-describedby="errors.password ? 'reset-password-error' : undefined"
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
        <p v-if="errors.password" id="reset-password-error" class="auth-field__error">
          {{ errors.password }}
        </p>
      </div>

      <div class="auth-field">
        <label class="auth-field__label" for="reset-confirm">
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
            id="reset-confirm"
            ref="confirmInputRef"
            v-model="form.confirmPassword"
            class="auth-field__input"
            :type="showConfirm ? 'text' : 'password'"
            :placeholder="content.placeholders.confirmPassword"
            autocomplete="new-password"
            :aria-invalid="errors.confirmPassword ? 'true' : undefined"
            :aria-describedby="errors.confirmPassword ? 'reset-confirm-error' : undefined"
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
        <p v-if="errors.confirmPassword" id="reset-confirm-error" class="auth-field__error">
          {{ errors.confirmPassword }}
        </p>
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
import AuthShell from './AuthShell.vue';
import { getPasswordScore, getPasswordStrengthKey } from './password-strength';

const props = withDefaults(
  defineProps<{
    loading?: boolean;
    authError?: string | null;
  }>(),
  { loading: false, authError: null },
);

const emit = defineEmits<{
  (e: 'submit', payload: { password: string }): void;
}>();

const { t } = useI18n();

const content = computed(() => ({
  panelEyebrow: t('auth.resetScene.panelEyebrow'),
  headline: t('auth.resetScene.headline'),
  lead: t('auth.resetScene.lead'),
  points: [
    {
      title: t('auth.resetScene.points.choose.title'),
      description: t('auth.resetScene.points.choose.description'),
    },
    {
      title: t('auth.resetScene.points.confirm.title'),
      description: t('auth.resetScene.points.confirm.description'),
    },
    {
      title: t('auth.resetScene.points.return.title'),
      description: t('auth.resetScene.points.return.description'),
    },
  ],
  footnote: t('auth.resetScene.footnote'),
  switchLabel: t('auth.resetScene.switchLabel'),
  switchAction: t('auth.resetScene.switchAction'),
  formEyebrow: t('auth.resetScene.formEyebrow'),
  title: t('auth.resetScene.title'),
  subtitle: t('auth.resetScene.subtitle'),
  labels: {
    password: t('auth.resetScene.labels.password'),
    confirmPassword: t('auth.resetScene.labels.confirmPassword'),
  },
  placeholders: {
    password: t('auth.resetScene.placeholders.password'),
    confirmPassword: t('auth.resetScene.placeholders.confirmPassword'),
  },
  submitLabel: t('auth.resetScene.submitLabel'),
  submitting: t('auth.resetScene.submitting'),
  strengthLabel: t('auth.strength.label'),
  showPassword: t('auth.showPassword'),
  hidePassword: t('auth.hidePassword'),
  legal: t('auth.resetScene.legal'),
  errors: {
    required: t('auth.resetScene.errors.required'),
    passwordMin: t('auth.resetScene.errors.passwordMin'),
    passwordMatch: t('auth.resetScene.errors.passwordMatch'),
  },
}));

const form = reactive({ password: '', confirmPassword: '' });
const errors = reactive({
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
const passwordInputRef = ref<HTMLInputElement | null>(null);
const confirmInputRef = ref<HTMLInputElement | null>(null);

function validate(): boolean {
  const rs = content.value.errors;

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

  return !errors.password && !errors.confirmPassword;
}

function onSubmit() {
  if (props.loading) return;
  if (!validate()) {
    void nextTick(() => {
      if (errors.password) {
        passwordInputRef.value?.focus();
      } else {
        confirmInputRef.value?.focus();
      }
    });
    return;
  }
  emit('submit', { password: form.password });
}
</script>

<style scoped lang="scss">
@use './auth-form';
</style>
