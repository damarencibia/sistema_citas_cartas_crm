<!-- eslint-disable vue/valid-v-slot -->
<template>
  <div class="public-layout">
    <v-container class="py-8" max-width="1180">
      <div class="text-center mb-6">
        <div v-if="tenant" class="d-flex align-center justify-center ga-2 mb-3">
          <v-avatar v-if="tenant.logo_url" :image="tenant.logo_url" size="40" />
          <v-avatar v-else color="primary" size="40">
            <span class="text-white font-weight-bold">{{ (tenant.name || 'N')[0] }}</span>
          </v-avatar>
          <span class="font-weight-bold text-body-1">{{ tenant.name }}</span>
        </div>
        <h1 class="text-h4 font-weight-bold portal-display">Reserva tu Cita</h1>
        <p class="text-body-1 text-medium-emphasis">
          {{ portalTagline || 'En pocos pasos, sin complicaciones.' }}
        </p>
        <div v-if="!confirmed" class="booking-stepper-track mx-auto mt-4">
          <div class="booking-stepper-line">
            <div class="booking-stepper-fill" :style="{ width: `${progressFraction * 100}%` }" />
          </div>
          <div class="booking-stepper-steps">
            <div
              v-for="(label, i) in steps"
              :key="label"
              class="booking-step"
              :class="{
                'is-done': step > i + 1,
                'is-active': step === i + 1,
              }"
            >
              <div class="booking-step-dot">
                <v-icon v-if="step > i + 1" size="14">mdi-check</v-icon>
                <span v-else>{{ i + 1 }}</span>
              </div>
              <span class="booking-step-label">{{ label }}</span>
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="!confirmed && (selectedService || selectedTime)"
        class="booking-summary-bar"
        aria-label="Resumen de tu reserva"
      >
        <span v-if="selectedService" class="booking-summary-bar__chip">
          <v-icon size="14">mdi-spa-outline</v-icon>
          {{ selectedService.name }} ·
          {{ formatPrice(selectedService.price, selectedService.currency) }}
        </span>
        <span class="booking-summary-bar__chip">
          <v-icon size="14">mdi-calendar</v-icon>
          {{ formatDate(selectedDate) }}
        </span>
        <span v-if="selectedTime" class="booking-summary-bar__chip">
          <v-icon size="14">mdi-clock-outline</v-icon>
          {{ selectedTime.slice(0, 5) }}
        </span>
      </div>

      <div class="booking-layout">
        <div class="booking-layout__main">
          <v-alert
            v-if="pendingEmployeeName"
            type="info"
            variant="tonal"
            class="mb-4"
            closable
            @click:close="pendingEmployeeId = null"
          >
            Reservando con <strong>{{ pendingEmployeeName }}</strong>.
          </v-alert>

          <v-alert
            v-if="bookingError"
            type="error"
            variant="tonal"
            class="mb-4"
            closable
            @click:close="bookingError = null"
          >
            {{ bookingError }}
          </v-alert>

          <v-stepper
            v-if="!confirmed"
            v-model="step"
            :items="steps"
            alt-labels
            non-linear
          >
            <template #item.1>
              <div class="pa-4">
                <h3 class="text-subtitle-1 font-weight-medium mb-4">Selecciona una categoría</h3>
                <div v-if="loading" class="text-center pa-4">
                  <v-progress-circular indeterminate color="primary" />
                </div>
                <v-row v-else>
                  <v-col
                    v-for="cat in categoryOptions"
                    :key="cat.id"
                    cols="12"
                    sm="6"
                    md="4"
                  >
                    <v-card
                      class="mb-3 rounded-xl service-select-card position-relative h-100"
                      :class="{
                        'hover-lift': selectedCategory !== cat.id,
                        'is-selected': selectedCategory === cat.id,
                      }"
                      :variant="selectedCategory === cat.id ? 'flat' : 'outlined'"
                      :color="selectedCategory === cat.id ? 'primary' : undefined"
                      @click="selectCategory(cat.id)"
                    >
                      <v-card-text class="text-center pa-5">
                        <span v-if="selectedCategory === cat.id" class="select-check" aria-hidden="true">
                          <v-icon size="15">mdi-check</v-icon>
                        </span>
                        <v-avatar
                          :color="`rgba(var(--v-theme-primary), 0.12)`"
                          size="56"
                          class="mx-auto mb-3"
                        >
                          <v-icon size="26" color="primary">{{ cat.icon }}</v-icon>
                        </v-avatar>
                        <div class="text-subtitle-1 font-weight-medium">{{ cat.name }}</div>
                        <v-chip
                          size="x-small"
                          variant="tonal"
                          label
                          class="mt-2"
                        >
                          {{ cat.serviceCount }} {{ cat.serviceCount === 1 ? 'servicio' : 'servicios' }}
                        </v-chip>
                      </v-card-text>
                    </v-card>
                  </v-col>
                </v-row>
              </div>
            </template>

            <template #item.2>
              <div class="pa-4">
                <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-4">
                  <h3 class="text-subtitle-1 font-weight-medium mb-0">
                    Servicios de {{ selectedCategoryName }}
                  </h3>
                  <v-btn
                    variant="text"
                    size="small"
                    color="primary"
                    @click="step = 1"
                  >
                    <v-icon start size="16">mdi-swap-horizontal</v-icon>
                    Cambiar categoría
                  </v-btn>
                </div>
                <v-card
                  v-for="svc in servicesInCategory"
                  :key="svc.id"
                  class="mb-3 rounded-xl service-select-card position-relative"
                  :class="{
                    'hover-lift': selectedService?.id !== svc.id,
                    'is-selected': selectedService?.id === svc.id,
                  }"
                  :variant="selectedService?.id === svc.id ? 'flat' : 'outlined'"
                  :color="selectedService?.id === svc.id ? 'primary' : undefined"
                  @click="selectService(svc)"
                >
                  <v-card-text class="d-flex align-center ga-3">
                    <span v-if="selectedService?.id === svc.id" class="select-check" aria-hidden="true">
                      <v-icon size="15">mdi-check</v-icon>
                    </span>
                    <span class="service-tile" :style="{ backgroundColor: svc.color }">
                      <img
                        v-if="svc.image_url"
                        :src="svc.image_url"
                        alt=""
                        class="service-tile__img"
                      >
                      <v-icon v-else size="22" color="white">mdi-spa</v-icon>
                    </span>
                    <div class="flex-grow-1">
                      <div class="text-subtitle-1 font-weight-medium">{{ svc.name }}</div>
                      <div v-if="svc.description" class="text-caption text-medium-emphasis">
                        {{ svc.description }}
                      </div>
                      <div class="text-caption text-medium-emphasis">
                        {{ svc.duration_minutes }} min
                      </div>
                    </div>
                    <div class="text-end">
                      <div class="text-subtitle-2 font-weight-bold">{{ formatPrice(svc.price, svc.currency) }}</div>
                      <v-icon v-if="selectedService?.id === svc.id" size="20" class="mt-1">
                        mdi-check-circle
                      </v-icon>
                    </div>
                  </v-card-text>
                </v-card>
                <v-empty
                  v-if="!servicesInCategory.length"
                  icon="mdi-spa-off-outline"
                  text="No hay servicios disponibles en esta categoría."
                />
              </div>
            </template>

            <template #item.3>
              <div class="pa-4">
                <h3 class="text-subtitle-1 font-weight-medium mb-4">Selecciona un empleado</h3>
                <v-alert
                  color="info"
                  variant="tonal"
                  class="mb-4"
                  icon="mdi-account-check-outline"
                >
                  El sistema puede asignar cualquier empleado disponible para este servicio
                </v-alert>

                <v-card
                  v-if="employeesForService.length"
                  class="mb-3 rounded-xl service-select-card position-relative"
                  :class="{ 'is-selected': autoAssign, 'hover-lift': !autoAssign }"
                  :variant="autoAssign ? 'flat' : 'outlined'"
                  :color="autoAssign ? 'primary' : undefined"
                  @click="selectAutoAssign"
                >
                  <v-card-text class="d-flex align-center ga-3">
                    <span v-if="autoAssign" class="select-check" aria-hidden="true">
                      <v-icon size="15">mdi-check</v-icon>
                    </span>
                    <v-avatar
                      color="primary"
                      variant="tonal"
                      size="48"
                      class="employee-avatar"
                    >
                      <v-icon size="24">mdi-account-switch-outline</v-icon>
                    </v-avatar>
                    <div class="flex-grow-1 min-width-0">
                      <div class="font-weight-medium">Primer especialista disponible</div>
                      <div class="text-caption text-medium-emphasis">
                        Te asignamos según la disponibilidad del horario que elijas.
                      </div>
                    </div>
                  </v-card-text>
                </v-card>

                <v-empty
                  v-if="!employeesForService.length"
                  icon="mdi-account-off-outline"
                  text="Ningún especialista ofrece este servicio aún. Elige otro servicio."
                />
                <v-card
                  v-for="employee in employeesForService"
                  :key="employee.id"
                  class="mb-3 rounded-xl service-select-card position-relative"
                  :class="{
                    'hover-lift': selectedEmployee?.id !== employee.id,
                    'is-selected': selectedEmployee?.id === employee.id,
                  }"
                  :variant="selectedEmployee?.id === employee.id ? 'flat' : 'outlined'"
                  :color="selectedEmployee?.id === employee.id ? 'primary' : undefined"
                  @click="selectEmployee(employee)"
                >
                  <v-card-text class="d-flex align-center ga-3">
                    <span v-if="selectedEmployee?.id === employee.id" class="select-check" aria-hidden="true">
                      <v-icon size="15">mdi-check</v-icon>
                    </span>
                    <v-avatar :color="employee.color" size="48" class="employee-avatar">
                      <span class="text-white text-body-2">
                        {{ (employee.first_name || '')[0] }}{{ (employee.last_name || '')[0] }}
                      </span>
                    </v-avatar>
                    <div class="flex-grow-1 min-width-0">
                      <div class="font-weight-medium">{{ employee.first_name }} {{ employee.last_name }}</div>
                      <div class="text-caption text-medium-emphasis">{{ employee.role || 'Especialista' }}</div>
                    </div>
                  </v-card-text>
                </v-card>
              </div>
            </template>

            <template #item.4>
              <div class="pa-4">
                <h3 class="text-subtitle-1 font-weight-medium mb-4">Selecciona una fecha</h3>
                <v-date-picker
                  v-model="selectedDate"
                  :min="minDate"
                  show-current
                  max="2035-12-31"
                  class="booking-date-picker"
                />
                <div class="booking-date-selected">
                  <span class="booking-date-selected__chip">
                    <v-icon size="16">mdi-calendar-check</v-icon>
                    {{ selectedDateLabel }}
                  </span>
                </div>
              </div>
            </template>

            <template #item.5>
              <div class="pa-4">
                <h3 class="text-subtitle-1 font-weight-medium mb-4">Selecciona una hora</h3>
                <div v-if="slotsLoading" class="text-center pa-4">
                  <v-progress-circular indeterminate color="primary" />
                </div>
                <v-alert
                  v-if="showNoSlotsHelp"
                  type="info"
                  variant="tonal"
                  class="mb-4"
                  icon="mdi-calendar-search"
                >
                  No hay horarios para este día.
                  <v-btn
                    variant="text"
                    size="small"
                    color="primary"
                    class="ml-2"
                    @click="findNextAvailableDay"
                  >
                    Buscar siguiente día disponible
                  </v-btn>
                </v-alert>

                <TimeSlotPicker
                  v-else
                  v-model="selectedTime"
                  v-model:waitlist-times="waitlistTimes"
                  :slots="availability.slots.value"
                  :date="selectedDate"
                  label="Horarios disponibles"
                />
              </div>
            </template>

            <template #item.6>
              <div class="pa-4">
                <h3 class="text-subtitle-1 font-weight-medium mb-4">Tus datos</h3>
                <v-form ref="formRef">
                  <v-text-field
                    v-model="customerName"
                    label="Nombre completo *"
                    prepend-inner-icon="mdi-account-outline"
                    :rules="[rules.required]"
                  />
                  <div class="booking-form-grid">
                    <v-text-field
                      v-model="customerEmail"
                      label="Email *"
                      prepend-inner-icon="mdi-email-outline"
                      type="email"
                      :rules="[rules.required, rules.email]"
                    />
                    <v-text-field
                      v-model="customerPhone"
                      label="Teléfono *"
                      prepend-inner-icon="mdi-phone-outline"
                      :rules="[rules.required, rules.phone]"
                    />
                  </div>
                  <v-textarea v-model="customerNotes" label="Notas (opcional)" rows="2" />
                  <v-checkbox
                    v-if="!joiningWaitlist"
                    v-model="whatsappConsent"
                    color="primary"
                    density="compact"
                    hide-details
                    class="mt-1"
                  >
                    <template #label>
                      <span class="text-caption">
                        Quiero recibir confirmaciones y recordatorios por WhatsApp
                      </span>
                    </template>
                  </v-checkbox>
                </v-form>

                <p v-if="!canProceed" class="text-caption text-medium-emphasis mt-2">
                  Completa nombre, email y teléfono válidos para continuar.
                </p>
              </div>
            </template>

            <template #item.7>
              <div class="pa-4">
                <h3 class="text-subtitle-1 font-weight-medium mb-4">Confirma tu reserva</h3>
                <v-alert
                  v-if="joiningWaitlist"
                  type="info"
                  variant="tonal"
                  density="compact"
                  class="mb-4"
                  icon="mdi-clock-outline"
                >
                  Te unirás a la lista de espera para:
                  <strong>{{ waitlistTimes.map((t) => t.slice(0, 5)).join(', ') }}</strong>. Te avisaremos cuando alguno se libere.
                </v-alert>
                <v-card variant="outlined" class="rounded-xl overflow-hidden mb-4">
                  <div class="d-flex flex-column">
                    <div
                      class="confirm-band pa-5 d-flex align-center ga-4"
                      :class="{ 'public-gradient': !selectedService?.color }"
                      :style="selectedService?.color ? { backgroundImage: `linear-gradient(135deg, ${selectedService.color}, ${selectedService.color}b3)` } : undefined"
                    >
                      <v-avatar size="52" class="confirm-band__avatar">
                        <v-icon size="26" color="white">mdi-spa</v-icon>
                      </v-avatar>
                      <div class="flex-grow-1 min-width-0">
                        <div class="confirm-band__name portal-display">{{ selectedService?.name }}</div>
                        <div class="confirm-band__sub">
                          {{ confirmEmployeeName }}
                        </div>
                      </div>
                      <div class="confirm-band__price portal-display">
                        {{ formatPrice(selectedService?.price ?? 0, selectedService?.currency ?? 'CUP') }}
                      </div>
                    </div>
                    <v-divider />
                    <div class="pa-4 d-flex flex-column ga-3">
                      <div class="d-flex justify-space-between">
                        <span class="text-body-2 text-medium-emphasis d-flex align-center ga-1 confirm-label">
                          <v-icon size="16">mdi-calendar</v-icon>Fecha
                        </span>
                        <span class="text-body-2 font-weight-medium">{{
                          formatDate(selectedDate)
                        }}</span>
                      </div>
                      <div class="d-flex justify-space-between">
                        <span class="text-body-2 text-medium-emphasis d-flex align-center ga-1 confirm-label">
                          <v-icon size="16">mdi-clock-outline</v-icon>Hora
                        </span>
                        <span v-if="!joiningWaitlist" class="text-body-2 font-weight-medium">{{
                          selectedTime?.slice(0, 5)
                        }}</span>
                        <span v-else class="text-body-2 font-weight-medium text-end">
                          {{ waitlistTimes.map((t) => t.slice(0, 5)).join(', ') }}
                        </span>
                      </div>
                      <div class="d-flex justify-space-between">
                        <span class="text-body-2 text-medium-emphasis d-flex align-center ga-1 confirm-label">
                          <v-icon size="16">mdi-timer-outline</v-icon>Duración
                        </span>
                        <span class="text-body-2 font-weight-medium">{{ selectedService?.duration_minutes }} min</span>
                      </div>
                      <v-divider />
                      <div class="d-flex justify-space-between">
                        <span class="text-body-2 text-medium-emphasis d-flex align-center ga-1 confirm-label">
                          <v-icon size="16">mdi-account</v-icon>Nombre
                        </span>
                        <span class="text-body-2 font-weight-medium text-end">{{ customerName }}</span>
                      </div>
                      <div class="d-flex justify-space-between">
                        <span class="text-body-2 text-medium-emphasis d-flex align-center ga-1 confirm-label">
                          <v-icon size="16">mdi-email-outline</v-icon>Email
                        </span>
                        <span class="text-body-2 font-weight-medium text-end">{{ customerEmail }}</span>
                      </div>
                      <div class="d-flex justify-space-between">
                        <span class="text-body-2 text-medium-emphasis d-flex align-center ga-1 confirm-label">
                          <v-icon size="16">mdi-phone-outline</v-icon>Teléfono
                        </span>
                        <span class="text-body-2 font-weight-medium text-end">{{ customerPhone }}</span>
                      </div>
                    </div>
                  </div>
                </v-card>
              </div>
            </template>

            <template #actions>
              <div class="booking-actions pa-4">
                <v-btn
                  v-if="step > 1"
                  variant="text"
                  size="large"
                  rounded="pill"
                  @click="goBack"
                >
                  <v-icon start>mdi-arrow-left</v-icon>
                  Atrás
                </v-btn>
                <v-spacer />
                <v-btn
                  v-if="step < 7"
                  color="primary"
                  variant="flat"
                  size="large"
                  rounded="pill"
                  class="booking-actions__next"
                  :disabled="!canProceed"
                  @click="step++"
                >
                  Siguiente
                  <v-icon end>mdi-arrow-right</v-icon>
                </v-btn>
                <v-btn
                  v-else
                  color="success"
                  variant="flat"
                  size="large"
                  rounded="pill"
                  class="booking-actions__next"
                  :loading="submitting"
                  :disabled="submitting"
                  @click="onConfirm"
                >
                  <v-icon start>mdi-check</v-icon>
                  {{ joiningWaitlist ? 'Unirse a Lista de Espera' : 'Confirmar Reserva' }}
                </v-btn>
              </div>
            </template>
          </v-stepper>
        </div>

        <aside v-if="!confirmed" class="booking-summary" aria-label="Resumen de tu reserva">
          <div class="booking-summary__cover" :style="summaryCoverStyle">
            <v-avatar
              v-if="tenant?.logo_url"
              :image="tenant.logo_url"
              size="44"
              class="booking-summary__avatar"
            />
            <v-avatar
              v-else
              color="primary"
              size="44"
              class="booking-summary__avatar"
            >
              <span class="text-white font-weight-bold">{{ (tenant?.name || 'N')[0] }}</span>
            </v-avatar>
            <span class="booking-summary__brand">{{ tenant?.name }}</span>
          </div>

          <div class="pa-5">
            <div class="booking-summary__title-row">
              <h2 class="booking-summary__title portal-display">Tu reserva</h2>
              <v-chip
                size="x-small"
                variant="tonal"
                color="primary"
                label
              >
                Paso {{ step }} de 7
              </v-chip>
            </div>
            <div class="booking-summary__progress" aria-hidden="true">
              <span :style="{ width: `${progressFraction * 100}%` }" />
            </div>

            <div class="booking-summary__rows">
              <div
                class="booking-summary__row"
                :class="{ 'is-done': !!selectedService, 'is-clickable': !!selectedService }"
                @click="goToStep(2, !!selectedService)"
              >
                <v-icon size="19" class="booking-summary__row-icon">
                  {{ selectedService ? 'mdi-check-circle' : 'mdi-spa-outline' }}
                </v-icon>
                <span class="booking-summary__row-copy">
                  <span class="booking-summary__row-label">Servicio</span>
                  <span class="booking-summary__row-value" :class="{ 'is-empty': !selectedService }">
                    {{ selectedService?.name || 'Por elegir' }}
                  </span>
                </span>
              </div>

              <div
                class="booking-summary__row"
                :class="{ 'is-done': !!selectedEmployee || autoAssign, 'is-clickable': !!selectedEmployee || autoAssign }"
                @click="goToStep(3, !!selectedEmployee || autoAssign)"
              >
                <v-icon size="19" class="booking-summary__row-icon">
                  {{ selectedEmployee || autoAssign ? 'mdi-check-circle' : 'mdi-account-outline' }}
                </v-icon>
                <span class="booking-summary__row-copy">
                  <span class="booking-summary__row-label">Especialista</span>
                  <span class="booking-summary__row-value" :class="{ 'is-empty': !selectedEmployee && !autoAssign }">
                    {{ selectedEmployee ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}` : autoAssign ? 'Primer disponible' : 'Por elegir' }}
                  </span>
                </span>
              </div>

              <div
                class="booking-summary__row"
                :class="{ 'is-done': step > 4, 'is-clickable': step > 4 }"
                @click="goToStep(4, step > 4)"
              >
                <v-icon size="19" class="booking-summary__row-icon">
                  {{ step > 4 ? 'mdi-check-circle' : 'mdi-calendar-outline' }}
                </v-icon>
                <span class="booking-summary__row-copy">
                  <span class="booking-summary__row-label">Fecha</span>
                  <span class="booking-summary__row-value" :class="{ 'is-empty': step < 4 }">
                    {{ step >= 4 ? formatDate(selectedDate) : 'Por elegir' }}
                  </span>
                </span>
              </div>

              <div
                class="booking-summary__row"
                :class="{ 'is-done': step > 5 || !!selectedTime, 'is-clickable': !!selectedTime }"
                @click="goToStep(5, !!selectedTime)"
              >
                <v-icon size="19" class="booking-summary__row-icon">
                  {{ selectedTime || step > 5 ? 'mdi-check-circle' : 'mdi-clock-outline' }}
                </v-icon>
                <span class="booking-summary__row-copy">
                  <span class="booking-summary__row-label">Hora</span>
                  <span class="booking-summary__row-value" :class="{ 'is-empty': !selectedTime && !waitlistTimes.length }">
                    {{ selectedTime ? selectedTime.slice(0, 5) : waitlistTimes.length ? waitlistTimes.map((t) => t.slice(0, 5)).join(', ') : 'Por elegir' }}
                  </span>
                </span>
              </div>
            </div>

            <template v-if="selectedService">
              <v-divider class="my-4" />
              <div class="booking-summary__total">
                <span class="booking-summary__total-label">
                  Total
                  <small>{{ selectedService.duration_minutes }} min</small>
                </span>
                <span class="booking-summary__total-value portal-display">
                  {{ formatPrice(selectedService.price, selectedService.currency) }}
                </span>
              </div>
            </template>

            <p class="booking-summary__secure">
              <v-icon size="15">mdi-lock-outline</v-icon>
              Tus datos están seguros
            </p>
          </div>
        </aside>
      </div>

      <v-card v-if="confirmed" class="mt-4 pa-8 text-center rounded-xl confirmation-card">
        <div class="success-badge">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle
              class="s-circle"
              cx="60"
              cy="60"
              r="52"
            />
            <path class="s-check" d="M38 61 L54 78 L84 44" fill="none" />
          </svg>
          <span
            v-for="p in confetti"
            :key="p.id"
            class="confetti-piece"
            :style="{
              '--dx': `${p.dx}px`,
              '--dy': `${p.dy}px`,
              '--rot': `${p.rot}deg`,
              '--delay': `${p.delay}s`,
              backgroundColor: p.color,
            }"
          />
        </div>

        <h2
          v-if="!waitlistJoined"
          class="text-h5 font-weight-bold mb-2 conf-step"
          style="animation-delay: 0.45s"
        >
          ¡Solicitud recibida!
        </h2>
        <h2 v-else class="text-h5 font-weight-bold mb-2 conf-step" style="animation-delay: 0.45s">
          ¡Estás en la lista de espera!
        </h2>

        <template v-if="!waitlistJoined">
          <p class="text-body-1 text-medium-emphasis mb-0 conf-step" style="animation-delay: 0.6s">
            Tu solicitud está en revisión. El negocio la confirmará próximamente y te notificaremos.
          </p>
          <p
            v-if="waSummaryUrl && selectedEmployee"
            class="text-body-1 text-medium-emphasis mt-2 mb-0 conf-step"
            style="animation-delay: 0.75s"
          >
            Para notificar tu entrada al sistema, envía el resumen a
            <strong>{{ selectedEmployee.first_name }} {{ selectedEmployee.last_name }}</strong>
            por WhatsApp con el botón de abajo.
          </p>
          <p
            class="text-subtitle-1 font-weight-bold mt-5 mb-0 success-thanks conf-step"
            style="animation-delay: 0.9s"
          >
            ¡Muchas gracias por preferirnos!
          </p>
        </template>
        <p
          v-else
          class="text-body-1 text-medium-emphasis mb-0 conf-step"
          style="animation-delay: 0.6s"
        >
          Te notificaremos a <strong>{{ customerEmail }}</strong> cuando alguno de tus horarios
          seleccionados se libere.
        </p>

        <v-card
          v-if="!waitlistJoined && myBookingsUrl"
          variant="tonal"
          color="primary"
          class="mt-6 text-left pa-4 conf-step"
          style="animation-delay: 0.95s"
        >
          <div class="text-subtitle-2 font-weight-bold mb-2 d-flex align-center">
            <v-icon start>mdi-history</v-icon>
            Sigue tus reservas
          </div>
          <p class="text-body-2 text-medium-emphasis mb-3">
            Guarda este enlace para consultar el estado de tus reservas en cualquier momento.
          </p>
          <div class="d-flex align-center ga-2">
            <v-text-field
              :model-value="myBookingsUrl"
              readonly
              density="compact"
              variant="outlined"
              hide-details
              class="my-bookings-link"
            />
            <v-btn color="primary" variant="flat" @click="copyMyBookingsLink">
              <v-icon start>mdi-content-copy</v-icon>
              Copiar
            </v-btn>
          </div>
          <v-btn
            v-if="!waitlistJoined && sendMyBookingsLinkUrl"
            color="green"
            variant="outlined"
            :href="sendMyBookingsLinkUrl"
            target="_blank"
            rel="noopener"
            prepend-icon="mdi-whatsapp"
            class="mt-3"
          >
            Enviarme el enlace por WhatsApp
          </v-btn>
        </v-card>

        <div
          v-if="
            !waitlistJoined &&
              createdQrToken &&
              (createdBookingStatus === 'confirmed' || createdBookingStatus === 'in_progress')
          "
          class="mt-8 d-flex justify-center conf-step"
          style="animation-delay: 1s"
        >
          <BookingQrCard
            :token="createdQrToken"
            :customer-name="customerName"
            :service-name="selectedService?.name"
            :date-label="formatDate(selectedDate)"
            :time-label="selectedTime.slice(0, 5)"
          />
        </div>
        <p
          v-else-if="!waitlistJoined && createdQrToken && createdBookingStatus === 'pending_approval'"
          class="text-body-2 text-medium-emphasis mt-6 mb-0 conf-step"
          style="animation-delay: 1s"
        >
          <v-icon start size="18">mdi-qrcode</v-icon>
          Cuando el negocio confirme tu cita, aquí estará tu código QR de llegada. También podrás
          verlo luego en «Mis reservas».
        </p>

        <div
          class="d-flex flex-column align-center mt-6 ga-3 conf-step"
          style="animation-delay: 1.05s"
        >
          <v-btn
            v-if="!waitlistJoined && waSummaryUrl"
            color="green"
            variant="tonal"
            :href="waSummaryUrl"
            target="_blank"
            rel="noopener"
            prepend-icon="mdi-whatsapp"
          >
            Enviar resumen por WhatsApp
          </v-btn>
          <v-btn
            v-if="!waitlistJoined && isAndroid && googleCalendarUrl"
            color="primary"
            variant="flat"
            :href="googleCalendarUrl"
            target="_blank"
            rel="noopener"
            prepend-icon="mdi-google"
          >
            Agregar a Google Calendar
          </v-btn>
          <v-btn
            v-if="!waitlistJoined"
            color="primary"
            :variant="isAndroid ? 'outlined' : 'flat'"
            :loading="calendarBusy"
            :disabled="calendarBusy"
            prepend-icon="mdi-calendar-check"
            @click="openCalendar"
          >
            Agregar a mi calendario
          </v-btn>
          <v-btn
            v-if="!waitlistJoined && !isAndroid && googleCalendarUrl"
            color="primary"
            variant="text"
            :href="googleCalendarUrl"
            target="_blank"
            rel="noopener"
            prepend-icon="mdi-google"
          >
            Agregar a Google Calendar
          </v-btn>
          <v-btn color="primary" variant="flat" @click="resetForm">
            <v-icon start>mdi-calendar-plus</v-icon>
            Reservar otra cita
          </v-btn>
        </div>
      </v-card>
    </v-container>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useServiceStore } from '../stores/service.store';
import { useEmployeeStore } from '../stores/employee.store';
import { useServiceCategoryStore } from '../stores/service-category.store';
import { useBookingStore } from '../stores/booking.store';
import { useTenantStore } from '@/shared/stores/tenant.store';
import { resolvePortalConfig } from '@/shared/types/portal.types';
import { useAvailability } from '../composables/useAvailability';
import TimeSlotPicker from '../components/TimeSlotPicker.vue';
import BookingQrCard from '../components/BookingQrCard.vue';
import { useUiStore } from '@/shared/stores/ui.store';
import {
  buildBookingIcs,
  buildGoogleCalendarUrl,
  downloadIcs,
  getIcsBlob,
  shareIcs,
} from '../utils/ics';
import type { Service } from '../types/service.types';
import type { Employee } from '../types/employee.types';
import type { AvailableSlot } from '../types/booking.types';
import { bookingRepository } from '../repositories/booking.repository';

const route = useRoute();
const serviceStore = useServiceStore();
const employeeStore = useEmployeeStore();
const categoryStore = useServiceCategoryStore();
const bookingStore = useBookingStore();
const tenantStore = useTenantStore();
const availability = useAvailability();
const uiStore = useUiStore();

const step = ref(1);
const loading = ref(false);
const submitting = ref(false);
const confirmed = ref(false);
const calendarBusy = ref(false);
const bookingError = ref<string | null>(null);
const createdBookingId = ref<string | null>(null);
const createdQrToken = ref<string | null>(null);
const createdBookingStatus = ref<string | null>(null);
const customerAccessToken = ref<string | null>(null);
const formRef = ref();

const selectedCategory = ref<string | null>(null);
const selectedService = ref<Service | null>(null);
const selectedEmployee = ref<Employee | null>(null);
const autoAssign = ref(false);
const autoSlotMap = ref<Record<string, string>>({});
const selectedDate = ref(todayLocalIso());
const selectedTime = ref('');
const waitlistTimes = ref<string[]>([]);
const waitlistJoined = ref(false);
const pendingEmployeeId = ref<string | null>(null);
const customerName = ref('');
const customerEmail = ref('');
const customerPhone = ref('');
const customerNotes = ref('');
const whatsappConsent = ref(false);

const tenant = computed(() => tenantStore.tenant);

const portalConfig = computed(() =>
  resolvePortalConfig(
    (tenantStore.tenant as { config?: Record<string, unknown> } | null)?.config?.portal,
  ),
);

const portalTagline = computed(() => portalConfig.value.hero.tagline.trim() || '');

const confirmEmployeeName = computed(() =>
  selectedEmployee.value
    ? `${selectedEmployee.value.first_name} ${selectedEmployee.value.last_name}`.trim()
    : autoAssign.value
      ? 'Primer especialista disponible'
      : '',
);

const showNoSlotsHelp = computed(
  () => step.value === 5 && !slotsLoading.value && availability.slots.value.length === 0,
);

const selectedDateLabel = computed(() => {
  const label = new Date(`${selectedDate.value}T12:00:00`).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
});

const summaryCoverStyle = computed(() => {
  const cover = portalConfig.value.hero.coverUrl;
  return cover
    ? { backgroundImage: `url(${cover})` }
    : {
        backgroundImage:
          'linear-gradient(135deg, rgb(var(--v-theme-primary)), rgb(var(--v-theme-secondary)))',
      };
});

function goToStep(target: number, enabled: boolean) {
  if (enabled) step.value = target;
}

const isIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(navigator.userAgent);

const pendingEmployeeName = computed(() => {
  if (!pendingEmployeeId.value) return '';
  return (
    employeeStore.activeEmployees.find((e) => e.id === pendingEmployeeId.value)?.first_name ?? ''
  );
});

const waSummaryUrl = computed(() => {
  const digits = (selectedEmployee.value?.phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const workerName = selectedEmployee.value
    ? `${selectedEmployee.value.first_name} ${selectedEmployee.value.last_name}`.trim()
    : '';
  const text = [
    `Hola ${workerName}, confirmo mi cita`,
    selectedService.value?.name ? ` de ${selectedService.value.name}` : '',
    selectedDate.value ? ` el ${formatDate(selectedDate.value)}` : '',
    selectedTime.value ? ` a las ${selectedTime.value.slice(0, 5)}` : '',
    customerName.value ? `. Soy ${customerName.value}` : '.',
  ].join('');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
});

const bookingEvent = computed(() => {
  if (
    !selectedService.value ||
    !selectedEmployee.value ||
    !selectedDate.value ||
    !selectedTime.value
  )
    return null;
  const workerName =
    `${selectedEmployee.value.first_name} ${selectedEmployee.value.last_name ?? ''}`.trim();
  const serviceName = selectedService.value.name;
  const time = selectedTime.value.slice(0, 5);
  const start = new Date(`${selectedDate.value}T${time}:00Z`);
  const end = new Date(start.getTime() + (selectedService.value.duration_minutes ?? 0) * 60000);
  const summary = serviceName + (workerName ? ` — ${workerName}` : '');
  const description = [
    `Cita: ${serviceName}`,
    workerName ? `Especialista: ${workerName}` : '',
    customerName.value ? `Cliente: ${customerName.value}` : '',
    customerNotes.value ? `Notas: ${customerNotes.value}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const location = tenant.value?.address || tenant.value?.name || undefined;
  return {
    summary,
    description,
    location,
    organizerName: tenant.value?.name,
    organizerEmail: tenant.value?.email,
    start,
    end,
    timezone: tenant.value?.timezone ?? 'America/Mexico_City',
  };
});

const googleCalendarUrl = computed(() => {
  const ev = bookingEvent.value;
  return ev ? buildGoogleCalendarUrl(ev) : '';
});

const myBookingsUrl = computed(() => {
  if (!customerAccessToken.value) return '';
  const slug = route.params.slug as string;
  return `/${slug}/reservas/${customerAccessToken.value}`;
});

const sendMyBookingsLinkUrl = computed(() => {
  if (!customerAccessToken.value) return '';
  let digits = (customerPhone.value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 8) digits = `53${digits}`;
  const slug = route.params.slug as string;
  const link = `${window.location.origin}/${slug}/reservas/${customerAccessToken.value}`;
  const text = ['Guarda este enlace para consultar el estado de tus reservas:', link].join('\n');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
});

function copyMyBookingsLink() {
  if (!myBookingsUrl.value) return;
  const url = window.location.origin + myBookingsUrl.value;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(url)
      .then(() =>
        uiStore.showNotification(
          'Enlace copiado. Guárdalo para consultar tus reservas.',
          'success',
        ),
      )
      .catch(() => uiStore.showNotification('No se pudo copiar el enlace.', 'error'));
  } else {
    uiStore.showNotification('No se pudo copiar el enlace.', 'error');
  }
}

const steps = ['Categoría', 'Servicio', 'Empleado', 'Fecha', 'Hora', 'Tus datos', 'Confirmar'];

const confetti = [
  { id: 1, dx: -64, dy: -62, rot: -40, delay: 0, color: '#FFB300' },
  { id: 2, dx: 58, dy: -70, rot: 50, delay: 0.08, color: '#E53935' },
  { id: 3, dx: 72, dy: -12, rot: 120, delay: 0.16, color: '#26A69A' },
  { id: 4, dx: -74, dy: -8, rot: -100, delay: 0.05, color: '#7E57C2' },
  { id: 5, dx: -12, dy: -84, rot: 70, delay: 0.12, color: '#43A047' },
  { id: 6, dx: 34, dy: -78, rot: -140, delay: 0.2, color: '#FB8C00' },
  { id: 7, dx: -44, dy: -70, rot: 90, delay: 0.14, color: '#EC407A' },
  { id: 8, dx: 66, dy: -42, rot: -60, delay: 0.02, color: '#29B6F6' },
  { id: 9, dx: -10, dy: -60, rot: 160, delay: 0.1, color: '#9CCC65' },
  { id: 10, dx: 22, dy: -52, rot: -30, delay: 0.18, color: '#F4511E' },
];

const progressFraction = computed(() => {
  if (steps.length <= 1) return 0;
  return (step.value - 1) / (steps.length - 1);
});

const minDate = todayLocalIso();

function todayLocalIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const activeServices = computed(() => serviceStore.services.filter((s) => s.is_active));


const categoryOptions = computed(() => {
  const map = new Map<
    string,
    { id: string; name: string; icon: string; description: string | null; serviceCount: number }
  >();
  for (const svc of activeServices.value) {
    const cat = categoryStore.categories.find((c) => c.id === svc.category_id);
    const key = cat ? cat.id : '__general__';
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        name: cat?.name ?? 'General',
        icon: cat?.icon ?? 'mdi-tag-outline',
        description: cat?.description ?? null,
        serviceCount: 0,
      });
    }
    map.get(key)!.serviceCount++;
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
});

const selectedCategoryName = computed(
  () => categoryOptions.value.find((c) => c.id === selectedCategory.value)?.name ?? '',
);

const servicesInCategory = computed(() => {
  if (!selectedCategory.value) return [];
  return activeServices.value.filter((svc) => {
    const cat = categoryStore.categories.find((c) => c.id === svc.category_id);
    return (cat ? cat.id : '__general__') === selectedCategory.value;
  });
});

const employeesForService = ref<Employee[]>([]);

const slotsLoading = computed(() => availability.loading.value);

const joiningWaitlist = computed(() => waitlistTimes.value.length > 0);

const rules = {
  required: (v: string) => !!v?.trim() || 'Campo requerido',
  email: (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Email inválido',
  phone: (v: string) => /^\+?[\d\s\-()]{7,15}$/.test(v) || 'Teléfono inválido',
};

const canProceed = computed(() => {
  if (step.value === 1) return !!selectedCategory.value;
  if (step.value === 2) return !!selectedService.value;
  if (step.value === 3) return !!selectedEmployee.value || autoAssign.value;
  if (step.value === 4) return !!selectedDate.value;
  if (step.value === 5) return !!selectedTime.value || waitlistTimes.value.length > 0;
  if (step.value === 6) {
    return (
      !!customerName.value?.trim() &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.value) &&
      /^\+?[\d\s\-()]{7,15}$/.test(customerPhone.value)
    );
  }
  return true;
});

onMounted(async () => {
  loading.value = true;
  const slug = route.params.slug as string;
  customerAccessToken.value = localStorage.getItem(`customerAccessToken:${slug}`) ?? null;
  await tenantStore.fetchTenantBySlug(slug);
  await Promise.all([
    serviceStore.fetchServices(tenantStore.tenant?.id),
    employeeStore.fetchEmployees(tenantStore.tenant?.id),
    categoryStore.fetchCategories(tenantStore.tenant?.id),
  ]);
  const qEmpId = route.query.employee_id;
  if (typeof qEmpId === 'string') {
    const emp = employeeStore.activeEmployees.find((e) => e.id === qEmpId);
    if (emp) pendingEmployeeId.value = emp.id;
  }
  const qServiceId = route.query.service_id;
  if (typeof qServiceId === 'string') {
    const svc = activeServices.value.find((s) => s.id === qServiceId);
    if (svc) {
      selectedCategory.value = categoryOptions.value.some((c) => c.id === svc.category_id)
        ? svc.category_id
        : '__general__';
      await selectService(svc);
    }
  }
  loading.value = false;
});

let slotRequest = 0;
const lastSlotsKey = ref('');

async function fetchSlotsForDate(date: string): Promise<AvailableSlot[]> {
  if (!tenantStore.tenant || !selectedService.value) return [];
  const tenantId = tenantStore.tenant.id;
  const duration = selectedService.value.duration_minutes;
  const serviceId = selectedService.value.id;

  if (autoAssign.value) {
    const perEmployee = await Promise.all(
      employeesForService.value.map(async (emp) => {
        try {
          const slots = await bookingRepository.getFullSlotGrid(
            tenantId,
            emp.id,
            date,
            duration,
            serviceId,
          );
          return { employee: emp, slots };
        } catch {
          return { employee: emp, slots: [] as AvailableSlot[] };
        }
      }),
    );
    const byStart = new Map<string, AvailableSlot>();
    const assignment = new Map<string, string>();
    for (const { employee, slots } of perEmployee) {
      for (const slot of slots) {
        const key = `${slot.start_time}-${slot.end_time}`;
        const existing = byStart.get(key);
        if (!existing) {
          byStart.set(key, { ...slot });
          if (slot.status === 'available') assignment.set(slot.start_time, employee.id);
          continue;
        }
        if (slot.status === 'available') {
          existing.status = 'available';
          existing.capacity_remaining =
            existing.capacity_remaining >= 999 || slot.capacity_remaining >= 999
              ? 999
              : existing.capacity_remaining + slot.capacity_remaining;
          if (!assignment.has(slot.start_time)) assignment.set(slot.start_time, employee.id);
        } else if (existing.status !== 'available' && slot.status === 'past') {
          existing.status = 'past';
        }
        existing.waitlist_count = Math.max(
          existing.waitlist_count ?? 0,
          slot.waitlist_count ?? 0,
        );
      }
    }
    autoSlotMap.value = Object.fromEntries(assignment);
    return Array.from(byStart.values()).sort((a, b) =>
      (a.start_time ?? '').localeCompare(b.start_time ?? ''),
    );
  }

  if (!selectedEmployee.value) return [];
  return bookingRepository.getFullSlotGrid(
    tenantId,
    selectedEmployee.value.id,
    date,
    duration,
    serviceId,
  );
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function loadSlots() {
  if (!selectedService.value || !selectedDate.value || !tenantStore.tenant) return;
  if (!autoAssign.value && !selectedEmployee.value) return;
  const key = `${autoAssign.value ? 'auto' : selectedEmployee.value!.id}|${selectedService.value.id}|${selectedDate.value}`;
  if (key === lastSlotsKey.value) return;
  lastSlotsKey.value = key;
  const request = ++slotRequest;
  try {
    let slots = await fetchSlotsForDate(selectedDate.value);
    if (request !== slotRequest) return;
    // Día sin parrilla (cerrado): avanzar al siguiente con disponibilidad (máx. 14 días)
    let candidate = selectedDate.value;
    let tries = 0;
    while (slots.length === 0 && tries < 14) {
      candidate = addDaysIso(candidate, 1);
      tries++;
      slots = await fetchSlotsForDate(candidate);
      if (request !== slotRequest) return;
    }
    if (candidate !== selectedDate.value && slots.length > 0) {
      selectedDate.value = candidate;
    }
    availability.slots.value = slots;
  } catch {
    if (request === slotRequest) availability.slots.value = [];
  }
}

async function findNextAvailableDay() {
  if (!selectedService.value) return;
  let candidate = selectedDate.value;
  for (let i = 0; i < 14; i++) {
    candidate = addDaysIso(candidate, 1);
    const slots = await fetchSlotsForDate(candidate).catch(() => [] as AvailableSlot[]);
    if (slots.some((s) => s.status === 'available')) {
      selectedDate.value = candidate;
      return;
    }
  }
  uiStore.showNotification(
    'No encontramos disponibilidad en los próximos 14 días. Prueba otra fecha.',
    'info',
  );
}

watch(selectedDate, () => {
  selectedTime.value = '';
  waitlistTimes.value = [];
});

watch([selectedDate, selectedEmployee, autoAssign], () => {
  void loadSlots();
});

watch(
  () => selectedService.value?.id,
  () => {
    lastSlotsKey.value = '';
  },
);

watch(step, (value) => {
  if (value === 5) void loadSlots();
});

watch(selectedTime, (time) => {
  if (autoAssign.value && time && autoSlotMap.value[time]) {
    const emp = employeesForService.value.find((e) => e.id === autoSlotMap.value[time]);
    if (emp) selectedEmployee.value = emp;
  }
});

function selectCategory(categoryId: string) {
  if (selectedCategory.value === categoryId) return;
  selectedCategory.value = categoryId;
  selectedService.value = null;
  selectedEmployee.value = null;
  selectedTime.value = '';
  waitlistTimes.value = [];
  autoAssign.value = false;
  employeesForService.value = [];
  step.value = 2;
}

async function selectService(service: Service) {
  selectedService.value = service;
  selectedEmployee.value = null;
  selectedTime.value = '';
  waitlistTimes.value = [];
  autoAssign.value = false;
  employeesForService.value = await employeeStore.getEmployeesByService(service.id);
  if (pendingEmployeeId.value) {
    const pending = employeesForService.value.find((e) => e.id === pendingEmployeeId.value);
    pendingEmployeeId.value = null;
    if (pending) {
      selectedEmployee.value = pending;
      step.value = 4;
      return;
    }
  }
  step.value = 3;
}

function selectEmployee(employee: Employee) {
  selectedEmployee.value = employee;
  autoAssign.value = false;
  selectedTime.value = '';
  waitlistTimes.value = [];
  step.value = 4;
}

function selectAutoAssign() {
  selectedEmployee.value = null;
  autoAssign.value = true;
  selectedTime.value = '';
  waitlistTimes.value = [];
  step.value = 4;
}

function goBack() {
  step.value--;
}

async function onConfirm() {
  submitting.value = true;
  bookingError.value = null;
  if (autoAssign.value && !selectedEmployee.value) {
    const resolvedId =
      (selectedTime.value ? autoSlotMap.value[selectedTime.value] : undefined) ??
      (joiningWaitlist.value ? employeesForService.value[0]?.id : undefined);
    const resolved = resolvedId
      ? employeesForService.value.find((e) => e.id === resolvedId)
      : undefined;
    if (resolved) selectedEmployee.value = resolved;
  }
  if (!selectedEmployee.value || !selectedService.value) {
    bookingError.value = 'Selecciona un especialista para continuar.';
    return;
  }
  try {
    if (joiningWaitlist.value) {
      await bookingStore.joinWaitlist({
        service_id: selectedService.value!.id,
        employee_id: selectedEmployee.value!.id,
        preferred_date: selectedDate.value,
        preferred_times: waitlistTimes.value,
        preferred_time_start: waitlistTimes.value[0],
        customer_name: customerName.value,
        customer_email: customerEmail.value,
        customer_phone: customerPhone.value,
        preference: 'exact',
      });
      waitlistJoined.value = true;
      confirmed.value = true;
      return;
    }
    const created = await bookingStore.createBooking({
      service_id: selectedService.value!.id,
      employee_id: selectedEmployee.value!.id,
      date: selectedDate.value,
      start_time: selectedTime.value,
      customer_name: customerName.value,
      customer_email: customerEmail.value,
      customer_phone: customerPhone.value,
      notes: customerNotes.value || undefined,
      source: 'online',
      whatsapp_consent: whatsappConsent.value,
    });
    createdBookingId.value = created?.booking?.id ?? null;
    createdQrToken.value = created?.booking?.qr_token ?? null;
    createdBookingStatus.value = created?.booking?.status ?? null;
    if (created?.accessToken) {
      customerAccessToken.value = created.accessToken;
      localStorage.setItem(`customerAccessToken:${route.params.slug}`, created.accessToken);
    }
    confirmed.value = true;
  } catch (e: unknown) {
    bookingError.value =
      e instanceof Error ? e.message : 'Error al procesar tu solicitud. Intenta de nuevo.';
  } finally {
    submitting.value = false;
  }
}

async function openCalendar() {
  const ev = bookingEvent.value;
  if (!ev) return;
  if (isIOS && createdBookingId.value && import.meta.env.PROD) {
    window.location.href = `/api/ics/${createdBookingId.value}?inline=1`;
    return;
  }
  calendarBusy.value = true;
  try {
    const blob = getIcsBlob(buildBookingIcs(ev));
    let shared = false;
    try {
      shared = await shareIcs(blob, `Mi cita · ${ev.summary}`, ev.description);
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return;
    }
    if (!shared) {
      if (createdBookingId.value && import.meta.env.PROD) {
        window.location.href = `/api/ics/${createdBookingId.value}`;
      } else {
        downloadIcs(
          `cita-${ev.summary.toLowerCase().replace(/\s+/g, '-')}-${selectedDate.value}.ics`,
          blob,
        );
        uiStore.showNotification(
          'Archivo generado. Ábrelo para agregarlo a tu calendario.',
          'info',
        );
      }
    }
  } catch (e) {
    console.error('No se pudo generar el evento de calendario:', e);
    uiStore.showNotification('No se pudo agregar la cita a tu calendario.', 'error');
  } finally {
    calendarBusy.value = false;
  }
}

function resetForm() {
  step.value = 1;
  confirmed.value = false;
  waitlistJoined.value = false;
  createdBookingId.value = null;
  createdQrToken.value = null;
  createdBookingStatus.value = null;
  bookingError.value = null;
  selectedCategory.value = null;
  selectedService.value = null;
  selectedEmployee.value = null;
  selectedTime.value = '';
  waitlistTimes.value = [];
  customerName.value = '';
  customerEmail.value = '';
  customerPhone.value = '';
  customerNotes.value = '';
  whatsappConsent.value = false;
  employeesForService.value = [];
}

function formatPrice(centavos: number, currency = 'CUP'): string {
  return `$${(centavos / 100).toFixed(2)} ${currency}`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('es-MX', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
</script>

<style scoped>
:deep(.v-stepper-header) {
  display: none;
}

.booking-stepper-track {
  position: relative;
  max-width: 640px;
  padding: 0 12px;
  margin-bottom: 24px;
}

.booking-stepper-line {
  position: absolute;
  top: 15px;
  left: calc(100% / 7 / 2);
  right: calc(100% / 7 / 2);
  height: 3px;
  border-radius: 99px;
  background: rgba(var(--v-theme-primary), 0.16);
  overflow: hidden;
}

.booking-stepper-fill {
  height: 100%;
  border-radius: 99px;
  background: rgb(var(--v-theme-primary));
  transition: width 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}


.booking-stepper-steps {
  display: flex;
  position: relative;
  z-index: 1;
}

.booking-step {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.booking-step-dot {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-surface));
  border: 2px solid rgba(var(--v-theme-primary), 0.4);
  transition: all 0.3s ease;
}

.booking-step-label {
  font-size: 11px;
  line-height: 1.2;
  text-align: center;
  color: rgb(var(--v-theme-on-surface), 0.6);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.booking-step.is-done .booking-step-dot,
.booking-step.is-active .booking-step-dot {
  background: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}

.booking-step.is-active .booking-step-dot {
  transform: scale(1.18);
  animation: bookingDotPulse 1.6s ease-out infinite;
}

.booking-step.is-active .booking-step-label {
  color: rgb(var(--v-theme-primary));
  font-weight: 600;
}

@keyframes bookingDotPulse {
  0% {
    box-shadow: 0 0 0 0 rgba(var(--v-theme-primary), 0.35);
  }
  70% {
    box-shadow: 0 0 0 9px rgba(var(--v-theme-primary), 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(var(--v-theme-primary), 0);
  }
}

@media (max-width: 600px) {
  .booking-stepper-track {
    max-width: 420px;
  }

  .booking-step-label {
    display: none;
  }

  .booking-step-dot {
    width: 26px;
    height: 26px;
    font-size: 12px;
  }

  .booking-stepper-line {
    top: 13px;
  }
}

.color-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
}

.service-select-card {
  cursor: pointer;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease,
    border-color 0.15s ease;
}

.service-select-card.is-selected {
  border: 2px solid rgb(var(--v-theme-primary)) !important;
  box-shadow: 0 10px 24px rgb(var(--v-theme-primary), 0.2);
  background-color: rgba(var(--v-theme-primary), 0.08) !important;
}

.booking-actions {
  position: sticky;
  bottom: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px calc(14px + env(safe-area-inset-bottom, 0px));
  background: color-mix(in srgb, rgb(var(--v-theme-surface)) 88%, transparent);
  backdrop-filter: blur(10px);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.booking-actions__next {
  min-height: 52px;
  padding-inline: 28px;
  font-weight: 600;
}

/* ─── Layout en dos columnas: wizard + resumen persistente ─── */
.booking-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 28px;
  align-items: start;
  width: 100%;
}

.booking-layout__main {
  min-width: 0;
}

.booking-layout__main :deep(.v-stepper) {
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-border));
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 18px 48px rgba(29, 29, 29, 0.08);
}

.booking-layout__main :deep(.v-stepper-window-item--active) {
  animation: booking-step-in 0.38s cubic-bezier(0.22, 1, 0.36, 1);
}

.booking-layout__main :deep(h3) {
  font-family: var(--portal-display-font, 'Inter', sans-serif);
  font-size: 1.3rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

@keyframes booking-step-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

.service-select-card.is-selected :deep(.v-icon) {
  animation: booking-pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes booking-pop {
  0% {
    transform: scale(0.4);
  }

  60% {
    transform: scale(1.25);
  }

  100% {
    transform: scale(1);
  }
}

.booking-date-picker {
  margin-inline: auto;
  border: 1px solid rgb(var(--v-border));
  border-radius: 16px;
  overflow: hidden;
}

/* Resumen lateral (escritorio) */
.booking-summary {
  position: sticky;
  top: 72px;
  border: 1px solid rgb(var(--v-border));
  border-radius: 20px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 18px 48px rgba(29, 29, 29, 0.08);
}

.booking-summary__cover {
  height: 104px;
  display: flex;
  align-items: flex-end;
  gap: 12px;
  padding: 16px 20px;
  background-size: cover;
  background-position: center;
  position: relative;
}

.booking-summary__cover::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 35%, rgba(10, 10, 12, 0.45));
  pointer-events: none;
}

.booking-summary__avatar {
  position: relative;
  z-index: 1;
  border: 2px solid rgba(255, 255, 255, 0.75);
}

.booking-summary__brand {
  position: relative;
  z-index: 1;
  color: #fff;
  font-weight: 700;
  font-size: 15px;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.35);
}

.booking-summary__title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.booking-summary__title {
  font-size: 1.15rem;
  font-weight: 700;
  margin: 0;
}

.booking-summary__progress {
  height: 6px;
  border-radius: 99px;
  background: rgb(var(--v-theme-on-surface), 0.08);
  overflow: hidden;
  margin-top: 12px;
}

.booking-summary__progress span {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: rgb(var(--v-theme-primary));
  transition: width 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.booking-summary__rows {
  margin-top: 8px;
}

.booking-summary__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 2px;
  border-bottom: 1px solid rgb(var(--v-border));
  border-radius: 8px;
}

.booking-summary__row.is-clickable {
  cursor: pointer;
}

.booking-summary__row.is-clickable:hover {
  background: rgb(var(--v-theme-on-surface), 0.04);
}

.booking-summary__row-icon {
  color: rgb(var(--v-theme-on-surface), 0.45);
  flex-shrink: 0;
}

.booking-summary__row.is-done .booking-summary__row-icon {
  color: rgb(var(--v-theme-success));
}

.booking-summary__row-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.booking-summary__row-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.5);
}

.booking-summary__row-value {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.booking-summary__row-value.is-empty {
  color: rgb(var(--v-theme-on-surface), 0.45);
  font-weight: 400;
}

.booking-summary__total {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.booking-summary__total-label {
  display: flex;
  flex-direction: column;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

.booking-summary__total-label small {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
}

.booking-summary__total-value {
  font-size: 1.45rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.booking-summary__secure {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 16px 0 0;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface), 0.55);
}

/* Barra resumen compacta (móvil/tablet) */
.booking-summary-bar {
  display: none;
}

@media (max-width: 1023px) {
  .booking-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .booking-summary {
    display: none;
  }

  .booking-summary-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 16px;
  }

  .booking-summary-bar__chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 12px;
    border: 1px solid rgb(var(--v-border));
    border-radius: 999px;
    background: rgb(var(--v-theme-surface));
    font-size: 12px;
    font-weight: 600;
  }
}

.confirmation-card {
  overflow: hidden;
  max-width: 720px;
  margin-inline: auto;
}

.my-bookings-link {
  max-width: 320px;
  flex: 1 1 auto;
}

@media (max-width: 600px) {
  .my-bookings-link {
    max-width: none;
  }
}

.success-badge {
  position: relative;
  width: 96px;
  height: 96px;
  margin: 0 auto 16px;
  animation: successPop 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) both;
}

.success-badge::before {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(var(--v-theme-success), 0.22) 0%,
    rgba(var(--v-theme-success), 0) 70%
  );
  z-index: 0;
  animation: successPulse 1.8s ease-out infinite;
}

.success-badge svg {
  position: relative;
  z-index: 1;
  width: 96px;
  height: 96px;
}

.s-circle {
  fill: none;
  stroke: rgb(var(--v-theme-success));
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 327;
  stroke-dashoffset: 327;
  animation: sDraw 0.65s cubic-bezier(0.65, 0, 0.45, 1) 0.15s both;
}

.s-check {
  fill: none;
  stroke: rgb(var(--v-theme-success));
  stroke-width: 10;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 58;
  stroke-dashoffset: 58;
  animation: sDraw 0.4s ease 0.6s both;
}

.confetti-piece {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 9px;
  height: 9px;
  border-radius: 2px;
  opacity: 0;
  pointer-events: none;
  z-index: 2;
  animation: confettiFly 0.9s cubic-bezier(0.2, 0.6, 0.4, 1) forwards;
  animation-delay: var(--delay, 0s);
}

.conf-step {
  opacity: 0;
  animation: confFadeUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.success-thanks {
  color: rgb(var(--v-theme-success));
}

@keyframes sDraw {
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes successPop {
  from {
    transform: scale(0);
  }

  to {
    transform: scale(1);
  }
}

@keyframes successPulse {
  0% {
    transform: scale(0.8);
    opacity: 0;
  }

  40% {
    opacity: 1;
  }

  100% {
    transform: scale(1.3);
    opacity: 0;
  }
}

@keyframes confettiFly {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.4) rotate(0deg);
  }

  15% {
    opacity: 1;
  }

  100% {
    opacity: 0;
    transform: translate(calc(-50% + var(--dx, 0px)), calc(-50% + var(--dy, 0px))) scale(1)
      rotate(var(--rot, 0deg));
  }
}

@keyframes confFadeUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}


/* ─── Componentes de selección (pasos 1-3) ─── */
.select-check {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 2;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  color: rgb(var(--v-theme-primary));
  box-shadow: 0 4px 12px rgba(29, 29, 29, 0.18);
  animation: booking-pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.service-tile {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border-radius: 14px;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.service-tile__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.employee-avatar {
  flex-shrink: 0;
}

.booking-date-selected {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}

.booking-date-selected__chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  background: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
  font-size: 13px;
  font-weight: 600;
}

.booking-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

@media (max-width: 600px) {
  .booking-form-grid {
    grid-template-columns: 1fr;
  }
}

/* ─── Confirmación (paso 7) ─── */
.confirm-band {
  color: #fff;
}

.confirm-band__avatar {
  background: rgba(255, 255, 255, 0.16) !important;
  flex-shrink: 0;
}

.confirm-band__name {
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.2;
}

.confirm-band__sub {
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.82);
}

.confirm-band__price {
  font-size: 1.3rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.confirm-label {
  font-size: 10px !important;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

@media (prefers-reduced-motion: reduce) {
  .success-badge,
  .s-circle,
  .s-check,
  .confetti-piece,
  .conf-step {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }

  .booking-stepper-fill,
  .booking-summary__progress span {
    animation: none !important;
  }
}
</style>
