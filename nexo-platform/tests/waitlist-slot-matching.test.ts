import { describe, expect, it } from 'vitest';
import type { Booking, WaitlistEntry } from '../src/modules/appointments/types/booking.types';
import {
  waitlistMatchesBookingSlot,
  waitlistMatchesBookingSlotAndOrigin,
} from '../src/modules/appointments/utils/waitlistSlotMatching';

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'booking-1',
    service_id: 'service-1',
    employee_id: 'employee-1',
    date: '2026-12-11',
    start_time: '10:00:00',
    end_time: '10:30:00',
    status: 'cancelled',
    ...overrides,
  } as Booking;
}

function waitlist(overrides: Partial<WaitlistEntry> = {}): WaitlistEntry {
  return {
    id: 'waitlist-1',
    service_id: 'service-1',
    employee_id: 'employee-1',
    preferred_date: '2026-12-11',
    preferred_times: ['10:00'],
    preferred_time_start: null,
    preferred_time_end: null,
    preference: 'exact',
    status: 'notified',
    ...overrides,
  } as WaitlistEntry;
}

describe('waitlistSlotMatching', () => {
  it('normaliza horas con segundos', () => {
    const entry = waitlist({ preferred_times: ['10:00:00'] });
    expect(waitlistMatchesBookingSlot(entry, booking())).toBe(true);

    const rangeEntry = waitlist({ preferred_times: [], preferred_time_start: '10:00:00' });
    expect(waitlistMatchesBookingSlot(rangeEntry, booking())).toBe(true);
  });

  it('asigna una oferta `notified` sólo a la reserva de origen', () => {
    const cancelled = booking({ id: 'cancelled-original', status: 'cancelled' });
    const actual = booking({ id: 'actual-slot-owner', status: 'pending_approval' });
    const entry = waitlist();

    expect(waitlistMatchesBookingSlotAndOrigin(entry, cancelled, cancelled.id)).toBe(true);
    expect(waitlistMatchesBookingSlotAndOrigin(entry, actual, cancelled.id)).toBe(false);
  });

  it('sin `blocked_slots.booking_id` conserva matching por horario como fallback', () => {
    const cancelled = booking({ id: 'cancelled-original', status: 'cancelled' });
    const actual = booking({ id: 'actual-slot-owner', status: 'pending_approval' });
    const entry = waitlist();

    expect(waitlistMatchesBookingSlotAndOrigin(entry, cancelled)).toBe(true);
    expect(waitlistMatchesBookingSlotAndOrigin(entry, actual)).toBe(true);
  });

  it('no restringe por reserva de origen a entradas `waiting`', () => {
    const actual = booking({ id: 'actual-slot-owner', status: 'pending_approval' });
    const entry = waitlist({ status: 'waiting' });

    expect(waitlistMatchesBookingSlotAndOrigin(entry, actual, 'cancelled-original')).toBe(true);
  });

  it('flexible sólo exige servicio + fecha + empleado', () => {
    const entry = waitlist({ preference: 'flexible', preferred_times: [], preferred_time_start: null });
    expect(waitlistMatchesBookingSlot(entry, booking({ start_time: '15:30:00' }))).toBe(true);
    expect(waitlistMatchesBookingSlot(entry, booking({ employee_id: 'other' }))).toBe(false);
  });
});
