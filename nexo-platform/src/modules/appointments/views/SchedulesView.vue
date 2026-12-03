<template>
  <div class="schedules">
    <div class="schedules__main">
      <h1 class="d-sr-only">{{ isWork ? 'Mi Horario' : 'Horarios' }}</h1>

      <div class="schedules__content">
        <div class="schedules__scroll">
          <div class="schedules__inner">
            <BusinessHoursEditor v-if="!isWork" />

            <div v-if="!isWork" class="schedules__intro">
              <span class="ws-eyebrow">Equipo</span>
              <h2 class="ws-section-title">Horarios del equipo</h2>
              <p class="ws-section-sub">
                Elegí un trabajador y ajustá sus turnos semanales dentro del marco del negocio.
              </p>
            </div>

            <ScheduleEditor />

            <HolidayCalendar />

            <p class="schedules__footnote">
              <v-icon size="13" aria-hidden="true">mdi-information-outline</v-icon>
              Los cambios se guardan por separado en cada sección. El marco del negocio siempre
              tiene prioridad sobre los turnos del equipo.
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import BusinessHoursEditor from '../components/BusinessHoursEditor.vue';
import ScheduleEditor from '../components/ScheduleEditor.vue';
import HolidayCalendar from '../components/HolidayCalendar.vue';
import { useWorkspaceStore } from '@/shared/stores/workspace.store';

const workspaceStore = useWorkspaceStore();
const isWork = computed(() => workspaceStore.isWorkMode);
</script>

<style scoped>
.schedules {
  --ws-compact-card-max: 560px;
  display: flex;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: rgb(var(--v-theme-background));
}

.schedules__main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.schedules__content {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.schedules__scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.schedules__inner {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 22px 28px 60px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.schedules__intro {
  width: 100%;
  max-width: var(--ws-compact-card-max, 560px);
  margin-inline: auto;
  padding: 2px 2px 0;
}

.schedules__footnote {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  width: 100%;
  max-width: var(--ws-compact-card-max, 560px);
  margin: 0 auto;
  padding: 2px 4px;
  font-size: 10px;
  line-height: 1.5;
  color: rgb(var(--v-theme-on-surface), 0.42);
}

.schedules__footnote .v-icon {
  flex-shrink: 0;
  margin-top: 1px;
}

@media (max-width: 959px) {
  .schedules__inner {
    padding-bottom: var(--sb-dock-clearance, calc(84px + env(safe-area-inset-bottom, 0px)));
  }
}

@media (max-width: 899px) {
  .schedules__inner {
    padding: 18px 18px var(--sb-dock-clearance, calc(84px + env(safe-area-inset-bottom, 0px)));
  }
}

@media (max-width: 599px) {
  .schedules__inner {
    padding: 12px 10px var(--sb-dock-clearance, calc(84px + env(safe-area-inset-bottom, 0px)));
    gap: 14px;
  }

  .schedules__intro {
    padding-inline: 4px;
  }
}
</style>
