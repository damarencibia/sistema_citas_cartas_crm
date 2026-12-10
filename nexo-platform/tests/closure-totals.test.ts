import { describe, it, expect } from 'vitest';
import { computeClosureTotals } from '@/modules/appointments/utils/closureTotals';
import type { Booking, DailyExtra } from '@/modules/appointments/types/booking.types';

function booking(status: Booking['status'], price = 1000): Booking {
  return {
    status,
    service: { name: 'Corte', price, currency: 'CUP' },
  } as Booking;
}

function extra(price: number): DailyExtra {
  return {
    service: { name: 'Barba', price, currency: 'CUP' },
  } as DailyExtra;
}

describe('computeClosureTotals', () => {
  it('excluye las citas canceladas del total y de los pendientes', () => {
    const totals = computeClosureTotals(
      [booking('completed', 1500), booking('confirmed'), booking('cancelled')],
      [],
    );

    expect(totals.total).toBe(2);
    expect(totals.attended).toBe(1);
    expect(totals.pending).toBe(1);
    expect(totals.revenueScheduledByCurrency).toEqual({ CUP: 1500 });
  });

  it('no cuenta las pendientes de aprobación como pendientes de marcar', () => {
    const totals = computeClosureTotals(
      [booking('pending_approval'), booking('completed', 2000)],
      [],
    );

    expect(totals.total).toBe(2);
    expect(totals.attended).toBe(1);
    expect(totals.pending).toBe(0);
  });

  it('suma extras y los incluye en el desglose de servicios', () => {
    const totals = computeClosureTotals([booking('completed', 1500)], [extra(500)]);

    expect(totals.totalAttended).toBe(2);
    expect(totals.extras).toBe(1);
    expect(totals.totalRevenueByCurrency).toEqual({ CUP: 2000 });
    expect(totals.serviceBreakdown.map((row) => row.name)).toEqual(['Corte', 'Barba']);
  });
});
