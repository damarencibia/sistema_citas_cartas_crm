<template>
  <div>
    <PageHeader
      title="Mi cuenta"
      subtitle="Tu perfil, tu contraseña y la apariencia de la consola de plataforma"
    />

    <v-row>
      <v-col cols="12" md="6">
        <v-card class="platform-card">
          <v-card-title class="text-subtitle-1">Perfil</v-card-title>
          <v-card-text>
            <div class="d-flex align-center ga-3 mb-4">
              <v-avatar color="primary" size="52">
                <span class="text-white text-body-1 font-weight-bold">
                  {{ authStore.initials }}
                </span>
              </v-avatar>
              <div class="min-width-0">
                <div class="text-body-1 font-weight-medium text-truncate">
                  {{ authStore.userName || 'Super Admin' }}
                </div>
                <div class="text-caption text-medium-emphasis text-truncate">
                  {{ authStore.user?.email }}
                </div>
              </div>
            </div>
            <v-chip
              size="small"
              label
              color="primary"
              variant="tonal"
              prepend-icon="mdi-shield-crown-outline"
            >
              Super Admin · Modo Dios
            </v-chip>
            <div class="mt-4 text-caption text-medium-emphasis">
              Tu cuenta no pertenece a ningún negocio: administra todos los tenants desde esta
              consola.
            </div>
          </v-card-text>
        </v-card>

        <v-card class="platform-card mt-4">
          <v-card-title class="text-subtitle-1">Apariencia</v-card-title>
          <v-card-text>
            <div class="d-flex align-center justify-space-between ga-4 mb-5">
              <div>
                <div class="text-body-2 font-weight-medium">Modo oscuro</div>
                <div class="text-caption text-medium-emphasis">
                  Se aplica solo en este dispositivo.
                </div>
              </div>
              <v-switch
                :model-value="uiStore.theme === 'dark'"
                color="primary"
                hide-details
                aria-label="Modo oscuro"
                @update:model-value="onThemeToggle"
              />
            </div>

            <div class="text-body-2 font-weight-medium mb-2">Colores de la consola</div>
            <p class="text-caption text-medium-emphasis mb-3">
              El color primario tiñe botones, acentos y estados activos de toda la consola. Los
              cambios se ven en vivo; guarda para sincronizarlos en todos tus dispositivos.
            </p>

            <div class="d-flex flex-wrap ga-2 mb-4" role="group" aria-label="Colores predefinidos">
              <button
                v-for="preset in PLATFORM_COLOR_PRESETS"
                :key="preset.name"
                type="button"
                class="platform-account__preset"
                :class="{ 'platform-account__preset--active': isPresetActive(preset) }"
                :style="{ background: preset.primary }"
                :aria-label="`Usar colores ${preset.name}`"
                :aria-pressed="isPresetActive(preset)"
                :title="preset.name"
                @click="applyPreset(preset)"
              >
                <v-icon v-if="isPresetActive(preset)" icon="mdi-check" size="18" color="white" />
              </button>
            </div>

            <div class="platform-account__colors">
              <label class="platform-account__color">
                <span class="platform-account__color-label">Color primario</span>
                <span class="platform-account__color-input">
                  <input v-model="primaryColor" type="color" aria-label="Color primario" />
                  <span class="platform-account__color-hex font-numeric">
                    {{ (primaryColor || '').toUpperCase() }}
                  </span>
                </span>
              </label>
              <label class="platform-account__color">
                <span class="platform-account__color-label">Color secundario</span>
                <span class="platform-account__color-input">
                  <input v-model="secondaryColor" type="color" aria-label="Color secundario" />
                  <span class="platform-account__color-hex font-numeric">
                    {{ (secondaryColor || '').toUpperCase() }}
                  </span>
                </span>
              </label>
            </div>

            <v-alert
              v-if="lowContrastPrimary"
              type="warning"
              variant="tonal"
              density="compact"
              class="mt-4"
            >
              El texto blanco sobre este color primario tendrá poco contraste. Puede verse apagado
              en botones importantes.
            </v-alert>

            <div class="d-flex flex-wrap ga-2 mt-5">
              <v-btn
                color="primary"
                variant="flat"
                :loading="savingColors"
                :disabled="!colorsDirty"
                @click="onSaveColors"
              >
                Guardar colores
              </v-btn>
              <v-btn
                variant="text"
                :disabled="savingColors || isDefaultColors"
                @click="resetColors"
              >
                Restablecer Nexo
              </v-btn>
            </div>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" md="6">
        <v-card class="platform-card">
          <v-card-title class="text-subtitle-1">Seguridad</v-card-title>
          <v-card-text>
            <v-form ref="formRef" @submit.prevent="onChangePassword">
              <v-text-field
                v-model="form.current"
                label="Contraseña actual"
                type="password"
                prepend-inner-icon="mdi-lock-outline"
                :rules="[required]"
                :error-messages="currentError ? [currentError] : []"
                autocomplete="current-password"
              />
              <v-text-field
                v-model="form.next"
                label="Nueva contraseña"
                type="password"
                prepend-inner-icon="mdi-lock-reset"
                :rules="[required, minLength]"
                autocomplete="new-password"
                hint="Mínimo 8 caracteres"
                persistent-hint
              />
              <v-text-field
                v-model="form.confirm"
                label="Confirmar nueva contraseña"
                type="password"
                prepend-inner-icon="mdi-lock-check"
                :rules="[required, matchesPassword]"
                autocomplete="new-password"
              />
              <v-btn
                type="submit"
                color="primary"
                variant="flat"
                class="mt-2"
                :loading="savingPassword"
                block
              >
                Guardar nueva contraseña
              </v-btn>
            </v-form>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { supabase } from '@/shared/api/supabase.client';
import { applyTenantTheme } from '@/app/plugins/vuetify';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useUiStore } from '@/shared/stores/ui.store';
import { useNotification } from '@/shared/composables/useNotification';
import PageHeader from '@/shared/components/PageHeader.vue';
import {
  contrastRatio,
  DEFAULT_PLATFORM_COLORS,
  normalizeHexColor,
  PLATFORM_COLOR_PRESETS,
  resolvePlatformColors,
  type PlatformColorPreset,
  type PlatformColors,
} from '@/shared/utils/platformTheme';

const authStore = useAuthStore();
const uiStore = useUiStore();
const notification = useNotification();

// --- Apariencia: colores (preview en vivo + guardado en la cuenta) ---
const savedColors = ref<PlatformColors>(
  resolvePlatformColors(authStore.user?.ui_preferences) ?? { ...DEFAULT_PLATFORM_COLORS },
);
const primaryColor = ref(savedColors.value.primary);
const secondaryColor = ref(savedColors.value.secondary);
const savingColors = ref(false);

watch([primaryColor, secondaryColor], ([primary, secondary]) => {
  applyTenantTheme({ primary, secondary });
});

const colorsDirty = computed(
  () =>
    normalizeHexColor(primaryColor.value) !== savedColors.value.primary ||
    normalizeHexColor(secondaryColor.value) !== savedColors.value.secondary,
);

const isDefaultColors = computed(
  () =>
    normalizeHexColor(primaryColor.value) === DEFAULT_PLATFORM_COLORS.primary &&
    normalizeHexColor(secondaryColor.value) === DEFAULT_PLATFORM_COLORS.secondary,
);

const lowContrastPrimary = computed(() => contrastRatio(primaryColor.value, '#FFFFFF') < 3);

function isPresetActive(preset: PlatformColorPreset): boolean {
  return (
    normalizeHexColor(primaryColor.value) === preset.primary &&
    normalizeHexColor(secondaryColor.value) === preset.secondary
  );
}

function applyPreset(preset: PlatformColorPreset) {
  primaryColor.value = preset.primary;
  secondaryColor.value = preset.secondary;
}

function resetColors() {
  primaryColor.value = DEFAULT_PLATFORM_COLORS.primary;
  secondaryColor.value = DEFAULT_PLATFORM_COLORS.secondary;
}

async function onSaveColors() {
  savingColors.value = true;
  try {
    const colors: PlatformColors = {
      primary: normalizeHexColor(primaryColor.value),
      secondary: normalizeHexColor(secondaryColor.value),
    };
    const ok = await authStore.saveUiPreferences(colors);
    if (!ok) {
      // Revertir la preview a lo último guardado.
      primaryColor.value = savedColors.value.primary;
      secondaryColor.value = savedColors.value.secondary;
      applyTenantTheme(savedColors.value);
      notification.error('No se pudieron guardar los colores. Inténtalo de nuevo.');
      return;
    }
    savedColors.value = colors;
    notification.success('Colores guardados en tu cuenta');
  } finally {
    savingColors.value = false;
  }
}

function onThemeToggle(value: boolean | null) {
  if (value === null) return;
  if (value && uiStore.theme !== 'dark') uiStore.toggleTheme();
  if (!value && uiStore.theme !== 'light') uiStore.toggleTheme();
}

// --- Seguridad: cambio de contraseña (mismo flujo que Mi Cuenta del tenant) ---
const formRef = ref();
const savingPassword = ref(false);
const currentError = ref<string | null>(null);
const form = reactive({ current: '', next: '', confirm: '' });

function required(v: string) {
  return !!v || 'Campo requerido';
}

function minLength(v: string) {
  return v.length >= 8 || 'Mínimo 8 caracteres';
}

function matchesPassword(v: string) {
  return v === form.next || 'Las contraseñas no coinciden';
}

async function onChangePassword() {
  const { valid } = await formRef.value.validate();
  if (!valid || !authStore.user) return;

  savingPassword.value = true;
  currentError.value = null;

  try {
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: authStore.user.email,
      password: form.current,
    });
    if (verifyError) {
      currentError.value = 'La contraseña actual no es correcta';
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: form.next,
    });
    if (updateError) {
      notification.error(updateError.message || 'Error al cambiar la contraseña');
      return;
    }

    if (authStore.user.supabase_user_id) {
      await authStore.fetchProfile(authStore.user.supabase_user_id);
    }

    notification.success('Contraseña actualizada. Ya solo tú la conoces.');
    form.current = '';
    form.next = '';
    form.confirm = '';
    formRef.value.resetValidation();
  } finally {
    savingPassword.value = false;
  }
}
</script>

<style scoped>
.platform-account__preset {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 2px solid rgb(var(--v-theme-on-surface) / 0.15);
  border-radius: 999px;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease;
}

.platform-account__preset:hover {
  transform: translateY(-2px);
}

.platform-account__preset:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.platform-account__preset--active {
  border-color: rgb(var(--v-theme-on-surface) / 0.75);
  box-shadow: 0 4px 12px rgb(15 23 42 / 0.2);
}

.platform-account__colors {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 28px;
}

.platform-account__color {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.platform-account__color-label {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: rgb(var(--v-theme-on-surface) / 0.7);
}

.platform-account__color-input {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.platform-account__color-input input[type='color'] {
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid rgb(var(--v-theme-on-surface) / 0.15);
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
}

.platform-account__color-hex {
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}
</style>
