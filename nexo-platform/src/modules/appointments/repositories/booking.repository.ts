import { supabase } from '@/shared/api/supabase.client';
import {
  cacheBookings,
  getCachedBooking,
  getCachedBookings,
  getCachedEmployeeServices,
  putBooking,
} from '@/shared/offline/local-db';
import { enqueueAndCount, isNetworkLikeError } from '@/shared/offline/sync';
import type { Database } from '@/shared/types/supabase.gen';
import type {
  Booking,
  CreateBookingDTO,
  CreateBookingResult,
  CustomerBookingSummary,
  UpdateBookingDTO,
  BookingFilters,
  AvailableSlot,
  ClientBlockCheck,
  StatusChangedBy,
  WaitlistEntry,
  CreateWaitlistDTO,
  RecurringPattern,
  CreateRecurringDTO,
  RecurringInstance,
  BookingStatus,
  BookingStatusLog,
  QrCloseResult,
  QrClosePreview,
  NoShowAction,
  NoShowOptions,
  NoShowResolution,
  WaitlistOfferContact,
  WaitlistOfferSummary,
  WaitlistSlotOfferResult,
  WaitlistSlotEventAction,
} from '../types/booking.types';

const TABLE = 'bookings' as const;

type BookingUpdate = Database['public']['Tables']['bookings']['Update'];

const VALID_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending_approval: ['confirmed', 'cancelled'],
  confirmed: ['in_progress', 'completed', 'cancelled', 'no_show'],
  in_progress: ['completed', 'cancelled', 'no_show'],
  completed: ['no_show', 'confirmed', 'cancelled'],
  no_show: ['completed', 'confirmed', 'cancelled'],
  cancelled: [],
};

function computeEndTime(startTime: string, durationMinutes: number): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes + durationMinutes;
  if (totalMinutes >= 24 * 60) {
    throw new Error('El servicio excede el horario laboral (cruza medianoche).');
  }
  const endH = Math.floor(totalMinutes / 60);
  const endM = totalMinutes % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

function normalizeTime(t: string): string {
  return t.length === 5 ? `${t}:00` : t;
}

function extractCustomerUpsert(
  result: unknown,
): { customerId: string | null; accessToken: string | null } {
  if (Array.isArray(result) && result.length > 0) {
    const row = result[0] as { id?: string; access_token?: string | null };
    return { customerId: row?.id ?? null, accessToken: row?.access_token ?? null };
  }
  if (typeof result === 'string') {
    return { customerId: result, accessToken: null };
  }
  return { customerId: null, accessToken: null };
}

/**
 * Alta de cita 100% offline (personal autenticado del tenant): fila con UUID
 * de cliente, espejo local optimista y operación `booking.create` en la
 * cola. Al reconectar, sync.ts la inserta con upsert (idempotente); si el
 * horario fue ocupado mientras tanto, el servidor la rechaza y queda
 * estacionada visible para resolución manual. La duración sale del caché
 * local de servicios del empleado (o de `custom_duration_minutes`).
 */
async function createBookingOffline(
  dto: CreateBookingDTO,
  tenantId: string,
): Promise<CreateBookingResult> {
  const duration =
    dto.custom_duration_minutes ??
    (await getCachedEmployeeServices(dto.employee_id!)).find((s) => s.id === dto.service_id)
      ?.duration_minutes ??
    null;
  if (!duration) {
    throw new Error('Sin conexión y sin datos locales de ese servicio. Conectate una vez para cargarlo y reintenta.');
  }
  const row = {
    id: crypto.randomUUID(),
    tenant_id: tenantId,
    service_id: dto.service_id,
    employee_id: dto.employee_id!,
    date: dto.date,
    start_time: normalizeTime(dto.start_time),
    end_time: computeEndTime(dto.start_time, duration),
    status: 'confirmed',
    requires_approval: false,
    customer_id: null,
    customer_name: dto.customer_name ?? null,
    customer_email: dto.customer_email ?? null,
    customer_phone: dto.customer_phone ?? null,
    notes: dto.notes ?? null,
    source: dto.source ?? 'manual',
    participant_count: dto.participant_count ?? 1,
    resource_id: dto.resource_id ?? null,
    custom_duration_minutes: dto.custom_duration_minutes ?? null,
    whatsapp_consent: dto.whatsapp_consent ?? false,
  };
  await enqueueAndCount('booking.create', { row });
  const now = new Date().toISOString();
  const optimistic = {
    ...row,
    created_at: now,
    updated_at: now,
    cancellation_reason: null,
    cancelled_by: null,
    cancelled_at: null,
    no_show_at: null,
    qr_token: null,
    completed_at: null,
    completed_by: null,
    late_minutes: null,
    deleted_at: null,
  } as unknown as Booking;
  await putBooking(optimistic);
  return { booking: optimistic, accessToken: null };
}

export const bookingRepository = {
  async getByFilters(filters: BookingFilters): Promise<Booking[]> {
    const cachedFallback = () =>
      getCachedBookings({
        date: filters.date,
        dateFrom: filters.date_from,
        dateTo: filters.date_to,
        employeeId: filters.employee_id,
      });

    // Sin conexión: directo a la copia local (IndexedDB).
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return cachedFallback();
    }

    let query = supabase
      .from(TABLE)
      .select(
        '*, service:service_id(name, duration_minutes, color, price, currency, category:category_id(name)), employee:employee_id(first_name, last_name, color)',
      )
      .is('deleted_at', null)
      .order('date', { ascending: true })
      .order('start_time', { ascending: true });

    if (!filters.includeCancelled) {
      query = query.not('status', 'eq', 'cancelled');
    }

    if (filters.date) {
      query = query.eq('date', filters.date);
    }
    if (filters.date_from) {
      query = query.gte('date', filters.date_from);
    }
    if (filters.date_to) {
      query = query.lte('date', filters.date_to);
    }
    if (filters.employee_id) {
      query = query.eq('employee_id', filters.employee_id);
    }

    const { data, error } = await query;
    if (error) {
      // Fallo de red/timeout: servir la copia local en vez de romper la vista.
      if (isNetworkLikeError(error)) return cachedFallback();
      throw error;
    }
    const rows = (data ?? []) as unknown as Booking[];
    void cacheBookings(rows);
    return rows;
  },

  async getById(id: string): Promise<Booking | null> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return (await getCachedBooking(id)) ?? null;
    }
    const { data, error } = await supabase
      .from(TABLE)
      .select(
        '*, service:service_id(name, duration_minutes, color, price, currency, category:category_id(name)), employee:employee_id(first_name, last_name, color)',
      )
      .eq('id', id)
      .single();
    if (error) {
      if (isNetworkLikeError(error)) return (await getCachedBooking(id)) ?? null;
      throw error;
    }
    if (data) void cacheBookings([data as unknown as Booking]);
    return data as unknown as Booking | null;
  },

  async getCustomerBookingsByToken(token: string): Promise<CustomerBookingSummary[]> {
    const { data, error } = await supabase.rpc('get_customer_bookings_by_token', {
      p_token: token,
    });
    if (error) throw error;
    return (data ?? []) as unknown as CustomerBookingSummary[];
  },

  async create(
    dto: CreateBookingDTO,
    tenantId: string,
    opts?: { allowOffline?: boolean },
  ): Promise<CreateBookingResult> {
    if (!dto.employee_id) {
      throw new Error('La cita requiere un empleado asignado');
    }

    // Offline (solo personal autenticado del tenant, ver booking.store):
    // la cita se crea local con UUID de cliente y entra a la cola; al
    // reconectar sube por sync.ts como `booking.create` (upsert idempotente).
    // El alta de cliente en CRM sigue ocurriendo vía trigger de BD sobre el
    // insert. Sin sesión (público/invitado) NO se encola: la reserva pública
    // requiere conexión y falla con mensaje claro.
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (offline) {
      if (!opts?.allowOffline) {
        throw new Error('Sin conexión. La reserva pública requiere conexión; intentá de nuevo cuando vuelva.');
      }
      return createBookingOffline(dto, tenantId);
    }

    let customerId: string | null = null;
    let accessToken: string | null = null;
    if (dto.customer_email || dto.customer_phone) {
      const { data: customer, error: customerError } = await supabase.rpc(
        'upsert_booking_customer',
        {
          p_tenant_id: tenantId,
          p_customer_name: dto.customer_name ?? '',
          p_customer_email: dto.customer_email ?? '',
          p_customer_phone: dto.customer_phone ?? '',
        },
      );
      if (customerError) throw customerError;
      const { customerId: upsertedId, accessToken: upsertedToken } =
        extractCustomerUpsert(customer);
      customerId = upsertedId;
      accessToken = upsertedToken;
    }

    // SECURITY DEFINER en BD (20261208120000_public_booking_rpc_returning_fix):
    // un INSERT con .select() (RETURNING) bajo el rol anon —o con el JWT de
    // un usuario logueado de OTRO tenant— viola RLS (42501) porque anon no
    // tiene SELECT en bookings. La RPC inserta y devuelve la fila creada.
    const { data, error } = await (supabase as any).rpc('create_public_booking', {
      p_tenant_id: tenantId,
      p_service_id: dto.service_id,
      p_employee_id: dto.employee_id,
      p_date: dto.date,
      p_start_time: normalizeTime(dto.start_time),
      p_customer_id: customerId,
      p_customer_name: dto.customer_name ?? null,
      p_customer_email: dto.customer_email ?? null,
      p_customer_phone: dto.customer_phone ?? null,
      p_notes: dto.notes ?? null,
      p_source: dto.source ?? 'online',
      p_participant_count: dto.participant_count ?? 1,
      p_resource_id: dto.resource_id ?? null,
      p_custom_duration_minutes: dto.custom_duration_minutes ?? null,
      p_whatsapp_consent: dto.whatsapp_consent ?? false,
    });
    if (error) {
      // Los mensajes de los triggers de BD ya vienen en español y listos
      // para mostrar (p. ej. doble reserva, servicio que cruza medianoche).
      if (error.message?.includes('check') || error.message?.includes('overlap')) {
        throw new Error('El empleado ya tiene una cita en ese horario.');
      }
      throw new Error(error.message ?? 'No pudimos procesar tu solicitud. Intenta de nuevo.');
    }
    return { booking: data as Booking, accessToken };
  },

  async update(id: string, dto: UpdateBookingDTO): Promise<Booking> {
    const { data: current, error: fetchError } = await supabase
      .from(TABLE)
      .select('*')
      .eq('id', id)
      .single();
    if (fetchError) throw fetchError;

    let duration: number;
    const customDuration = dto.custom_duration_minutes ?? current.custom_duration_minutes;
    if (customDuration != null) {
      duration = customDuration;
    } else {
      const serviceId = dto.service_id ?? current.service_id;
      const { data: serviceData, error: serviceError } = await supabase
        .from('services')
        .select('duration_minutes')
        .eq('id', serviceId)
        .single();
      if (serviceError) throw serviceError;
      duration = serviceData.duration_minutes;
    }

    const startTime = dto.start_time ?? current.start_time;
    const endTime = computeEndTime(startTime, duration);

    const payload: BookingUpdate = {
      updated_at: new Date().toISOString(),
      end_time: endTime,
    };
    if (dto.service_id) payload.service_id = dto.service_id;
    if (dto.employee_id) payload.employee_id = dto.employee_id;
    if (dto.date) payload.date = dto.date;
    if (dto.start_time) payload.start_time = dto.start_time;
    if (dto.custom_duration_minutes !== undefined)
      payload.custom_duration_minutes = dto.custom_duration_minutes;
    if (dto.resource_id !== undefined) payload.resource_id = dto.resource_id;
    if (dto.participant_count !== undefined) payload.participant_count = dto.participant_count;
    if (dto.whatsapp_consent !== undefined) payload.whatsapp_consent = dto.whatsapp_consent;
    if (dto.customer_name !== undefined) payload.customer_name = dto.customer_name;
    if (dto.customer_email !== undefined) payload.customer_email = dto.customer_email;
    if (dto.customer_phone !== undefined) payload.customer_phone = dto.customer_phone;
    if (dto.notes !== undefined) payload.notes = dto.notes;

    if (dto.customer_email && dto.customer_email !== current.customer_email) {
      const { data: customer, error: customerError } = await supabase.rpc(
        'upsert_booking_customer',
        {
          p_tenant_id: current.tenant_id,
          p_customer_name: dto.customer_name ?? current.customer_name ?? '',
          p_customer_email: dto.customer_email ?? '',
          p_customer_phone: dto.customer_phone ?? current.customer_phone ?? '',
        },
      );
      if (customerError) throw customerError;
      payload.customer_id = extractCustomerUpsert(customer).customerId;
    }

    const { data, error } = await supabase
      .from(TABLE)
      .update(payload)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Booking;
  },

  async updateStatus(
    id: string,
    status: BookingStatus,
    reason?: string,
    cancelledBy: 'customer' | 'employee' | 'system' = 'employee',
    completedBy?: string | null,
  ): Promise<Booking> {
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

    // Estado actual: desde el servidor si hay conexión; desde la copia
    // local si no (o si la lectura falla por red).
    let currentStatus: BookingStatus | undefined;
    let fetchError: { message: string } | null = null;
    if (!isOffline) {
      const { data: current, error } = await supabase
        .from(TABLE)
        .select('status')
        .eq('id', id)
        .single();
      if (!error) {
        currentStatus = current.status as BookingStatus;
      } else if (!isNetworkLikeError(error)) {
        throw error;
      } else {
        fetchError = error;
      }
    }
    if (!currentStatus) {
      const cached = await getCachedBooking(id);
      if (!cached) {
        throw fetchError ?? new Error('Sin conexión y sin copia local de la cita.');
      }
      currentStatus = cached.status as BookingStatus;
    }

    const allowed = VALID_TRANSITIONS[currentStatus];
    if (allowed && !allowed.includes(status)) {
      throw new Error(`No se puede transicionar de "${currentStatus}" a "${status}".`);
    }

    const updatePayload: BookingUpdate = {
      status,
      updated_at: new Date().toISOString(),
    };
    if (status === 'cancelled') {
      // La constraint bookings_check1 exige cancellation_reason cuando
      // cancelled_at tiene valor. Default según quién cancela.
      const fallbackReason = cancelledBy === 'customer'
        ? 'Cancelada por el cliente'
        : cancelledBy === 'system'
          ? 'Cancelada automáticamente'
          : 'Cancelada por el empleado';
      updatePayload.cancellation_reason = reason?.trim() ? reason.trim() : fallbackReason;
      updatePayload.cancelled_by = cancelledBy;
      updatePayload.cancelled_at = new Date().toISOString();
    }
    if (status === 'no_show') {
      updatePayload.no_show_at = new Date().toISOString();
    }
    if (currentStatus === 'no_show' && status !== 'no_show') {
      updatePayload.no_show_at = null;
    }
    if (status === 'completed') {
      updatePayload.completed_at = new Date().toISOString();
      updatePayload.completed_by = completedBy ?? null;
    }
    if (currentStatus === 'completed' && status !== 'completed') {
      updatePayload.completed_at = null;
      updatePayload.completed_by = null;
    }

    const applyOptimistic = async (): Promise<Booking> => {
      await enqueueAndCount('booking.update', {
        id,
        update: updatePayload as Record<string, unknown>,
      });
      const cached = await getCachedBooking(id);
      const optimistic = { ...(cached ?? { id }), ...updatePayload } as Booking;
      await putBooking(optimistic);
      return optimistic;
    };

    if (isOffline) return applyOptimistic();

    const { data, error } = await supabase
      .from(TABLE)
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single();
    if (error) {
      // Cayó la red entre la lectura y la escritura: encolar y seguir local.
      if (isNetworkLikeError(error)) return applyOptimistic();
      throw error;
    }
    void cacheBookings([data as Booking]);
    return data as Booking;
  },

  /**
   * Valida el QR antes de cerrar (sin mutar nada): devuelve el resumen de la
   * cita y si el usuario actual es el especialista asignado. Permite mostrar
   * una confirmación y bloquear QR de citas ajenas antes de cualquier cambio.
   */
  async previewByQr(qrToken: string): Promise<QrClosePreview> {
    // RPC nueva: aún no está en los tipos generados de Supabase.
    const { data, error } = await (supabase as any).rpc('preview_booking_by_qr', {
      p_qr_token: qrToken,
    });
    if (error) throw error;
    const row = data?.[0];
    if (!row) {
      throw new Error('Código QR no válido');
    }
    return {
      booking_id: row.booking_id,
      can_close: row.can_close,
      block_reason: row.block_reason,
      status: row.status,
      already_completed: row.already_completed,
      customer_name: row.customer_name,
      service_name: row.service_name,
      employee_name: row.employee_name,
      date: row.date,
      start_time: row.start_time,
      end_time: row.end_time,
    } satisfies QrClosePreview;
  },

  /**
   * Cierra una cita desde el QR del cliente.
   * La validación de negocio/permisos/estado/fecha vive en la RPC
   * `complete_booking_by_qr` (SECURITY DEFINER); el log de estado
   * también lo escribe la RPC, por lo que aquí no se registra otro.
   */
  async completeByQr(qrToken: string): Promise<QrCloseResult> {
    const { data, error } = await supabase.rpc('complete_booking_by_qr', {
      p_qr_token: qrToken,
    });
    if (error) throw error;
    const row = data?.[0];
    if (!row) {
      throw new Error('Código QR no válido');
    }
    return {
      booking_id: row.booking_id,
      status: row.status,
      already_completed: row.already_completed,
      customer_name: row.customer_name,
      service_name: row.service_name,
      employee_name: row.employee_name,
      date: row.date,
      start_time: row.start_time,
      end_time: row.end_time,
    } satisfies QrCloseResult;
  },

  async logStatusChange(
    tenantId: string,
    bookingId: string,
    oldStatus: string | null,
    newStatus: string,
    changedBy: StatusChangedBy,
    changedByName?: string,
    reason?: string,
  ): Promise<void> {
    const row = {
      // UUID de cliente: el sync sube con upsert por id, sin duplicar el log
      // si la respuesta original se perdió (idempotencia).
      id: crypto.randomUUID(),
      tenant_id: tenantId,
      booking_id: bookingId,
      old_status: oldStatus,
      new_status: newStatus,
      changed_by: changedBy,
      changed_by_name: changedByName ?? null,
      reason: reason ?? null,
    };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueAndCount('booking.logStatus', { row });
      return;
    }
    const { error } = await supabase.from('booking_status_log').insert(row);
    if (error) {
      if (isNetworkLikeError(error)) {
        await enqueueAndCount('booking.logStatus', { row });
        return;
      }
      throw error;
    }
  },

  async getStatusLogByBooking(bookingId: string): Promise<BookingStatusLog[]> {
    const { data, error } = await supabase
      .from('booking_status_log')
      .select('*')
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as BookingStatusLog[];
  },

  async checkClientBlock(tenantId: string, customerEmail: string): Promise<ClientBlockCheck> {
    if (!customerEmail) return { is_blocked: false, blocked_until: null, no_show_count: 0 };
    const { data, error } = await supabase.rpc('is_client_blocked', {
      p_tenant_id: tenantId,
      p_customer_email: customerEmail,
    });
    if (error) throw error;
    const result = data?.[0];
    return {
      is_blocked: result?.is_blocked ?? false,
      blocked_until: result?.blocked_until ?? null,
      no_show_count: result?.no_show_count ?? 0,
    };
  },

  async countRecentNoShows(
    tenantId: string,
    customerEmail: string,
    days: number = 30,
  ): Promise<number> {
    if (!customerEmail) return 0;
    const { data, error } = await supabase.rpc('count_recent_no_shows', {
      p_tenant_id: tenantId,
      p_customer_email: customerEmail,
      p_days: days,
    });
    if (error) throw error;
    return (data as number) ?? 0;
  },

  async getNoShowCount(tenantId: string, customerEmail: string): Promise<number> {
    const { count, error } = await supabase
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .ilike('customer_email', customerEmail)
      .eq('status', 'no_show');
    if (error) throw error;
    return count ?? 0;
  },

  async getAppointmentConfig(tenantId: string): Promise<{
    auto_start: boolean;
    grace_period_minutes: number;
    max_no_shows: number;
    block_duration_days: number;
  } | null> {
    const { data, error } = await supabase
      .from('tenants')
      .select('config')
      .eq('id', tenantId)
      .single();
    if (error) throw error;
    const rawConfig = (data as { config: Record<string, unknown> | null })?.config;
    if (!rawConfig) return null;
    const appointments = rawConfig.appointments as Record<string, unknown> | undefined;
    if (!appointments) return null;

    const noShowPolicy = (appointments.no_show_policy ?? appointments) as Record<string, unknown>;

    return {
      auto_start: (appointments.auto_start as boolean) ?? false,
      grace_period_minutes: (noShowPolicy.grace_period_minutes as number) ?? 15,
      max_no_shows: (noShowPolicy.max_no_shows as number) ?? 2,
      block_duration_days: (noShowPolicy.block_duration_days as number) ?? 30,
    };
  },

  async createClientBlock(
    tenantId: string,
    customerEmail: string,
    blockedUntil: string,
    reason: string,
    noShowCount: number,
  ): Promise<void> {
    const { error } = await supabase.from('client_blocks').upsert(
      {
        tenant_id: tenantId,
        customer_email: customerEmail,
        blocked_until: blockedUntil,
        reason,
        no_show_count: noShowCount,
      },
      {
        onConflict: 'tenant_id,customer_email',
      },
    );
    if (error) throw error;
  },

  async approveBooking(bookingId: string, approvedBy: string, reason?: string): Promise<Booking> {
    const { data, error } = await supabase
      .from(TABLE)
      .update({
        status: 'confirmed',
        updated_at: new Date().toISOString(),
      } as BookingUpdate)
      .eq('id', bookingId)
      .select()
      .single();
    if (error) throw error;

    await supabase.from('booking_approvals').insert({
      booking_id: bookingId,
      tenant_id: data.tenant_id,
      action: 'approved',
      approved_by: approvedBy,
      reason: reason ?? null,
    });

    return data as Booking;
  },

  async rejectBooking(bookingId: string, approvedBy: string, reason?: string): Promise<Booking> {
    const { data, error } = await supabase
      .from(TABLE)
      .update({
        status: 'cancelled',
        cancellation_reason: reason?.trim() || 'Rechazado por administrador',
        cancelled_by: 'employee',
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as BookingUpdate)
      .eq('id', bookingId)
      .select()
      .single();
    if (error) throw error;

    await supabase.from('booking_approvals').insert({
      booking_id: bookingId,
      tenant_id: data.tenant_id,
      action: 'rejected',
      approved_by: approvedBy,
      reason: reason ?? null,
    });

    return data as Booking;
  },

  async getAvailableSlots(
    tenantId: string,
    employeeId: string,
    date: string,
    serviceDuration: number,
    serviceId?: string,
  ): Promise<AvailableSlot[]> {
    const { data, error } = await supabase.rpc('get_available_slots', {
      p_tenant_id: tenantId,
      p_employee_id: employeeId,
      p_date: date,
      p_service_duration: serviceDuration,
      p_service_id: serviceId ?? undefined,
    });
    if (error) throw error;
    return (data ?? []) as AvailableSlot[];
  },

  async getFullSlotGrid(
    tenantId: string,
    employeeId: string,
    date: string,
    serviceDuration: number,
    serviceId?: string,
  ): Promise<AvailableSlot[]> {
    const { data, error } = await (supabase as any).rpc('get_full_slot_grid', {
      p_tenant_id: tenantId,
      p_employee_id: employeeId,
      p_date: date,
      p_service_duration: serviceDuration,
      p_service_id: serviceId ?? undefined,
    });
    if (error) throw error;
    return (data ?? []) as AvailableSlot[];
  },

  async getByEmployeeAndDate(employeeId: string, date: string): Promise<Booking[]> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return getCachedBookings({ date, employeeId });
    }
    const { data, error } = await supabase
      .from(TABLE)
      .select(
        '*, service:service_id(name, duration_minutes, color, price, currency, category:category_id(name)), employee:employee_id(first_name, last_name, color)',
      )
      .eq('employee_id', employeeId)
      .eq('date', date)
      .not('status', 'eq', 'cancelled')
      .is('deleted_at', null)
      .order('start_time', { ascending: true });
    if (error) {
      if (isNetworkLikeError(error)) return getCachedBookings({ date, employeeId });
      throw error;
    }
    const rows = (data ?? []) as unknown as Booking[];
    void cacheBookings(rows);
    return rows;
  },

  async reassign(
    bookingId: string,
    newDate: string,
    newStartTime: string,
    serviceDuration: number,
  ): Promise<Booking> {
    const endTime = computeEndTime(newStartTime, serviceDuration);

    const { data, error } = await supabase
      .from(TABLE)
      .update({
        date: newDate,
        start_time: newStartTime,
        end_time: endTime,
        updated_at: new Date().toISOString(),
      } as BookingUpdate)
      .eq('id', bookingId)
      .select()
      .single();
    if (error) throw error;
    return data as Booking;
  },

  async hardDelete(id: string): Promise<void> {
    const { error } = await (supabase as any).from('bookings').delete().eq('id', id);
    if (error) throw error;
  },

  // --- Waitlist ---

  async getWaitlist(tenantId: string): Promise<WaitlistEntry[]> {
    // Lista de espera accesoria: sin red se muestra vacía en vez de romper
    // el arranque de la agenda offline.
    if (typeof navigator !== 'undefined' && !navigator.onLine) return [];
    const { data, error } = await (supabase as any)
      .from('waitlist')
      .select(
        '*, service:service_id(name, duration_minutes, color, category:category_id(name)), employee:employee_id(first_name, last_name, color)',
      )
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: true });
    if (error) {
      if (isNetworkLikeError(error)) return [];
      throw error;
    }
    return (data ?? []) as unknown as WaitlistEntry[];
  },

  async joinWaitlist(tenantId: string, dto: CreateWaitlistDTO): Promise<WaitlistEntry> {
    const preferredTimes = (
      dto.preferred_times?.length
        ? dto.preferred_times
        : dto.preferred_time_start
          ? [dto.preferred_time_start]
          : []
    ).map(normalizeTime);

    // Igual que create(): el INSERT con .select() viola RLS para anon
    // (sin SELECT en waitlist). La RPC calcula la posición bajo lock
    // por tenant, inserta y devuelve la fila creada.
    const { data, error } = await (supabase as any).rpc('join_public_waitlist', {
      p_tenant_id: tenantId,
      p_service_id: dto.service_id,
      p_employee_id: dto.employee_id ?? null,
      p_preferred_date: dto.preferred_date,
      p_preferred_times: preferredTimes,
      p_preferred_time_start: preferredTimes[0] ?? dto.preferred_time_start ?? null,
      p_preferred_time_end: dto.preferred_time_end ?? null,
      p_customer_name: dto.customer_name,
      p_customer_email: dto.customer_email,
      p_customer_phone: dto.customer_phone ?? null,
      p_preference: dto.preference ?? 'exact',
    });
    if (error) throw new Error(error.message ?? 'No pudimos unirte a la lista de espera.');
    return data as unknown as WaitlistEntry;
  },

  async cancelWaitlistEntry(id: string): Promise<void> {
    // Se conserva la solicitud (soft-cancel) para estadísticas.
    const { error } = await (supabase as any).rpc('cancel_waitlist_entry', {
      p_waitlist_id: id,
    });
    if (error) throw error;
  },

  async removeWaitlistEntry(id: string): Promise<void> {
    // Misma operación: la solicitud queda en historial como cancelada.
    const { error } = await (supabase as any).rpc('cancel_waitlist_entry', {
      p_waitlist_id: id,
    });
    if (error) throw error;
  },

  async markWaitlistConverted(id: string): Promise<void> {
    const { error } = await (supabase as any).rpc('mark_waitlist_converted', {
      p_waitlist_id: id,
    });
    if (error) throw error;
  },

  async getWaitlistCount(
    tenantId: string,
    serviceId: string,
    employeeId: string,
    date: string,
  ): Promise<number> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
    const { data, error } = await supabase.rpc('get_waitlist_count', {
      p_tenant_id: tenantId,
      p_service_id: serviceId,
      p_employee_id: employeeId,
      p_date: date,
    });
    if (error) {
      if (isNetworkLikeError(error)) return 0;
      throw error;
    }
    return (data as number) ?? 0;
  },

  async getWaitlistOfferByToken(token: string): Promise<WaitlistOfferSummary | null> {
    if (!token) return null;
    const { data, error } = await (supabase as any).rpc('get_waitlist_offer_by_token', {
      p_token: token,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return (row as WaitlistOfferSummary | undefined) ?? null;
  },

  async acceptWaitlistOffer(
    token: string,
    contact?: WaitlistOfferContact,
  ): Promise<{ booking_id: string | null; error: string | null }> {
    const { data, error } = await (supabase as any).rpc('accept_waitlist_offer', {
      p_token: token,
      p_customer_name: contact?.customer_name?.trim() || null,
      p_customer_phone: contact?.customer_phone?.trim() || null,
      p_customer_email: contact?.customer_email?.trim() || null,
    });
    if (error) throw new Error(error.message || 'No pudimos confirmar la reserva.');
    const result = Array.isArray(data) ? data[0] : data;
    return {
      booking_id: result?.booking_id ?? null,
      error: result?.error ?? null,
    };
  },

  async declineWaitlistOffer(token: string): Promise<{
    success: boolean;
    error: string | null;
    rotated: boolean;
    next_customer_name: string | null;
  }> {
    const { data, error } = await (supabase as any).rpc('decline_waitlist_offer', {
      p_token: token,
    });
    if (error) {
      return { success: false, error: error.message, rotated: false, next_customer_name: null };
    }
    const result = Array.isArray(data) ? data[0] : data;
    return {
      success: result?.success ?? false,
      error: result?.error ?? null,
      rotated: result?.rotated ?? false,
      next_customer_name: result?.next_customer_name ?? null,
    };
  },

  // --- No-show / hueco liberado ---

  async getNoShowOptions(bookingId: string): Promise<NoShowOptions> {
    const { data, error } = await (supabase as any).rpc('get_no_show_options', {
      p_booking_id: bookingId,
    });
    if (error) throw new Error(error.message || 'No pudimos consultar el turno.');
    const row = Array.isArray(data) ? data[0] : data;
    return row as NoShowOptions;
  },

  async resolveNoShow(bookingId: string, action: NoShowAction): Promise<NoShowResolution> {
    const { data, error } = await (supabase as any).rpc('resolve_no_show', {
      p_booking_id: bookingId,
      p_action: action,
    });
    if (error) throw new Error(error.message || 'No pudimos actualizar el turno.');
    const row = Array.isArray(data) ? data[0] : data;
    return row as NoShowResolution;
  },

  /**
   * Registra la demanda del turno para estadísticas (aunque no se haya
   * podido ofrecer a la cola). La RPC calcula cuántas personas esperaban.
   */
  async recordWaitlistSlotEvent(
    bookingId: string,
    action: WaitlistSlotEventAction,
    waitlistId?: string | null,
    reason?: string | null,
  ): Promise<string | null> {
    const { data, error } = await (supabase as any).rpc('record_waitlist_slot_event', {
      p_booking_id: bookingId,
      p_action: action,
      p_waitlist_id: waitlistId ?? null,
      p_reason: reason ?? null,
    });
    if (error) throw new Error(error.message || 'No pudimos registrar el evento de cola.');
    return (data as string | null) ?? null;
  },

  /** Caduca ofertas vencidas y rota/libera slots (no-op si el cron del servidor ya lo hizo). */
  async expireWaitlistOffers(): Promise<void> {
    const { error } = await (supabase as any).rpc('expire_waitlist_offers');
    if (error) throw error;
  },

  /** Ofrece el turno de una cita cancelada a la cola (primero o persona concreta). */
  async offerWaitlistSlot(
    bookingId: string,
    waitlistId?: string | null,
  ): Promise<WaitlistSlotOfferResult> {
    const { data, error } = await (supabase as any).rpc('offer_waitlist_slot', {
      p_booking_id: bookingId,
      p_waitlist_id: waitlistId ?? null,
    });
    if (error) throw new Error(error.message || 'No pudimos ofrecer el turno.');
    const row = Array.isArray(data) ? data[0] : data;
    return row as WaitlistSlotOfferResult;
  },

  async reopenBooking(bookingId: string): Promise<Booking> {
    const { data, error } = await (supabase as any).rpc('reopen_booking', {
      p_booking_id: bookingId,
    });
    if (error) throw new Error(error.message || 'No pudimos reabrir la cita.');
    return data as unknown as Booking;
  },

  async assignWaitlistToBooking(bookingId: string, waitlistId?: string): Promise<string> {
    const { data, error } = await (supabase as any).rpc('assign_waitlist_to_booking', {
      p_booking_id: bookingId,
      p_waitlist_id: waitlistId ?? null,
    });
    if (error) throw new Error(error.message || 'No pudimos asignar el turno.');
    return data as string;
  },

  async cancelWaitlistOffer(waitlistId: string): Promise<void> {
    const { error } = await (supabase as any).rpc('cancel_waitlist_offer', {
      p_waitlist_id: waitlistId,
    });
    if (error) throw new Error(error.message || 'No pudimos cancelar la oferta.');
  },

  // --- Recurring Bookings ---

  async getRecurringPatterns(tenantId: string): Promise<RecurringPattern[]> {
    const { data, error } = await supabase
      .from('recurring_booking_patterns')
      .select(
        '*, service:service_id(name, duration_minutes, color), employee:employee_id(first_name, last_name, color)',
      )
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as RecurringPattern[];
  },

  async createRecurringPattern(
    tenantId: string,
    dto: CreateRecurringDTO,
  ): Promise<RecurringPattern> {
    const { data, error } = await supabase
      .from('recurring_booking_patterns')
      .insert({
        tenant_id: tenantId,
        service_id: dto.service_id,
        employee_id: dto.employee_id,
        customer_name: dto.customer_name ?? null,
        customer_email: dto.customer_email ?? null,
        customer_phone: dto.customer_phone ?? null,
        frequency: dto.frequency,
        day_of_week: dto.day_of_week ?? null,
        day_of_month: dto.day_of_month ?? null,
        preferred_time: dto.preferred_time,
        start_date: dto.start_date,
        end_date: dto.end_date,
        total_occurrences: dto.total_occurrences ?? null,
        notes: dto.notes ?? null,
        status: 'active',
      })
      .select()
      .single();
    if (error) throw error;
    return data as RecurringPattern;
  },

  async generateRecurringInstances(patternId: string): Promise<number> {
    const { data, error } = await supabase.rpc('generate_recurring_instances', {
      p_pattern_id: patternId,
    });
    if (error) throw error;
    return (data as number) ?? 0;
  },

  async getRecurringInstances(patternId: string): Promise<RecurringInstance[]> {
    const { data, error } = await supabase
      .from('recurring_booking_instances')
      .select('*')
      .eq('pattern_id', patternId)
      .order('scheduled_date', { ascending: true });
    if (error) throw error;
    return (data ?? []) as RecurringInstance[];
  },

  async cancelRecurringPattern(patternId: string): Promise<void> {
    const { error } = await supabase
      .from('recurring_booking_patterns')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', patternId);
    if (error) throw error;
  },

  async skipRecurringInstance(instanceId: string): Promise<void> {
    const { error } = await supabase
      .from('recurring_booking_instances')
      .update({ status: 'skipped' })
      .eq('id', instanceId);
    if (error) throw error;
  },
};
