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
    <form
      v-if="!sent"
      class="auth-form"
      novalidate
      @submit.prevent="onSubmit"
    >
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
        <label class="auth-field__label" for="forgot-email">{{ content.labels.email }}</label>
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
            id="forgot-email"
            ref="emailInputRef"
            v-model="email"
            class="auth-field__input"
            type="email"
            :placeholder="content.placeholders.email"
            autocomplete="email"
            :aria-invalid="errors.email ? 'true' : undefined"
            :aria-describedby="errors.email ? 'forgot-email-error' : undefined"
          >
        </div>
        <p v-if="errors.email" id="forgot-email-error" class="auth-field__error">
          {{ errors.email }}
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

    <div v-else class="auth-form auth-success">
      <div class="auth-success__icon">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="m5 12.5 4.2 4.2L19 7"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </div>
      <span class="auth-eyebrow">{{ content.formEyebrow }}</span>
      <h1 class="auth-success__title">{{ content.sentTitle }}</h1>
      <p class="auth-success__text">{{ content.sentText }}</p>
      <div class="auth-success__actions">
        <router-link class="auth-cta" to="/auth/login">
          <span>{{ content.backToLogin }}</span>
          <svg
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
        </router-link>
      </div>
      <p class="auth-legal">{{ content.legal }}</p>
    </div>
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
    sent?: boolean;
    authError?: string | null;
  }>(),
  { loading: false, sent: false, authError: null },
);

const emit = defineEmits<{
  (e: 'submit', payload: { email: string }): void;
}>();

const { t } = useI18n();

const content = computed(() => ({
  panelEyebrow: t('auth.forgotScene.panelEyebrow'),
  headline: t('auth.forgotScene.headline'),
  lead: t('auth.forgotScene.lead'),
  points: [
    {
      title: t('auth.forgotScene.points.email.title'),
      description: t('auth.forgotScene.points.email.description'),
    },
    {
      title: t('auth.forgotScene.points.inbox.title'),
      description: t('auth.forgotScene.points.inbox.description'),
    },
    {
      title: t('auth.forgotScene.points.password.title'),
      description: t('auth.forgotScene.points.password.description'),
    },
  ],
  footnote: t('auth.forgotScene.footnote'),
  switchLabel: t('auth.forgotScene.switchLabel'),
  switchAction: t('auth.forgotScene.switchAction'),
  formEyebrow: t('auth.forgotScene.formEyebrow'),
  title: t('auth.forgotScene.title'),
  subtitle: t('auth.forgotScene.subtitle'),
  labels: {
    email: t('auth.forgotScene.labels.email'),
  },
  placeholders: {
    email: t('auth.forgotScene.placeholders.email'),
  },
  submitLabel: t('auth.forgotScene.submitLabel'),
  submitting: t('auth.forgotScene.submitting'),
  sentTitle: t('auth.forgotScene.sentTitle'),
  sentText: t('auth.forgotScene.sentText'),
  backToLogin: t('auth.forgotScene.backToLogin'),
  legal: t('auth.forgotScene.legal'),
  errors: {
    required: t('auth.forgotScene.errors.required'),
    email: t('auth.forgotScene.errors.email'),
  },
}));

const email = ref('');
const errors = reactive({ email: null as string | null });
const emailInputRef = ref<HTMLInputElement | null>(null);

function validate(): boolean {
  const trimmed = email.value.trim();
  if (!trimmed) {
    errors.email = content.value.errors.required;
  } else {
    errors.email = emailSchema.safeParse(trimmed).success ? null : content.value.errors.email;
  }
  return !errors.email;
}

function onSubmit() {
  if (props.loading) return;
  if (!validate()) {
    void nextTick(() => emailInputRef.value?.focus());
    return;
  }
  emit('submit', { email: email.value.trim() });
}
</script>

<style scoped lang="scss">
@use './auth-form';
</style>
