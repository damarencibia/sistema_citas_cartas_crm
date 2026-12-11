<template>
  <v-empty-state
    title="Página no encontrada"
    text="La página que buscas no existe o ha sido movida."
    icon="mdi-file-question-outline"
  >
    <template #actions>
      <v-btn color="primary" to="/appointments/agenda?tab=reservas">Ir a Reservas</v-btn>
    </template>
  </v-empty-state>
</template>
