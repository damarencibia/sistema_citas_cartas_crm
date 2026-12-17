import type { RouteRecordRaw } from 'vue-router';

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'landing',
    component: () => import('@/modules/marketing/views/LandingView.vue'),
    meta: { title: 'Nexo — Gestión de citas, clientes y eventos', standalone: true },
  },
  {
    path: '/dashboard',
    component: () => import('@/app/layouts/default.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'dashboard',
        redirect: { path: '/appointments/agenda', query: { tab: 'reservas' } },
        meta: { title: 'Reservas', icon: 'mdi-clipboard-text-outline', workspace: 'admin' },
      },
      {
        path: '/appointments',
        meta: { title: 'Citas', icon: 'mdi-calendar-clock' },
        children: [
          {
            path: 'agenda',
            name: 'agenda',
            component: () => import('@/modules/appointments/views/AgendaView.vue'),
            meta: { title: 'Agenda', immersive: true },
          },
          {
            path: 'categories',
            redirect: '/appointments/catalog',
          },
          {
            path: 'catalog',
            name: 'service-catalog',
            component: () => import('@/modules/appointments/views/ServiceCatalogView.vue'),
            meta: { title: 'Catálogo y Servicios', role: 'admin' },
          },
          {
            path: 'services',
            redirect: '/appointments/catalog',
          },
          {
            path: 'my-services',
            name: 'my-services',
            component: () => import('@/modules/appointments/views/MyServicesView.vue'),
            meta: { title: 'Mis Servicios', role: 'employee', workspace: 'work' },
          },
          {
            path: 'customers',
            name: 'my-customers',
            component: () => import('@/modules/crm/views/CustomerListView.vue'),
            props: { scope: 'employee' },
            meta: { title: 'Clientes', role: 'employee', workspace: 'work' },
          },
          {
            path: 'my-stats',
            name: 'my-stats',
            component: () => import('@/modules/appointments/views/StatisticsView.vue'),
            meta: { title: 'Estadísticas', role: 'employee', workspace: 'work' },
          },
          {
            path: 'stats',
            name: 'statistics',
            component: () => import('@/modules/appointments/views/StatisticsView.vue'),
            meta: { title: 'Estadísticas', workspace: 'admin' },
          },
          {
            path: 'employees',
            name: 'employees',
            component: () => import('@/modules/appointments/views/EmployeesView.vue'),
            meta: { title: 'Empleados', role: 'admin', workspace: 'admin' },
          },
          {
            path: 'service-directory',
            name: 'service-directory',
            component: () => import('@/modules/appointments/views/ServiceDirectoryView.vue'),
            meta: { title: 'Categorias', role: 'admin', workspace: 'admin' },
          },
          {
            path: 'schedules',
            name: 'schedules',
            component: () => import('@/modules/appointments/views/SchedulesView.vue'),
            meta: { title: 'Horarios', immersive: true },
          },
          {
            path: 'bookings',
            redirect: '/appointments/agenda',
          },
          {
            path: 'history',
            name: 'booking-history',
            component: () => import('@/modules/appointments/views/BookingHistoryView.vue'),
            meta: { title: 'Historial', workspace: 'admin' },
          },
        ],
      },
      {
        path: '/events',
        meta: { title: 'Eventos', icon: 'mdi-calendar-star', workspace: 'admin' },
        children: [
          {
            path: '',
            name: 'events',
            component: () => import('@/modules/events/views/EventsView.vue'),
            meta: { title: 'Eventos' },
          },
        ],
      },
      {
        path: '/crm',
        meta: { title: 'CRM', icon: 'mdi-account-group', workspace: 'admin' },
        children: [
          {
            path: 'customers',
            name: 'customers',
            component: () => import('@/modules/crm/views/CustomerListView.vue'),
            props: { scope: 'admin' },
            meta: { title: 'Clientes' },
          },
          {
            path: 'customers/:id',
            name: 'customer-detail',
            component: () => import('@/modules/crm/views/CustomerDetailView.vue'),
            meta: { title: 'Detalle Cliente' },
          },
          {
            path: 'tags',
            name: 'crm-tags',
            component: () => import('@/modules/crm/views/TagsManagementView.vue'),
            meta: { title: 'Etiquetas' },
          },
          {
            path: 'loyalty',
            name: 'crm-loyalty',
            component: () => import('@/modules/crm/views/LoyaltyConfigView.vue'),
            meta: { title: 'Fidelización' },
          },
        ],
      },
      {
        path: '/settings',
        meta: { title: 'Configuración', icon: 'mdi-cog' },
        redirect: '/settings/business',
        children: [
          {
            path: 'business',
            name: 'business-profile',
            component: () => import('@/modules/admin/views/BusinessProfileView.vue'),
            meta: { title: 'Mi Negocio', workspace: 'admin' },
          },
          {
            path: 'account',
            name: 'account',
            component: () => import('@/modules/admin/views/AccountView.vue'),
            meta: { title: 'Mi Cuenta' },
          },
          {
            path: 'modules',
            name: 'modules-config',
            component: () => import('@/modules/admin/views/ModulesConfigView.vue'),
            meta: { title: 'Módulos', workspace: 'admin' },
          },
          {
            path: 'portal',
            name: 'portal-settings',
            component: () => import('@/modules/admin/views/PortalSettingsView.vue'),
            meta: { title: 'Página pública', workspace: 'admin' },
          },
          {
            path: 'appointments-config',
            name: 'appointments-config',
            component: () => import('@/modules/admin/views/AppointmentSettingsView.vue'),
            meta: { title: 'Config. Citas', workspace: 'admin' },
          },
        ],
      },
    ],
  },
  {
    path: '/platform',
    component: () => import('@/app/layouts/platform.vue'),
    meta: { requiresAuth: true, role: 'super_admin' },
    children: [
      {
        path: '',
        redirect: '/platform/overview',
      },
      {
        path: 'overview',
        name: 'platform-overview',
        component: () => import('@/modules/platform/views/PlatformOverviewView.vue'),
        meta: { title: 'Resumen de plataforma' },
      },
      {
        path: 'tenants',
        name: 'platform-tenants',
        component: () => import('@/modules/platform/views/TenantsListView.vue'),
        meta: { title: 'Tenants' },
      },
      {
        path: 'tenants/:id',
        name: 'platform-tenant-detail',
        component: () => import('@/modules/platform/views/TenantDetailView.vue'),
        meta: { title: 'Detalle de tenant' },
      },
      {
        path: 'account',
        name: 'platform-account',
        component: () => import('@/modules/platform/views/PlatformAccountView.vue'),
        meta: { title: 'Mi cuenta' },
      },
    ],
  },
  {
    path: '/blocked',
    name: 'account-blocked',
    component: () => import('@/modules/platform/views/BlockedView.vue'),
    meta: { title: 'Cuenta vencida', requiresAuth: true, standalone: true },
  },
  {
    path: '/offline-expired',
    name: 'offline-expired',
    component: () => import('@/modules/admin/views/OfflineExpiredView.vue'),
    meta: { title: 'Sin conexión', requiresAuth: true, standalone: true },
  },
  {
    path: '/admin/tenants',
    redirect: '/platform/tenants',
  },
  {
    path: '/admin/tenants/:id',
    redirect: (to) => `/platform/tenants/${to.params.id}`,
  },
  {
    path: '/admin/stats',
    redirect: '/platform/overview',
  },
  {
    path: '/admin/audit',
    redirect: '/platform/overview',
  },
  {
    path: '/admin/:pathMatch(.*)*',
    redirect: '/platform/overview',
  },
  {
    path: '/auth',
    component: () => import('@/app/layouts/auth.vue'),
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/modules/admin/views/auth/LoginView.vue'),
        meta: { title: 'Iniciar Sesión', standalone: true },
      },
      {
        path: 'register',
        name: 'register',
        component: () => import('@/modules/admin/views/auth/RegisterView.vue'),
        meta: { title: 'Registrarse', standalone: true },
      },
      {
        path: 'forgot-password',
        name: 'forgot-password',
        component: () => import('@/modules/admin/views/auth/ForgotPasswordView.vue'),
        meta: { title: 'Recuperar Contraseña', standalone: true },
      },
      {
        path: 'reset-password',
        name: 'reset-password',
        component: () => import('@/modules/admin/views/auth/ResetPasswordView.vue'),
        meta: { title: 'Resetear Contraseña', standalone: true },
      },
    ],
  },
  {
    path: '/:slug',
    component: () => import('@/app/layouts/public.vue'),
    children: [
      {
        path: '',
        name: 'public-business-profile',
        component: () => import('@/modules/appointments/views/BusinessProfileView.vue'),
        meta: { title: 'Inicio' },
      },
      {
        path: 'booking',
        name: 'public-booking',
        component: () => import('@/modules/appointments/views/PublicBookingView.vue'),
        meta: { title: 'Reservar Cita' },
      },
      {
        path: 'events',
        name: 'public-events',
        component: () => import('@/modules/events/views/PublicEventsView.vue'),
        meta: { title: 'Eventos' },
      },
      {
        path: 'events/registration/:token',
        name: 'public-registration-status',
        component: () => import('@/modules/events/views/PublicRegistrationStatusView.vue'),
        meta: { title: 'Mi Registro' },
      },
      {
        path: 'events/:eventId',
        name: 'public-event-detail',
        component: () => import('@/modules/events/views/PublicEventDetailView.vue'),
        meta: { title: 'Evento' },
      },
      {
        path: 'portal',
        name: 'client-portal',
        component: () => import('@/modules/crm/views/ClientPortalView.vue'),
        meta: { title: 'Mi Portal' },
      },
      {
        path: 'waitlist/accept/:token',
        name: 'waitlist-accept',
        component: () => import('@/modules/appointments/views/WaitlistOfferView.vue'),
        meta: { title: 'Oferta de Lista de Espera' },
      },
      {
        path: 'waitlist/decline/:token',
        name: 'waitlist-decline',
        component: () => import('@/modules/appointments/views/WaitlistOfferView.vue'),
        meta: { title: 'Lista de Espera' },
      },
      {
        path: 'reservas/:token',
        name: 'my-bookings',
        component: () => import('@/modules/appointments/views/MyBookingsView.vue'),
        meta: { title: 'Mis Reservas' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/shared/components/NotFoundView.vue'),
    meta: { title: '404' },
  },
];
