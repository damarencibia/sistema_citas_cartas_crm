<template>
  <div class="portal-editor">
    <PageHeader
      title="Página pública"
      subtitle="Personaliza la página que ven tus clientes para reservar"
    >
      <template #actions>
        <v-btn
          variant="outlined"
          :disabled="!tenant"
          @click="openPublic"
        >
          <v-icon start>mdi-open-in-new</v-icon>
          Ver página
        </v-btn>
        <v-btn
          color="primary"
          :loading="saving"
          :disabled="loading || uploading"
          @click="save"
        >
          <v-icon start>mdi-content-save</v-icon>
          Guardar
        </v-btn>
      </template>
    </PageHeader>

    <div v-if="loading" class="text-center pa-10">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="tenant" class="portal-editor__grid">
      <!-- ─── Formulario ─── -->
      <div class="portal-editor__form">
        <!-- Diseño único profesional -->
        <v-card class="portal-editor__card">
          <div class="portal-editor__card-head">
            <v-icon color="primary">mdi-view-dashboard-outline</v-icon>
            <div>
              <h2 class="portal-editor__card-title">Diseño de tu página</h2>
              <p class="portal-editor__card-desc mb-0">
                Un diseño profesional único para todos: titular claro, servicios en lista
                y reserva directa. La foto de portada de abajo es el único elemento visual.
              </p>
            </div>
          </div>
        </v-card>

        <!-- Portada -->
        <v-card class="portal-editor__card">
          <div class="portal-editor__card-head">
            <v-icon color="primary">mdi-image-outline</v-icon>
            <div>
              <h2 class="portal-editor__card-title">Foto de portada</h2>
              <p class="portal-editor__card-desc mb-0">
                Se usa en las plantillas Editorial y Reservas.
              </p>
            </div>
          </div>

          <div class="portal-editor__cover" :style="coverPreviewStyle">
            <v-icon
              v-if="!draft.hero.coverUrl"
              size="34"
              color="white"
              class="opacity-75"
            >
              mdi-image-outline
            </v-icon>
            <span v-else class="portal-editor__cover-label">Portada actual</span>
          </div>

          <v-file-input
            v-model="coverFile"
            label="Subir foto de portada"
            prepend-icon="mdi-image"
            accept="image/*"
            density="comfortable"
            hide-details
            class="mt-4"
            @update:model-value="onCoverPicked"
          />
          <v-btn
            v-if="draft.hero.coverUrl"
            variant="text"
            color="error"
            size="small"
            class="mt-2"
            @click="draft.hero.coverUrl = ''"
          >
            <v-icon start size="16">mdi-image-off</v-icon>
            Quitar foto de portada
          </v-btn>
        </v-card>

        <!-- Textos del hero -->
        <v-card class="portal-editor__card">
          <div class="portal-editor__card-head">
            <v-icon color="primary">mdi-format-title</v-icon>
            <div>
              <h2 class="portal-editor__card-title">Textos principales</h2>
              <p class="portal-editor__card-desc mb-0">Titular y botón de tu portada.</p>
            </div>
          </div>
          <v-text-field
            v-model="draft.hero.headline"
            :placeholder="tenant.name"
            label="Titular (opcional)"
            hint="Si lo dejas vacío se muestra el nombre del negocio."
            persistent-hint
            density="comfortable"
          />
          <v-textarea
            v-model="draft.hero.tagline"
            label="Bajada / descripción corta"
            placeholder="Una línea sobre tu negocio…"
            rows="2"
            density="comfortable"
            class="mt-4"
          />
          <v-text-field
            v-model="draft.hero.ctaLabel"
            label="Texto del botón de reserva"
            placeholder="Reservar Cita"
            density="comfortable"
            class="mt-4"
          />
        </v-card>

        <!-- Apariencia -->
        <v-card class="portal-editor__card">
          <div class="portal-editor__card-head">
            <v-icon color="primary">mdi-palette-outline</v-icon>
            <div>
              <h2 class="portal-editor__card-title">Apariencia</h2>
              <p class="portal-editor__card-desc mb-0">Tipografía y colores de marca.</p>
            </div>
          </div>

          <div class="portal-editor__fonts">
            <button
              v-for="font in FONT_OPTIONS"
              :key="font.id"
              type="button"
              class="font-option"
              :class="{ 'font-option--active': draft.fontPair === font.id }"
              @click="draft.fontPair = font.id"
            >
              <span class="font-option__aa portal-display" :class="`portal-font-${font.id}`">
                Aa
              </span>
              <span class="font-option__name">{{ font.name }}</span>
            </button>
          </div>

          <div class="portal-editor__colors mt-5">
            <label class="portal-editor__color">
              <span class="portal-editor__color-label">Color primario</span>
              <span class="portal-editor__color-input">
                <input
                  v-model="primaryColor"
                  type="color"
                  aria-label="Color primario"
                >
                <span class="portal-editor__color-hex font-numeric">
                  {{ (primaryColor || '').toUpperCase() }}
                </span>
              </span>
            </label>
            <label class="portal-editor__color">
              <span class="portal-editor__color-label">Color secundario</span>
              <span class="portal-editor__color-input">
                <input
                  v-model="secondaryColor"
                  type="color"
                  aria-label="Color secundario"
                >
                <span class="portal-editor__color-hex font-numeric">
                  {{ (secondaryColor || '').toUpperCase() }}
                </span>
              </span>
            </label>
          </div>
        </v-card>

        <!-- Secciones -->
        <v-card class="portal-editor__card">
          <div class="portal-editor__card-head">
            <v-icon color="primary">mdi-view-list-outline</v-icon>
            <div>
              <h2 class="portal-editor__card-title">Secciones</h2>
              <p class="portal-editor__card-desc mb-0">Qué se muestra y en qué orden.</p>
            </div>
          </div>

          <div
            v-for="(section, i) in sortedSections"
            :key="section.id"
            class="portal-editor__section-row"
          >
            <v-switch
              v-model="section.visible"
              color="primary"
              density="compact"
              hide-details
              :aria-label="`Mostrar ${PORTAL_SECTION_LABELS[section.id]}`"
            />
            <span
              class="portal-editor__section-name"
              :class="{ 'portal-editor__section-name--hidden': !section.visible }"
            >
              {{ PORTAL_SECTION_LABELS[section.id] }}
            </span>
            <v-spacer />
            <v-btn
              icon
              size="x-small"
              variant="text"
              aria-label="Subir sección"
              :disabled="i === 0"
              @click="moveSection(section.id, -1)"
            >
              <v-icon size="18">mdi-chevron-up</v-icon>
            </v-btn>
            <v-btn
              icon
              size="x-small"
              variant="text"
              aria-label="Bajar sección"
              :disabled="i === sortedSections.length - 1"
              @click="moveSection(section.id, 1)"
            >
              <v-icon size="18">mdi-chevron-down</v-icon>
            </v-btn>
          </div>
        </v-card>

        <!-- Social -->
        <v-card class="portal-editor__card">
          <div class="portal-editor__card-head">
            <v-icon color="primary">mdi-share-variant-outline</v-icon>
            <div>
              <h2 class="portal-editor__card-title">Redes y ubicación</h2>
              <p class="portal-editor__card-desc mb-0">Aparecen en la sección de contacto.</p>
            </div>
          </div>
          <v-text-field
            v-model="draft.social.instagram"
            label="Instagram"
            placeholder="@tu_negocio o URL completa"
            prepend-inner-icon="mdi-instagram"
            density="comfortable"
          />
          <v-text-field
            v-model="draft.social.facebook"
            label="Facebook"
            placeholder="URL completa"
            prepend-inner-icon="mdi-facebook"
            density="comfortable"
            class="mt-4"
          />
          <v-text-field
            v-model="draft.social.mapsUrl"
            label="URL de Google Maps"
            placeholder="https://maps.google.com/…"
            prepend-inner-icon="mdi-map-marker-outline"
            density="comfortable"
            class="mt-4"
          />
        </v-card>
      </div>

      <!-- ─── Vista previa ─── -->
      <aside class="portal-editor__preview">
        <div class="portal-editor__preview-toolbar">
          <v-btn-toggle
            v-model="device"
            mandatory
            density="compact"
            variant="outlined"
            color="primary"
          >
            <v-btn value="desktop" aria-label="Vista escritorio">
              <v-icon size="18">mdi-monitor</v-icon>
            </v-btn>
            <v-btn value="mobile" aria-label="Vista móvil">
              <v-icon size="18">mdi-cellphone</v-icon>
            </v-btn>
          </v-btn-toggle>
          <span class="portal-editor__preview-url">/{{ tenant.slug }}</span>
        </div>

        <div
          class="portal-editor__frame"
          :class="{ 'portal-editor__frame--mobile': device === 'mobile' }"
          @click.capture="onPreviewClickCapture"
        >
          <BusinessProfileView :preview-data="previewData" />
        </div>
        <p class="portal-editor__preview-hint">
          Vista previa con tus datos reales. Los cambios se aplican al guardar.
        </p>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { supabase } from '@/shared/api/supabase.client';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useNotification } from '@/shared/composables/useNotification';
import PageHeader from '@/shared/components/PageHeader.vue';
import { applyTenantTheme } from '@/app/plugins/vuetify';
import {
  resolvePortalConfig,
  PORTAL_SECTION_LABELS,
  type PublicPortalConfig,
  type PortalFontPair,
  type PortalSectionId,
} from '@/shared/types/portal.types';
import type { Tenant } from '@/shared/types/tenant.types';
import { useServiceStore } from '@/modules/appointments/stores/service.store';
import { useEmployeeStore } from '@/modules/appointments/stores/employee.store';
import { useServiceCategoryStore } from '@/modules/appointments/stores/service-category.store';
import {
  buildServiceGroups,
  buildWhatsappLink,
  type PublicPortalData,
} from '@/modules/appointments/composables/usePublicPortalData';
import BusinessProfileView from '@/modules/appointments/views/BusinessProfileView.vue';

const BUCKET = 'logos';
const MAX_COVER_SIZE = 5 * 1024 * 1024;

const FONT_OPTIONS: { id: PortalFontPair; name: string }[] = [
  { id: 'inter', name: 'Inter' },
  { id: 'editorial', name: 'Editorial' },
  { id: 'moderna', name: 'Moderna' },
];

const tenantStore = useTenantStore();
const authStore = useAuthStore();
const serviceStore = useServiceStore();
const employeeStore = useEmployeeStore();
const categoryStore = useServiceCategoryStore();
const notify = useNotification();

const tenant = computed(() => tenantStore.tenant);
const loading = ref(true);
const saving = ref(false);
const uploading = ref(false);
const ready = ref(false);
const device = ref<'desktop' | 'mobile'>('desktop');
const coverFile = ref<File | null>(null);

const draft = reactive<PublicPortalConfig>(resolvePortalConfig(null));
const primaryColor = ref('#FC4C13');
const secondaryColor = ref('#808080');

const sortedSections = computed(() =>
  [...draft.sections].sort((a, b) => a.order - b.order),
);

const coverPreviewStyle = computed(() =>
  draft.hero.coverUrl
    ? { backgroundImage: `url(${draft.hero.coverUrl})` }
    : {
        backgroundImage:
          'linear-gradient(135deg, rgb(var(--v-theme-primary)), rgb(var(--v-theme-secondary)))',
      },
);

const previewData = computed<PublicPortalData | null>(() => {
  const t = tenant.value;
  if (!t) return null;
  const services = serviceStore.services.filter((s) => s.is_active);
  return {
    tenant: {
      ...t,
      primary_color: primaryColor.value,
      secondary_color: secondaryColor.value,
      config: { ...t.config, portal: draft },
    } as unknown as Tenant,
    services,
    groups: buildServiceGroups(services, categoryStore.categories),
    employees: employeeStore.activeEmployees,
    whatsappLink: buildWhatsappLink(t.phone),
  };
});

// Los colores se reflejan en vivo en la app (y por tanto en la preview).
watch([primaryColor, secondaryColor], ([primary, secondary]) => {
  if (!ready.value) return;
  applyTenantTheme({ primary, secondary });
});

onMounted(async () => {
  try {
    if (!tenantStore.tenant) {
      const tenantId = (authStore as unknown as { tenantId?: string }).tenantId;
      if (tenantId) await tenantStore.fetchTenant(tenantId);
    }
    const t = tenantStore.tenant;
    if (t) {
      Object.assign(draft, resolvePortalConfig(t.config?.portal));
      primaryColor.value = t.primary_color || '#FC4C13';
      secondaryColor.value = t.secondary_color || '#808080';
    }
    await Promise.all([
      serviceStore.fetchServices(),
      employeeStore.fetchEmployees(),
      categoryStore.fetchCategories(),
    ]);
    ready.value = true;
  } finally {
    loading.value = false;
  }
});

onBeforeUnmount(() => {
  // Restaurar el tema guardado si el editor quedó a mitad de camino.
  const t = tenantStore.tenant;
  if (t) {
    applyTenantTheme({
      primary: t.primary_color ?? undefined,
      secondary: t.secondary_color ?? undefined,
    });
  }
});

function moveSection(id: PortalSectionId, dir: -1 | 1) {
  const sorted = sortedSections.value;
  const index = sorted.findIndex((s) => s.id === id);
  const target = sorted[index + dir];
  if (!target) return;
  const current = sorted[index];
  const tmp = current.order;
  current.order = target.order;
  target.order = tmp;
}

async function onCoverPicked(files: File | File[] | null) {
  const file = Array.isArray(files) ? files[0] : files;
  if (!file || !tenant.value) return;
  if (!file.type.startsWith('image/')) {
    notify.error('El archivo debe ser una imagen');
    return;
  }
  if (file.size > MAX_COVER_SIZE) {
    notify.error('La imagen debe pesar menos de 5 MB');
    return;
  }

  uploading.value = true;
  try {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase();
    const path = `${tenant.value.id}/portal-cover-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type,
    });
    if (error) throw error;
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    draft.hero.coverUrl = data.publicUrl;
    notify.success('Portada subida. Guarda los cambios para aplicarla.');
  } catch (e: unknown) {
    notify.error(e instanceof Error ? e.message : 'Error al subir la portada');
  } finally {
    uploading.value = false;
    coverFile.value = null;
  }
}

function onPreviewClickCapture(event: MouseEvent) {
  // La preview es interactiva (categorías, buscador) pero no debe navegar.
  if ((event.target as HTMLElement).closest('a')) {
    event.preventDefault();
  }
}

function openPublic() {
  if (tenant.value?.slug) window.open(`/${tenant.value.slug}`, '_blank', 'noopener');
}

async function save() {
  if (!tenant.value) return;
  saving.value = true;
  try {
    await tenantStore.updateTenant({
      config: { ...tenant.value.config, portal: draft },
      primary_color: primaryColor.value,
      secondary_color: secondaryColor.value,
    } as never);
    notify.success('Página pública actualizada');
  } catch (e: unknown) {
    notify.error(e instanceof Error ? e.message : 'Error al guardar la página pública');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.portal-editor__grid {
  display: grid;
  grid-template-columns: minmax(340px, 520px) minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.portal-editor__form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.portal-editor__card {
  padding: 20px;
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
  box-shadow: 0 1px 3px var(--overlay-shadow);
  transition: border-color 0.15s ease;
}

.portal-editor__card:hover {
  border-color: rgb(var(--v-border-strong));
}

.portal-editor__card-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.portal-editor__card-head :deep(.v-icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border-radius: 10px;
  padding: 7px;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 12%, transparent);
}

.portal-editor__card-title {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
}

.portal-editor__card-desc {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 4px;
  line-height: 1.4;
}

/* Plantillas */
.portal-editor__templates {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.template-option {
  all: unset;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.template-option:hover {
  border-color: rgb(var(--v-border-strong));
}

.template-option:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.template-option--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.06);
}

.template-option__name {
  font-size: 13px;
  font-weight: 600;
}

.template-option__desc {
  font-size: 11px;
  line-height: 1.35;
  color: var(--text-muted);
}

.mock {
  position: relative;
  display: block;
  height: 84px;
  border-radius: 8px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface-variant));
  margin-bottom: 4px;
}

.mock__dot {
  position: absolute;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}

.mock__bar {
  position: absolute;
  height: 5px;
  border-radius: 3px;
  background: rgb(var(--v-theme-on-surface), 0.35);
}

.mock__bar--wide {
  width: 62%;
}

.mock__btn {
  position: absolute;
  width: 34px;
  height: 11px;
  border-radius: 999px;
  background: rgb(var(--v-theme-primary));
}

.mock__card {
  position: absolute;
  border-radius: 5px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
}

.mock--esencial .mock__dot {
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
}

.mock--esencial .mock__bar--wide {
  top: 34px;
  left: 50%;
  transform: translateX(-50%);
}

.mock--esencial .mock__bar:not(.mock__bar--wide) {
  top: 44px;
  left: 50%;
  transform: translateX(-50%);
  width: 44%;
}

.mock--esencial .mock__btn {
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
}

.mock--editorial {
  background: linear-gradient(150deg, rgb(var(--v-theme-primary)), rgb(var(--v-theme-secondary)));
}

.mock--editorial .mock__bar {
  background: rgba(255, 255, 255, 0.75);
}

.mock--editorial .mock__bar--wide {
  bottom: 30px;
  left: 10px;
  width: 58%;
}

.mock--editorial .mock__bar:not(.mock__bar--wide) {
  bottom: 20px;
  left: 10px;
  width: 40%;
}

.mock--editorial .mock__btn {
  bottom: 8px;
  left: 10px;
  top: auto;
  width: 26px;
}

.mock--editorial .mock__dot {
  top: 8px;
  right: 8px;
  left: auto;
  background: rgba(255, 255, 255, 0.85);
}

.mock--reservas .mock__dot {
  top: 10px;
  left: 10px;
}

.mock--reservas .mock__bar--wide {
  top: 12px;
  left: 30px;
  width: 42%;
}

.mock--reservas .mock__bar:not(.mock__bar--wide) {
  top: 22px;
  left: 10px;
  width: 52%;
}

.mock--reservas .mock__btn {
  top: 36px;
  left: 10px;
}

.mock--reservas .mock__card {
  top: 8px;
  right: 8px;
  bottom: 8px;
  width: 40%;
}

/* Portada */
.portal-editor__cover {
  height: 150px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-size: cover;
  background-position: center;
  overflow: hidden;
}

.portal-editor__cover-label {
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(10, 10, 12, 0.55);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

/* Tipografías */
.portal-editor__fonts {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.font-option {
  all: unset;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 92px;
  padding: 10px 14px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 12px;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.font-option:hover {
  border-color: rgb(var(--v-border-strong));
}

.font-option:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.font-option--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary), 0.06);
}

.font-option__aa {
  font-size: 24px;
  line-height: 1.1;
}

.font-option__name {
  font-size: 12px;
  font-weight: 600;
}

.portal-editor__colors {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.portal-editor__color {
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
}

.portal-editor__color-label {
  font-size: 13px;
  font-weight: 600;
}

.portal-editor__color-input {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px;
  border-radius: 10px;
  border: 1px solid rgb(var(--v-border));
  background: rgb(var(--v-theme-surface));
}

.portal-editor__color-input input[type='color'] {
  flex: 0 0 auto;
  width: 56px;
  height: 40px;
  padding: 2px;
  border: 1px solid rgb(var(--v-theme-on-surface), 0.14);
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
}

.portal-editor__color-input input[type='color']::-webkit-color-swatch-wrapper {
  padding: 0;
}

.portal-editor__color-input input[type='color']::-webkit-color-swatch {
  border: none;
  border-radius: 7px;
}

.portal-editor__color-input input[type='color']::-moz-color-swatch {
  border: none;
  border-radius: 7px;
}

.portal-editor__color-hex {
  font-size: 12px;
  color: var(--text-muted);
  letter-spacing: 0.04em;
}

/* Secciones */
.portal-editor__section-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  border-bottom: 1px solid rgb(var(--v-border));
  transition: background-color 0.12s ease;
  padding-inline: 4px;
}

.portal-editor__section-row:hover {
  background-color: rgb(var(--v-theme-on-surface), 0.03);
}

.portal-editor__section-row:last-child {
  border-bottom: 0;
}

.portal-editor__section-name {
  font-size: 13px;
  font-weight: 500;
}

.portal-editor__section-name--hidden {
  color: var(--text-muted);
  text-decoration: line-through;
}

/* Preview */
.portal-editor__preview {
  position: sticky;
  top: 16px;
  min-width: 0;
}

.portal-editor__preview-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.portal-editor__preview-url {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.portal-editor__frame {
  border: 1px solid rgb(var(--v-border));
  border-radius: 16px;
  overflow-y: auto;
  background: rgb(var(--v-theme-background));
  height: min(78vh, 860px);
  box-shadow: 0 16px 44px rgba(29, 29, 29, 0.1);
}

.v-theme--dark .portal-editor__frame {
  box-shadow: 0 16px 44px rgba(0, 0, 0, 0.4);
}

.portal-editor__frame--mobile {
  width: 390px;
  max-width: 100%;
  margin-inline: auto;
}

.portal-editor__preview-hint {
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-muted);
  text-align: center;
}

@media (max-width: 1099px) {
  .portal-editor__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .portal-editor__preview {
    position: static;
  }
}
</style>
