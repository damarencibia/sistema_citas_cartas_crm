import { defineStore } from 'pinia';
import { bookingRepository } from '../repositories/booking.repository';
import { useAuthStore } from '@/shared/stores/auth.store';
import { useTenantStore } from '@/shared/stores/tenant.store';
import type {
  Booking,
  CreateBookingDTO,
  CreateBookingResult,
  UpdateBookingDTO,
  BookingFilters,
  BookingStatus,
  ClientBlockCheck,
  WaitlistEntry,
  CreateWaitlistDTO,
  RecurringPattern,
  CreateRecurringDTO,
  RecurringInstance,
  CustomerBookingSummary,
  QrCloseResult,
  QrClosePreview,
  NoShowAction,
  NoShowOptions,
  NoShowResolution,
  WaitlistOfferContact,
  WaitlistSlotOfferResult,
  WaitlistSlotEventAction,
} from '../types/booking.types';

interface BookingStoreState {
  bookings: Booking[];
  currentBooking: Booking | null;
  loading: boolean;
  filters: BookingFilters;
  waitlist: WaitlistEntry[];
  waitlistLoading: boolean;
  recurringPatterns: RecurringPattern[];
  recurringInstances: RecurringInstance[];
  recurringLoading: boolean;
}

function resolveTenantId(): string | null {
  const authStore = useAuthStore();
  if (authStore.tenantId) return authStore.tenantId;
  const tenantStore = useTenantStore();
  return tenantStore.tenant?.id ?? null;
}

export const useBookingStore = defineStore('appointments/bookings', {
  state: (): BookingStoreState => ({
    bookings: [],
    currentBooking: null,
    loading: false,
    filters: {
      employee_id: null,
    },
    waitlist: [],
    waitlistLoading: false,
    recurringPatterns: [],
    recurringInstances: [],
    recurringLoading: false,
  }),

  getters: {
    todayBookings: (state) => {
      const today = new Date().toISOString().split('T')[0];
      return state.bookings.filter((b) => b.date === today);
    },
    pendingBookings: (state) =>
      state.bookings.filter((b) => b.status === 'confirmed'),
    filteredBookings: (state) => {
      let result = state.bookings;
      if (state.filters.employee_id) {
        result = result.filter((b) => b.employee_id === state.filters.employee_id);
      }
      return result;
    },
  },

  actions: {
    async fetchBookings(filters?: BookingFilters) {
      this.loading = true;
      try {
        if (filters) this.filters = { ...this.filters, ...filters };
        this.bookings = await bookingRepository.getByFilters(this.filters);
      } finally {
        this.loading = false;
      }
    },

    async fetchBooking(id: string) {
      this.loading = true;
      try {
        this.currentBooking = await bookingRepository.getById(id);
      } finally {
        this.loading = false;
      }
    },

    async createBooking(dto: CreateBookingDTO): Promise<CreateBookingResult> {
      const tenantId = resolveTenantId();
      if (!tenantId) throw new Error('No tenant ID available');

      const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine;
      // El chequeo de cliente bloqueado es online-only: offline se omite (la
      // cita puede crearse; el bloqueo es una regla de negocio verificable al
      // reconectar, no un problema de integridad).
      if (dto.customer_email && !browserOffline) {
        const blockCheck = await bookingRepository.checkClientBlock(tenantId, dto.customer_email);
        if (blockCheck.is_blocked) {
          throw new Error(
            `Cliente bloqueado hasta el ${blockCheck.blocked_until} por ${blockCheck.no_show_count} no-show(s) reciente(s).`,
          );
        }
      }

      // Offline solo con sesión de personal del tenant (incl. sesión offline
      // restaurada): el público sin sesión nunca encola reservas.
      const allowOffline = useAuthStore().isAuthenticated;
      const result = await bookingRepository.create(dto, tenantId, { allowOffline });
      this.bookings.push(result.booking);
      return result;
    },

    async fetchCustomerBookings(token: string): Promise<CustomerBookingSummary[]> {
      return bookingRepository.getCustomerBookingsByToken(token);
    },

    async updateBooking(id: string, dto: UpdateBookingDTO): Promise<Booking> {
      const updated = await bookingRepository.update(id, dto);
      const index = this.bookings.findIndex((b) => b.id === id);
      if (index !== -1) this.bookings[index] = updated;
      if (this.currentBooking?.id === id) this.currentBooking = updated;
      return updated;
    },

    async updateStatus(
      id: string,
      status: BookingStatus,
      reason?: string,
      cancelledBy?: 'customer' | 'employee' | 'system',
    ): Promise<Booking> {
      const tenantId = resolveTenantId();
      const authStore = useAuthStore();
      const booking = this.bookings.find((b) => b.id === id) ?? this.currentBooking;
      const oldStatus = booking?.status ?? null;

      const updated = await bookingRepository.updateStatus(
        id,
        status,
        reason,
        cancelledBy,
        authStore.user?.id ?? null,
      );
      const index = this.bookings.findIndex((b) => b.id === id);
      if (index !== -1) this.bookings[index] = updated;
      if (this.currentBooking?.id === id) this.currentBooking = updated;

      if (tenantId) {
        const changedBy = cancelledBy ?? 'employee';
        const userName = authStore.userName || changedBy;
        await bookingRepository.logStatusChange(
          tenantId,
          id,
          oldStatus,
          status,
          changedBy as 'customer' | 'employee' | 'system',
          userName,
          reason,
        );
      }

      return updated;
    },

    /**
     * Valida el QR y devuelve el resumen antes de cerrar. No muta nada:
     * el cierre real lo hace `completeBookingByQr` tras la confirmación.
     */
    async previewBookingByQr(qrToken: string): Promise<QrClosePreview> {
      return bookingRepository.previewByQr(qrToken);
    },

    /**
     * Cierra una cita escaneando el QR del cliente. La RPC registra el
     * cambio en booking_status_log, así que aquí solo se sincroniza el
     * estado local y se devuelve el resumen para el cartel de cierre.
     */
    async completeBookingByQr(qrToken: string): Promise<QrCloseResult> {
      const result = await bookingRepository.completeByQr(qrToken);
      const index = this.bookings.findIndex((b) => b.id === result.booking_id);
      if (index !== -1) {
        this.bookings[index] = {
          ...this.bookings[index],
          status: 'completed',
          completed_at: this.bookings[index].completed_at ?? new Date().toISOString(),
        };
      }
      if (this.currentBooking?.id === result.booking_id) {
        this.currentBooking = {
          ...this.currentBooking,
          status: 'completed',
          completed_at: this.currentBooking.completed_at ?? new Date().toISOString(),
        };
      }
      return result;
    },

    async hardDeleteBooking(id: string): Promise<void> {
      await bookingRepository.hardDelete(id);
      this.bookings = this.bookings.filter((b) => b.id !== id);
    },

    async checkClientBlock(customerEmail: string): Promise<ClientBlockCheck> {
      const tenantId = resolveTenantId();
      if (!tenantId) return { is_blocked: false, blocked_until: null, no_show_count: 0 };
      return bookingRepository.checkClientBlock(tenantId, customerEmail);
    },

    async countRecentNoShows(customerEmail: string): Promise<number> {
      const tenantId = resolveTenantId();
      if (!tenantId) return 0;
      return bookingRepository.getNoShowCount(tenantId, customerEmail);
    },

    async getAvailableSlots(
      employeeId: string,
      date: string,
      serviceDuration: number,
      serviceId?: string,
    ) {
      const tenantId = resolveTenantId();
      if (!tenantId) throw new Error('No tenant ID available');
      return bookingRepository.getAvailableSlots(
        tenantId,
        employeeId,
        date,
        serviceDuration,
        serviceId,
      );
    },

    async fetchBookingsForEmployee(employeeId: string, date: string): Promise<Booking[]> {
      return bookingRepository.getByEmployeeAndDate(employeeId, date);
    },

    async reassignBooking(
      bookingId: string,
      newDate: string,
      newStartTime: string,
      serviceDuration: number,
    ): Promise<Booking> {
      const tenantId = resolveTenantId();
      const authStore = useAuthStore();
      const booking = this.bookings.find((b) => b.id === bookingId) ?? this.currentBooking;
      const oldDate = booking?.date;
      const oldTime = booking?.start_time;

      const employeeId = booking?.employee_id;
      if (tenantId && employeeId) {
        const slots = await bookingRepository.getAvailableSlots(
          tenantId,
          employeeId,
          newDate,
          serviceDuration,
          booking!.service_id,
        );
        const slotAvailable = slots.some((s) => s.start_time === newStartTime);
        if (!slotAvailable) {
          throw new Error('El empleado ya tiene una cita en ese horario.');
        }
      }

      const updated = await bookingRepository.reassign(
        bookingId,
        newDate,
        newStartTime,
        serviceDuration,
      );
      const index = this.bookings.findIndex((b) => b.id === bookingId);
      if (index !== -1) this.bookings[index] = updated;
      if (this.currentBooking?.id === bookingId) this.currentBooking = updated;

      if (tenantId) {
        await bookingRepository.logStatusChange(
          tenantId,
          bookingId,
          null,
          'confirmed',
          'employee',
          authStore.userName || 'employee',
          `Reasignado de ${oldDate} ${oldTime?.slice(0, 5)} a ${newDate} ${newStartTime}`,
        );
      }

      return updated;
    },

    // --- Waitlist ---

    async fetchWaitlist() {
      this.waitlistLoading = true;
      try {
        const tenantId = resolveTenantId();
        if (!tenantId) return;
        this.waitlist = await bookingRepository.getWaitlist(tenantId);
      } finally {
        this.waitlistLoading = false;
      }
    },

    async joinWaitlist(dto: CreateWaitlistDTO): Promise<WaitlistEntry> {
      const tenantId = resolveTenantId();
      if (!tenantId) throw new Error('No tenant ID available');
      const entry = await bookingRepository.joinWaitlist(tenantId, dto);
      this.waitlist.push(entry);
      return entry;
    },

    async cancelWaitlistEntry(id: string): Promise<void> {
      await bookingRepository.cancelWaitlistEntry(id);
      const entry = this.waitlist.find((w) => w.id === id);
      if (entry) {
        entry.status = 'cancelled';
        entry.notified_at = null;
        entry.offer_token = null;
        entry.offer_expires_at = null;
      }
    },

    async markWaitlistConverted(id: string): Promise<void> {
      await bookingRepository.markWaitlistConverted(id);
      const entry = this.waitlist.find((w) => w.id === id);
      if (entry) entry.status = 'converted';
    },

    async removeWaitlistEntry(id: string): Promise<void> {
      await bookingRepository.removeWaitlistEntry(id);
      const entry = this.waitlist.find((w) => w.id === id);
      if (entry) {
        entry.status = 'cancelled';
        entry.notified_at = null;
        entry.offer_token = null;
        entry.offer_expires_at = null;
      }
    },

    async getWaitlistOfferByToken(token: string) {
      return bookingRepository.getWaitlistOfferByToken(token);
    },

    async acceptWaitlistOffer(token: string, contact?: WaitlistOfferContact) {
      return bookingRepository.acceptWaitlistOffer(token, contact);
    },

    async declineWaitlistOffer(token: string) {
      return bookingRepository.declineWaitlistOffer(token);
    },

    // --- No-show / turno liberado ---

    async getNoShowOptions(bookingId: string): Promise<NoShowOptions> {
      return bookingRepository.getNoShowOptions(bookingId);
    },

    async resolveNoShow(bookingId: string, action: NoShowAction): Promise<NoShowResolution> {
      const result = await bookingRepository.resolveNoShow(bookingId, action);
      const booking = this.bookings.find((b) => b.id === bookingId);
      if (booking) {
        booking.status = 'no_show';
        booking.no_show_at = new Date().toISOString();
        booking.completed_at = null;
        booking.completed_by = null;
      }
      if (this.currentBooking?.id === bookingId) {
        this.currentBooking.status = 'no_show';
        this.currentBooking.no_show_at = new Date().toISOString();
      }
      return result;
    },

    /** Registra la demanda del turno para estadísticas. */
    async recordWaitlistSlotEvent(
      bookingId: string,
      action: WaitlistSlotEventAction,
      waitlistId?: string | null,
      reason?: string | null,
    ): Promise<string | null> {
      return bookingRepository.recordWaitlistSlotEvent(bookingId, action, waitlistId, reason);
    },

    /** Caduca ofertas vencidas; libera/rota slots como haría el cron del servidor. */
    async expireWaitlistOffers(): Promise<void> {
      await bookingRepository.expireWaitlistOffers();
    },

    /** Ofrece a la cola el turno liberado por una cancelación. */
    async offerWaitlistSlot(
      bookingId: string,
      waitlistId?: string | null,
    ): Promise<WaitlistSlotOfferResult> {
      return bookingRepository.offerWaitlistSlot(bookingId, waitlistId);
    },

    async reopenBooking(bookingId: string): Promise<Booking> {
      const updated = await bookingRepository.reopenBooking(bookingId);
      const index = this.bookings.findIndex((b) => b.id === bookingId);
      if (index !== -1) this.bookings[index] = { ...this.bookings[index], ...updated };
      if (this.currentBooking?.id === bookingId) {
        this.currentBooking = { ...this.currentBooking, ...updated };
      }
      return updated;
    },

    async assignWaitlistToBooking(bookingId: string, waitlistId?: string): Promise<string> {
      const newBookingId = await bookingRepository.assignWaitlistToBooking(bookingId, waitlistId);
      this.waitlist = this.waitlist.filter((w) => w.id !== waitlistId);
      return newBookingId;
    },

    async cancelWaitlistOffer(waitlistId: string): Promise<void> {
      await bookingRepository.cancelWaitlistOffer(waitlistId);
      const entry = this.waitlist.find((w) => w.id === waitlistId);
      if (entry) {
        entry.status = 'waiting';
        entry.notified_at = null;
        entry.offered_slot_date = null;
        entry.offered_slot_time = null;
        entry.offered_slot_end = null;
        entry.offer_expires_at = null;
        entry.offer_token = null;
        entry.offer_created_by = null;
      }
    },

    // --- Recurring Bookings ---

    async fetchRecurringPatterns() {
      this.recurringLoading = true;
      try {
        const tenantId = resolveTenantId();
        if (!tenantId) return;
        this.recurringPatterns = await bookingRepository.getRecurringPatterns(tenantId);
      } finally {
        this.recurringLoading = false;
      }
    },

    async createRecurringPattern(dto: CreateRecurringDTO): Promise<RecurringPattern> {
      const tenantId = resolveTenantId();
      if (!tenantId) throw new Error('No tenant ID available');
      const pattern = await bookingRepository.createRecurringPattern(tenantId, dto);
      this.recurringPatterns.unshift(pattern);
      return pattern;
    },

    async generateInstances(patternId: string): Promise<number> {
      const count = await bookingRepository.generateRecurringInstances(patternId);
      return count;
    },

    async fetchRecurringInstances(patternId: string) {
      this.recurringInstances = await bookingRepository.getRecurringInstances(patternId);
    },

    async cancelRecurringPattern(patternId: string): Promise<void> {
      await bookingRepository.cancelRecurringPattern(patternId);
      const index = this.recurringPatterns.findIndex((p) => p.id === patternId);
      if (index !== -1) {
        this.recurringPatterns[index] = { ...this.recurringPatterns[index], status: 'cancelled' };
      }
    },

    async skipRecurringInstance(instanceId: string): Promise<void> {
      await bookingRepository.skipRecurringInstance(instanceId);
      const index = this.recurringInstances.findIndex((i) => i.id === instanceId);
      if (index !== -1) {
        this.recurringInstances[index] = { ...this.recurringInstances[index], status: 'skipped' };
      }
    },

    setFilters(filters: Partial<BookingFilters>) {
      this.filters = { ...this.filters, ...filters };
    },
  },
});
