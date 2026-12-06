<template>
  <div class="business-profile">
    <PageHeader title="Mi Negocio" subtitle="Configuración del negocio y tu página pública">
      <template #actions>
        <v-btn
          class="business-profile__save-btn"
          color="primary"
          :loading="saving"
          :disabled="uploading"
          @click="save"
        >
          <v-icon start>mdi-content-save</v-icon>
          Guardar Cambios
        </v-btn>
      </template>
    </PageHeader>

    <v-form ref="formRef">
      <div class="business-profile__layout">
        <div class="business-profile__main">
          <!-- Información del negocio -->
          <v-card class="settings-card">
            <div class="settings-card__header">
              <span class="settings-card__icon">
                <v-icon size="20">mdi-store-outline</v-icon>
              </span>
              <div class="min-width-0">
                <h2 class="settings-card__title">Información del negocio</h2>
                <p class="settings-card__desc mb-0">
                  Datos de contacto visibles para tus clientes.
                </p>
              </div>
            </div>

            <div class="form-grid">
              <v-text-field v-model="form.name" label="Nombre del negocio" :rules="[required]" />
              <v-text-field
                v-model="form.slug"
                label="Slug (URL pública)"
                :rules="[required, slugRule]"
                hint="Al cambiar el slug cambia tu URL y los enlaces compartidos dejarán de funcionar"
                persistent-hint
              />
              <v-text-field v-model="form.email" label="Email de contacto" type="email" />
              <v-text-field v-model="form.phone" label="Teléfono" />
              <v-textarea
                v-model="form.address"
                label="Dirección"
                rows="2"
                class="form-field--full"
              />
              <v-textarea
                v-model="form.description"
                label="Descripción / Tagline"
                rows="3"
                auto-grow
                counter
                maxlength="500"
                hint="Aparece en el encabezado de tu página pública (hasta 500 caracteres)"
                persistent-hint
                class="form-field--full"
              />
            </div>
          </v-card>

          <!-- URL pública -->
          <v-card class="settings-card settings-card--highlight">
            <div class="settings-card__header">
              <span class="settings-card__icon settings-card__icon--solid">
                <v-icon size="20">mdi-link-variant</v-icon>
              </span>
              <div class="min-width-0">
                <h2 class="settings-card__title">URL pública</h2>
                <p class="settings-card__desc mb-0">
                  Este es el enlace que compartes con tus clientes para reservar, ver el menú o el
                  portal.
                </p>
              </div>
            </div>

            <div class="public-url">
              <v-text-field
                :model-value="publicUrl"
                readonly
                variant="outlined"
                density="comfortable"
                hide-details
                prepend-icon="mdi-link-variant"
                class="public-url__field"
              />
              <v-btn
                icon
                variant="tonal"
                title="Copiar URL"
                class="public-url__copy"
                @click="copyUrl"
              >
                <v-icon>mdi-content-copy</v-icon>
              </v-btn>
              <v-btn
                color="primary"
                variant="flat"
                prepend-icon="mdi-open-in-new"
                :disabled="!publicUrl"
                class="public-url__open"
                @click="openPublic"
              >
                Ver página pública
              </v-btn>
            </div>
          </v-card>
        </div>

        <aside class="business-profile__side">
          <!-- Logo -->
          <v-card class="settings-card settings-card--logo">
            <div class="settings-card__header">
              <span class="settings-card__icon">
                <v-icon size="20">mdi-image-outline</v-icon>
              </span>
              <div class="min-width-0">
                <h2 class="settings-card__title">Logo</h2>
                <p class="settings-card__desc mb-0">
                  La imagen que representa a tu negocio en la página pública.
                </p>
              </div>
            </div>

            <div class="business-logo">
              <v-avatar
                v-if="form.logo_url"
                :image="form.logo_url"
                size="112"
                class="business-logo__preview"
              />
              <div
                v-else
                class="business-logo__preview business-logo__preview--fallback"
                :style="{
                  backgroundImage: `linear-gradient(135deg, ${form.primary_color}, ${form.primary_color}b3)`,
                }"
              >
                <v-icon size="44" color="white">mdi-store</v-icon>
              </div>

              <v-file-input
                v-model="logoFile"
                label="Subir logo"
                accept="image/png,image/jpeg,image/webp"
                prepend-icon="mdi-image"
                variant="outlined"
                dense
                hide-details
                class="business-logo__input"
                @update:model-value="onLogoPicked"
              />
              <div class="business-logo__hint">PNG, JPG o WebP · máx 2 MB</div>

              <v-btn
                v-if="form.logo_url"
                variant="tonal"
                color="error"
                :loading="uploading"
                class="business-logo__remove"
                @click="removeLogo"
              >
                <v-icon start>mdi-image-off</v-icon>
                Quitar logo
              </v-btn>
            </div>
          </v-card>

          <!-- Personalización -->
          <v-card class="settings-card">
            <div class="settings-card__header">
              <span class="settings-card__icon">
                <v-icon size="20">mdi-palette-outline</v-icon>
              </span>
              <div class="min-width-0">
                <h2 class="settings-card__title">Personalización</h2>
                <p class="settings-card__desc mb-0">Colores de tu página pública y reservas.</p>
              </div>
            </div>

            <div class="color-row">
              <label class="color-swatch" :style="{ backgroundColor: form.primary_color }">
                <input
                  v-model="form.primary_color"
                  type="color"
                  class="color-swatch__input"
                  aria-label="Color primario"
                />
              </label>
              <div class="min-width-0">
                <div class="color-row__label">Color primario</div>
                <div class="color-row__value font-numeric">
                  {{ form.primary_color.toUpperCase() }}
                </div>
              </div>
            </div>

            <div class="color-row">
              <label class="color-swatch" :style="{ backgroundColor: form.secondary_color }">
                <input
                  v-model="form.secondary_color"
                  type="color"
                  class="color-swatch__input"
                  aria-label="Color secundario"
                />
              </label>
              <div class="min-width-0">
                <div class="color-row__label">Color secundario</div>
                <div class="color-row__value font-numeric">
                  {{ form.secondary_color.toUpperCase() }}
                </div>
              </div>
            </div>

            <div class="brand-preview" aria-hidden="true">
              <div
                class="brand-preview__hero"
                :style="{
                  backgroundImage: `linear-gradient(120deg, ${form.primary_color}, ${form.secondary_color})`,
                }"
              >
                <v-icon size="18">mdi-store</v-icon>
                <span class="text-truncate">{{ form.name || 'Tu negocio' }}</span>
              </div>
              <div class="brand-preview__actions">
                <span
                  class="brand-preview__primary"
                  :style="{ backgroundColor: form.primary_color }"
                >
                  Reservar
                </span>
                <span
                  class="brand-preview__ghost"
                  :style="{
                    color: form.secondary_color,
                    borderColor: form.secondary_color,
                  }"
                >
                  Ver servicios
                </span>
              </div>
            </div>
          </v-card>

          <!-- Módulos visibles -->
          <v-card class="settings-card">
            <div class="settings-card__header">
              <span class="settings-card__icon">
                <v-icon size="20">mdi-puzzle-outline</v-icon>
              </span>
              <div class="min-width-0">
                <h2 class="settings-card__title">Módulos visibles</h2>
                <p class="settings-card__desc mb-0">Se muestran en tu página pública.</p>
              </div>
            </div>

            <div v-for="mod in modules" :key="mod.key" class="module-row">
              <span class="module-row__icon" :class="{ 'is-active': mod.active }">
                <v-icon size="19">{{ mod.icon }}</v-icon>
              </span>
              <div class="min-width-0 flex-grow-1">
                <div class="module-row__name">{{ mod.name }}</div>
                <div class="module-row__state">
                  {{ mod.active ? 'Visible' : 'No visible' }}
                </div>
              </div>
              <span class="module-row__check" :class="{ 'is-active': mod.active }">
                <v-icon size="15">{{ mod.active ? 'mdi-check' : 'mdi-minus' }}</v-icon>
              </span>
            </div>

            <v-btn
              variant="tonal"
              size="small"
              prepend-icon="mdi-puzzle"
              to="/settings/modules"
              class="modules-manage-btn"
            >
              Administrar módulos
            </v-btn>
          </v-card>
        </aside>
      </div>
    </v-form>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import type { VForm } from 'vuetify/components';
import { supabase } from '@/shared/api/supabase.client';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useNotification } from '@/shared/composables/useNotification';
import PageHeader from '@/shared/components/PageHeader.vue';

const BUCKET = 'logos';
const MAX_SIZE = 2 * 1024 * 1024;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const tenantStore = useTenantStore();
const notify = useNotification();
const saving = ref(false);
const uploading = ref(false);
const logoFile = ref<File | null>(null);
const formRef = ref<InstanceType<typeof VForm> | null>(null);

const tenant = computed(() => tenantStore.tenant);

const form = reactive({
  name: '',
  slug: '',
  email: '',
  phone: '',
  address: '',
  description: '',
  logo_url: '',
  primary_color: '#FC4C13',
  secondary_color: '#808080',
});

const previousLogoUrl = ref('');

const modules = computed(() => {
  const m = tenantStore.activeModules;
  return [
    { key: 'appointments', name: 'Reservas', icon: 'mdi-calendar-clock', active: m.appointments },
    { key: 'crm', name: 'Portal del Cliente', icon: 'mdi-account-group', active: m.crm },
  ];
});

const publicUrl = computed(() => {
  const slug = tenant.value?.slug;
  return slug ? `${window.location.origin}/${slug}` : '';
});

function required(v: string) {
  return !!v || 'Campo requerido';
}

function slugRule(v: string) {
  if (!v) return true;
  return SLUG_PATTERN.test(v) || 'Solo minúsculas, números y guiones';
}

onMounted(() => {
  if (tenant.value) {
    form.name = tenant.value.name;
    form.slug = tenant.value.slug;
    form.email = tenant.value.email || '';
    form.phone = tenant.value.phone || '';
    form.address = tenant.value.address || '';
    form.description = tenant.value.description || '';
    form.logo_url = tenant.value.logo_url || '';
    form.primary_color = tenant.value.primary_color || '#FC4C13';
    form.secondary_color = tenant.value.secondary_color || '#808080';
    previousLogoUrl.value = form.logo_url;
  }
});

function storagePathFromUrl(url: string): string | null {
  const marker = `/object/public/${BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length).split('?')[0] || null;
}

async function onLogoPicked(files: File | File[] | null) {
  const file = Array.isArray(files) ? files[0] : files;
  if (!file) return;
  if (!tenant.value) return;
  if (!file.type.startsWith('image/')) {
    notify.error('El archivo debe ser una imagen');
    return;
  }
  if (file.size > MAX_SIZE) {
    notify.error('La imagen debe pesar menos de 2 MB');
    return;
  }

  uploading.value = true;
  try {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase();
    const path = `${tenant.value.id}/logo-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type,
    });
    if (error) throw error;

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    form.logo_url = data.publicUrl;
    notify.success('Logo subido correctamente. Recuerda guardar los cambios.');
  } catch (e: unknown) {
    notify.error(e instanceof Error ? e.message : 'Error al subir el logo');
  } finally {
    uploading.value = false;
    logoFile.value = null;
  }
}

function removeLogo() {
  form.logo_url = '';
  notify.info('Logo marcado para quitar. Guarda los cambios para aplicarlo.');
}

async function copyUrl() {
  try {
    await navigator.clipboard.writeText(publicUrl.value);
    notify.success('URL copiada al portapapeles');
  } catch {
    notify.error('No se pudo copiar la URL');
  }
}

function openPublic() {
  if (publicUrl.value) window.open(publicUrl.value, '_blank', 'noopener');
}

async function save() {
  const { valid } = (await formRef.value?.validate()) ?? { valid: false };
  if (!valid) {
    notify.error('Revisa los campos marcados en rojo');
    return;
  }

  saving.value = true;
  try {
    await tenantStore.updateTenant({
      name: form.name,
      slug: form.slug,
      email: form.email,
      phone: form.phone || null,
      address: form.address || null,
      description: form.description || null,
      logo_url: form.logo_url || null,
      primary_color: form.primary_color,
      secondary_color: form.secondary_color,
    });

    if (previousLogoUrl.value && previousLogoUrl.value !== form.logo_url) {
      const oldPath = storagePathFromUrl(previousLogoUrl.value);
      if (oldPath) {
        await supabase.storage
          .from(BUCKET)
          .remove([oldPath])
          .catch(() => undefined);
      }
    }
    previousLogoUrl.value = form.logo_url;
    notify.success('Cambios guardados');
  } catch (e: unknown) {
    notify.error(e instanceof Error ? e.message : 'Error al guardar los cambios');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.business-profile {
  max-width: 1100px;
  margin: 0 auto;
}

.business-profile__save-btn {
  height: 42px;
  padding-inline: 18px;
  border-radius: 12px;
  font-weight: 600;
  letter-spacing: -0.01em;
  box-shadow: 0 8px 20px -8px rgba(var(--v-theme-primary), 0.55);
}

/* --- Layout: principal + rail --- */
.business-profile__layout {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.business-profile__main,
.business-profile__side {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

@media (min-width: 1024px) {
  .business-profile__layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 350px;
    align-items: start;
  }
}

@media (max-width: 1023px) {
  .business-profile__main,
  .business-profile__side {
    display: contents;
  }

  .settings-card--logo {
    order: -1;
  }
}

/* --- Tarjetas de sección --- */
.settings-card {
  padding: 24px;
  border-radius: 20px;
  background-color: rgb(var(--v-theme-surface));
  box-shadow: 0 1px 2px rgba(29, 29, 29, 0.04);
}

.settings-card--highlight {
  border: 1px solid rgba(var(--v-theme-primary), 0.22);
  background:
    radial-gradient(420px circle at 0% 0%, rgba(var(--v-theme-primary), 0.1), transparent 65%),
    rgb(var(--v-theme-surface));
}

.settings-card__header {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 20px;
}

.settings-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 14px;
  background-color: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
}

.settings-card__icon--solid {
  background-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  box-shadow: 0 10px 20px -8px rgba(var(--v-theme-primary), 0.6);
}

.settings-card__title {
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.015em;
  line-height: 1.3;
  color: var(--text-primary);
}

.settings-card__desc {
  margin-top: 2px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-muted);
}

/* --- Formulario de información --- */
.form-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px 20px;
}

@media (min-width: 680px) {
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .form-field--full {
    grid-column: 1 / -1;
  }
}

/* --- URL pública --- */
.public-url {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.public-url__field {
  flex: 1 1 240px;
  min-width: 0;
}

.public-url__copy {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 12px;
}

.public-url__open {
  height: 44px;
  padding-inline: 18px;
  border-radius: 12px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

@media (max-width: 560px) {
  .public-url__open {
    flex: 1 1 100%;
  }
}

/* --- Logo --- */
.business-logo__preview {
  width: 112px;
  height: 112px;
  margin: 0 auto 18px;
  border-radius: 24px;
  border: 1px solid rgb(var(--v-border));
  background-color: rgb(var(--v-theme-surface-variant));
}

.business-logo__preview--fallback {
  display: flex;
  align-items: center;
  justify-content: center;
}

.business-logo__hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-muted);
  text-align: center;
}

.business-logo__remove {
  width: 100%;
  margin-top: 14px;
  border-radius: 12px;
  font-weight: 600;
}

/* --- Personalización: colores --- */
.color-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 16px;
  background-color: rgb(var(--v-theme-surface-bright));
}

.color-row + .color-row {
  margin-top: 10px;
}

.color-swatch {
  position: relative;
  display: block;
  width: 46px;
  height: 46px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 13px;
  border: 1px solid rgba(29, 29, 29, 0.12);
  box-shadow:
    inset 0 0 0 2px rgb(var(--v-theme-surface)),
    0 6px 14px -6px rgba(29, 29, 29, 0.35);
  cursor: pointer;
  transition: transform 0.18s ease;
}

.color-swatch:hover {
  transform: scale(1.05);
}

.color-swatch:focus-within {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.color-swatch__input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.color-row__label {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--text-primary);
}

.color-row__value {
  margin-top: 1px;
  font-size: 13px;
  color: var(--text-muted);
}

/* --- Vista previa de marca --- */
.brand-preview {
  margin-top: 16px;
  overflow: hidden;
  border: 1px solid rgb(var(--v-border));
  border-radius: 16px;
  background-color: rgb(var(--v-theme-surface));
}

.brand-preview__hero {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 54px;
  padding: 0 16px;
  color: #fff;
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.015em;
}

.brand-preview__actions {
  display: flex;
  gap: 8px;
  padding: 12px 14px;
}

.brand-preview__primary {
  padding: 7px 16px;
  border-radius: 999px;
  color: #fff;
  font-size: 12.5px;
  font-weight: 650;
  line-height: 1.2;
}

.brand-preview__ghost {
  padding: 7px 16px;
  border: 1px solid;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.2;
}

/* --- Módulos --- */
.module-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 2px;
}

.module-row + .module-row {
  border-top: 1px solid rgb(var(--v-border));
}

.module-row__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 12px;
  background-color: rgb(var(--v-theme-surface-variant));
  color: var(--text-muted);
}

.module-row__icon.is-active {
  background-color: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
}

.module-row__name {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 1.3;
  color: var(--text-primary);
}

.module-row__state {
  margin-top: 1px;
  font-size: 12px;
  color: var(--text-muted);
}

.module-row__check {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  border-radius: 50%;
  background-color: rgb(var(--v-theme-surface-variant));
  color: var(--text-faint);
}

.module-row__check.is-active {
  background-color: rgba(var(--v-theme-success), 0.16);
  color: rgb(var(--v-theme-success));
}

.modules-manage-btn {
  width: 100%;
  height: 40px;
  margin-top: 14px;
  border-radius: 12px;
  font-weight: 600;
}

.min-width-0 {
  min-width: 0;
}

@media (max-width: 600px) {
  .settings-card {
    padding: 20px;
  }
}
</style>
