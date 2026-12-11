<template>
  <div class="business-profile">
    <PageHeader title="Mi Negocio" subtitle="Identidad, contacto, marca y enlace público">
      <template #actions>
        <v-btn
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
      <!-- Logo e identidad visual -->
      <v-card class="nexo-card section-card">
        <header class="section-card__header">
          <span class="section-card__icon">
            <v-icon>mdi-image-outline</v-icon>
          </span>
          <div>
            <h2 class="section-card__title">Logo e identidad visual</h2>
            <p class="section-card__desc">
              Sube un logo PNG, JPG o WebP · máx 2 MB. Se mostrará en tu página pública.
            </p>
          </div>
        </header>

        <div class="logo-picker">
          <div class="logo-picker__preview">
            <v-avatar v-if="form.logo_url" :image="form.logo_url" size="120" />
            <v-avatar v-else color="primary" size="120">
              <v-icon size="48" color="on-primary">mdi-store</v-icon>
            </v-avatar>
          </div>

          <div class="logo-picker__controls">
            <v-file-input
              v-model="logoFile"
              label="Subir logo"
              accept="image/png,image/jpeg,image/webp"
              prepend-icon="mdi-image"
              variant="outlined"
              dense
              hide-details
              @update:model-value="onLogoPicked"
            />
            <p class="section-card__hint">
              Recomendado: imagen cuadrada con fondo transparente.
            </p>
          </div>

          <v-btn
            v-if="form.logo_url"
            variant="tonal"
            color="error"
            :loading="uploading"
            @click="removeLogo"
          >
            <v-icon start>mdi-image-off</v-icon>
            Quitar logo
          </v-btn>
        </div>
      </v-card>

      <!-- Información del negocio -->
      <v-card class="nexo-card section-card mt-4">
        <header class="section-card__header">
          <span class="section-card__icon">
            <v-icon>mdi-form-textbox</v-icon>
          </span>
          <div>
            <h2 class="section-card__title">Información del Negocio</h2>
            <p class="section-card__desc">
              Datos de contacto y descripción que verán tus clientes.
            </p>
          </div>
        </header>

        <v-row>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.name" label="Nombre del negocio" :rules="[required]" />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.slug"
              label="Slug (URL pública)"
              :rules="[required, slugRule]"
              hint="Al cambiar el slug cambia tu URL y los enlaces compartidos dejarán de funcionar"
              persistent-hint
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.email" label="Email de contacto" type="email" />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.phone" label="Teléfono" />
          </v-col>
          <v-col cols="12">
            <v-textarea v-model="form.address" label="Dirección" rows="2" />
          </v-col>
          <v-col cols="12">
            <v-textarea
              v-model="form.description"
              label="Descripción / Tagline"
              rows="3"
              auto-grow
              counter
              maxlength="500"
              hint="Aparece en el encabezado de tu página pública (hasta 500 caracteres)"
              persistent-hint
            />
          </v-col>
        </v-row>
      </v-card>

      <!-- URL pública -->
      <v-card class="nexo-card section-card mt-4">
        <header class="section-card__header">
          <span class="section-card__icon">
            <v-icon>mdi-link-variant</v-icon>
          </span>
          <div>
            <h2 class="section-card__title">URL pública</h2>
            <p class="section-card__desc">
              Este es el enlace que compartes con tus clientes para reservar, ver el menú o el portal.
            </p>
          </div>
        </header>

        <div class="public-url">
          <v-text-field
            :model-value="publicUrl"
            readonly
            variant="outlined"
            density="compact"
            hide-details
            prepend-icon="mdi-link-variant"
          />
          <v-btn
            icon
            variant="tonal"
            title="Copiar URL"
            @click="copyUrl"
          >
            <v-icon>mdi-content-copy</v-icon>
          </v-btn>
          <v-btn
            color="primary"
            variant="flat"
            prepend-icon="mdi-open-in-new"
            :disabled="!publicUrl"
            @click="openPublic"
          >
            Ver página pública
          </v-btn>
        </div>
      </v-card>

      <!-- Personalización / marca -->
      <v-card class="nexo-card section-card mt-4">
        <header class="section-card__header">
          <span class="section-card__icon">
            <v-icon>mdi-palette-outline</v-icon>
          </span>
          <div>
            <h2 class="section-card__title">Personalización</h2>
            <p class="section-card__desc">
              Colores de marca aplicados a tu página pública y acentos.
            </p>
          </div>
        </header>

        <div class="color-grid">
          <label class="color-field">
            <span class="color-field__label">Color Primario</span>
            <span class="color-field__control">
              <input
                v-model="form.primary_color"
                type="color"
                class="color-field__swatch"
                aria-label="Color primario"
              >
              <span class="color-field__hex font-numeric">
                {{ (form.primary_color || '').toUpperCase() }}
              </span>
            </span>
          </label>

          <label class="color-field">
            <span class="color-field__label">Color Secundario</span>
            <span class="color-field__control">
              <input
                v-model="form.secondary_color"
                type="color"
                class="color-field__swatch"
                aria-label="Color secundario"
              >
              <span class="color-field__hex font-numeric">
                {{ (form.secondary_color || '').toUpperCase() }}
              </span>
            </span>
          </label>
        </div>

        <!-- Vista previa de marca -->
        <div class="brand-preview" aria-hidden="true">
          <div class="brand-preview__bar" :style="{ background: form.primary_color }">
            <span class="brand-preview__logo">N</span>
            <span class="brand-preview__name">Mi Negocio</span>
            <span class="brand-preview__cta" :style="{ background: form.secondary_color }">
              Reservar
            </span>
          </div>
          <div class="brand-preview__body">
            <span class="brand-preview__accent" :style="{ color: form.primary_color }">
              Servicio destacado
            </span>
            <span class="brand-preview__pill" :style="{ background: form.primary_color }">
              Confirmar
            </span>
          </div>
        </div>
      </v-card>

      <!-- Módulos visibles -->
      <v-card class="nexo-card section-card mt-4">
        <header class="section-card__header">
          <span class="section-card__icon">
            <v-icon>mdi-puzzle-outline</v-icon>
          </span>
          <div>
            <h2 class="section-card__title">Módulos visibles en la página pública</h2>
            <p class="section-card__desc">
              Qué secciones se muestran a tus clientes. Actívalos desde Módulos.
            </p>
          </div>
        </header>

        <div class="module-grid">
          <div
            v-for="mod in modules"
            :key="mod.key"
            class="module-status"
            :class="{ 'module-status--active': mod.active }"
          >
            <span class="module-status__icon">
              <v-icon size="20">{{ mod.icon }}</v-icon>
            </span>
            <span class="module-status__name">{{ mod.name }}</span>
            <span class="module-status__state">{{ mod.active ? 'Activo' : 'Inactivo' }}</span>
          </div>
        </div>

        <v-btn
          variant="text"
          size="small"
          prepend-icon="mdi-puzzle"
          to="/settings/modules"
        >
          Administrar módulos
        </v-btn>
      </v-card>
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
  const { valid } = await formRef.value?.validate() ?? { valid: false };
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
        await supabase.storage.from(BUCKET).remove([oldPath]).catch(() => undefined);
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

<style scoped lang="scss">
.business-profile {
  max-width: 1080px;
}

/* Section cards */
.section-card {
  padding: 24px;
}

.section-card__header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 20px;
}

.section-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border-radius: 10px;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 12%, transparent);
  color: rgb(var(--v-theme-primary));
}

.section-card__title {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  color: var(--text-primary);
}

.section-card__desc {
  font-size: 12px;
  color: var(--text-muted);
  margin: 4px 0 0;
  line-height: 1.4;
}

.section-card__hint {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 8px;
}

/* Logo picker */
.logo-picker {
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
}

.logo-picker__preview {
  flex: 0 0 auto;
  padding: 6px;
  border-radius: 50%;
  border: 1px dashed rgb(var(--v-border));
}

.logo-picker__controls {
  flex: 1 1 260px;
  min-width: 240px;
}

/* Public URL */
.public-url {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.public-url :deep(.v-text-field) {
  flex: 1 1 280px;
  min-width: 220px;
}

/* Color fields */
.color-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 20px;
}

.color-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
}

.color-field__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.color-field__control {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px;
  border-radius: 10px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
}

.color-field__swatch {
  flex: 0 0 auto;
  width: 56px;
  height: 40px;
  padding: 2px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.14);
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
}

.color-field__swatch::-webkit-color-swatch-wrapper {
  padding: 0;
}

.color-field__swatch::-webkit-color-swatch {
  border: none;
  border-radius: 7px;
}

.color-field__swatch::-moz-color-swatch {
  border: none;
  border-radius: 7px;
}

.color-field__hex {
  font-size: 12px;
  color: var(--text-muted);
  letter-spacing: 0.04em;
}

/* Brand preview */
.brand-preview {
  border-radius: 12px;
  border: 1px solid rgb(var(--v-border));
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}

.brand-preview__bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  color: #fff;
}

.brand-preview__logo {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.18);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 13px;
}

.brand-preview__name {
  font-size: 13px;
  font-weight: 700;
  flex: 1;
}

.brand-preview__cta {
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  padding: 5px 12px;
  border-radius: 999px;
}

.brand-preview__body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
}

.brand-preview__accent {
  font-size: 12px;
  font-weight: 600;
}

.brand-preview__pill {
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  padding: 4px 12px;
  border-radius: 999px;
}

/* Modules */
.module-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.module-status {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
  opacity: 0.6;
  transition: opacity 0.15s ease, border-color 0.15s ease;
}

.module-status--active {
  opacity: 1;
  border-color: color-mix(in srgb, rgb(var(--v-theme-primary)) 50%, transparent);
}

.module-status__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 10%, transparent);
  color: rgb(var(--v-theme-primary));
}

.module-status__name {
  font-size: 13px;
  font-weight: 600;
  flex: 1;
}

.module-status__state {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.module-status--active .module-status__state {
  color: rgb(var(--v-theme-primary));
}

@media (max-width: 600px) {
  .color-grid {
    grid-template-columns: 1fr;
  }
}
</style>
