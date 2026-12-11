import type { Booking, WaitlistEntry } from '../types/booking.types';

function normalizeTime(value: string | null | undefined): string {
  return (value ?? '').slice(0, 5);
}

/** ¿La entrada de lista de espera corresponde a este horario real? */
export function waitlistMatchesBookingSlot(entry: WaitlistEntry, booking: Booking): boolean {
  if (entry.service_id !== booking.service_id) return false;
  if (entry.preferred_date !== booking.date) return false;
  if (entry.employee_id !== null && entry.employee_id !== booking.employee_id) return false;
  if (entry.preference === 'flexible') return true;

  const time = normalizeTime(booking.start_time);
  if (entry.preferred_times?.some((t) => normalizeTime(t) === time)) return true;
  return normalizeTime(entry.preferred_time_start) === time && !!time;
}

/**
 * Cuando `blocked_slots` identifica la reserva de origen, la oferta `notified`
 * sólo pertenece a esa reserva; no a todas las citas que comparten el horario.
 * Sin esa relación disponible se conserva el matching por horario como fallback.
 */
export function waitlistMatchesBookingSlotAndOrigin(
  entry: WaitlistEntry,
  booking: Booking,
  offerSourceBookingId?: string | null,
): boolean {
  if (!waitlistMatchesBookingSlot(entry, booking)) return false;
  if (entry.status !== 'notified') return true;
  if (!offerSourceBookingId) return true;
  return offerSourceBookingId === booking.id;
}
