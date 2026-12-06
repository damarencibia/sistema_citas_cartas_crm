<template>
  <section id="equipo" class="py-16 portal-section">
    <v-container max-width="1100">
      <div class="text-center mb-12 reveal">
        <h2 class="text-h4 text-md-h3 font-weight-bold portal-display">Nuestro Equipo</h2>
        <p class="text-body-1 text-medium-emphasis mt-2">
          Profesionales listos para atenderte.
        </p>
      </div>
      <div class="public-team__grid">
        <v-card
          v-for="(emp, i) in employees"
          :key="emp.id"
          class="soft-shadow hover-lift pa-5 text-center rounded-xl h-100 reveal"
          :class="`reveal-delay-${(i % 4) + 1}`"
        >
          <v-avatar :color="emp.color" size="72" class="public-team__avatar mx-auto mb-3">
            <span class="text-white text-h6 font-weight-bold">{{ initials(emp) }}</span>
          </v-avatar>
          <div class="text-subtitle-1 font-weight-bold">
            {{ emp.first_name }} {{ emp.last_name }}
          </div>
          <div class="text-caption text-medium-emphasis mt-1">{{ emp.role || 'Especialista' }}</div>
          <div v-if="emp.email" class="text-caption text-medium-emphasis mt-1">{{ emp.email }}</div>
          <v-btn
            variant="tonal"
            color="primary"
            size="small"
            rounded="pill"
            class="mt-3"
            :to="`/${slug}/booking?employee_id=${emp.id}`"
          >
            <v-icon start size="16">mdi-calendar-check</v-icon>
            Reservar con {{ emp.first_name }}
          </v-btn>
        </v-card>
      </div>
    </v-container>
  </section>
</template>

<script setup lang="ts">
import type { Employee } from '../../types/employee.types';

defineProps<{
  employees: Employee[];
  slug: string;
}>();

function initials(emp: Employee): string {
  return `${(emp.first_name || '')[0] ?? ''}${(emp.last_name || '')[0] ?? ''}`;
}
</script>

<style scoped>
.public-team__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
  gap: 20px;
}


</style>
