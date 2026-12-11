import { describe, expect, it } from 'vitest';
import type { Booking } from '@/modules/appointments/types/booking.types';
import {
  canGoToNextPeriod,
  computeStats,
  formatPct,
  getPeriodInfo,
  percentDelta,
  toIsoDate,
} from '@/modules/appointments/utils/statistics';

function makeBooking(overrides: Partial<Booking>): Booking {
  return {
    id: overrides.id ?? 'b1',
    status: 'confirmed',
    date: '2026-12-07',
    start_time: '10:00',
    end_time: '10:30',
    service_id: 's1',
    employee_id: 'e1',
    customer_id: null,
    customer_name: null,
    customer_email: null,
    customer_phone: null,
    source: 'online',
    ...overrides,
    service: { name: 'Corte', duration_minutes: 30, color: '#fff', price: 1000, currency: 'CUP', ...overrides.service },
    employee: { first_name: 'Ana', last_name: 'López', color: '#111', ...overrides.employee },
  } as Booking;
}

describe('getPeriodInfo', () => {
  it('resuelve rangos diarios, semanales, mensuales y anuales', () => {
    // Viernes 11 diciembre 2026
    const anchor = new Date(2026, 11, 11, 9);

    const day = getPeriodInfo('day', anchor);
    expect(day.from).toBe('2026-12-11');
    expect(day.to).toBe('2026-12-11');
    expect(day.previous.from).toBe('2026-12-10');
    expect(day.previous.to).toBe('2026-12-10');

    const week = getPeriodInfo('week', anchor);
    expect(week.from).toBe('2026-12-07');
    expect(week.to).toBe('2026-12-13');
    expect(week.previous.from).toBe('2026-11-30');
    expect(week.previous.to).toBe('2026-12-06');

    const month = getPeriodInfo('month', anchor);
    expect(month.from).toBe('2026-12-01');
    expect(month.to).toBe('2026-12-31');
    expect(month.previous.from).toBe('2026-11-01');
    expect(month.previous.to).toBe('2026-11-30');

    const year = getPeriodInfo('year', anchor);
    expect(year.from).toBe('2026-01-01');
    expect(year.to).toBe('2026-12-31');
    expect(year.previous.from).toBe('2025-01-01');
    expect(year.previous.to).toBe('2025-12-31');
  });

  it('no permite navegar al futuro', () => {
    const anchor = new Date(2026, 11, 11, 9);
    expect(canGoToNextPeriod('day', anchor, anchor)).toBe(false);
    expect(canGoToNextPeriod('day', new Date(2026, 11, 10, 9), anchor)).toBe(true);
    expect(canGoToNextPeriod('year', anchor, anchor)).toBe(false);
  });
});

describe('computeStats', () => {
  const FROM = '2026-12-07';
  const TO = '2026-12-13';

  it('calcula KPIs, distribución, servicios y empleados', () => {
    const bookings: Booking[] = [
      makeBooking({
        id: 'a',
        status: 'completed',
        date: '2026-12-07',
        start_time: '10:00',
        service_id: 's1',
        employee_id: 'e1',
        customer_id: 'c1',
        source: 'online',
        service: { name: 'Corte', duration_minutes: 30, color: '#111', price: 5000, currency: 'CUP' },
      }),
      makeBooking({
        id: 'b',
        status: 'completed',
        date: '2026-12-12',
        start_time: '10:30',
        service_id: 's1',
        employee_id: 'e1',
        customer_id: 'c5',
        source: 'online',
        service: { name: 'Corte', duration_minutes: 30, color: '#111', price: 3000, currency: 'CUP' },
      }),
      makeBooking({
        id: 'c',
        status: 'no_show',
        date: '2026-12-09',
        start_time: '11:00',
        service_id: 's2',
        employee_id: 'e2',
        customer_id: 'c2',
        source: 'phone',
        service: { name: 'Color', duration_minutes: 60, color: '#222', price: 9999, currency: 'CUP' },
        employee: { first_name: 'Luis', last_name: 'Ruiz', color: '#333' },
      }),
      makeBooking({
        id: 'd',
        status: 'cancelled',
        date: '2026-12-11',
        start_time: '12:00',
        service_id: 's3',
        employee_id: 'e1',
        customer_id: 'c3',
        source: 'manual',
      }),
      makeBooking({
        id: 'e',
        status: 'confirmed',
        date: '2026-12-11',
        start_time: '12:30',
        service_id: 's1',
        employee_id: 'e1',
        customer_id: 'c4',
        source: 'walk_in',
      }),
    ];

    const stats = computeStats(bookings, 'week', FROM, TO);

    expect(stats.total).toBe(5);
    expect(stats.completed).toBe(2);
    expect(stats.noShow).toBe(1);
    expect(stats.cancelled).toBe(1);
    expect(stats.confirmed).toBe(1);
    expect(stats.pendingApproval).toBe(0);

    // Ingresos solo de completadas, por moneda
    expect(stats.revenueByCurrency.CUP).toBe(8000);
    expect(stats.averageTicketByCurrency.CUP).toBe(4000);

    expect(stats.attendanceRate).toBeCloseTo(2 / 3, 5);
    expect(stats.noShowRate).toBeCloseTo(1 / 3, 5);
    expect(stats.cancellationRate).toBeCloseTo(1 / 5, 5);

    expect(stats.uniqueCustomers).toBe(2); // dos clientes distintos atendidos
    expect(stats.series).toHaveLength(7);

    const monday = stats.series.find((b) => b.key === '2026-12-07');
    expect(monday?.completed).toBe(1);
    expect(monday?.total).toBe(1);

    const wednesday = stats.series.find((b) => b.key === '2026-12-09');
    expect(wednesday?.noShow).toBe(1);

    const friday = stats.series.find((b) => b.key === '2026-12-11');
    expect(friday?.cancelled).toBe(1);
    expect(friday?.confirmed).toBe(1);

    const hour10 = stats.peakHours.find((h) => h.key === '10');
    expect(hour10?.count).toBe(2); // 10:00 y 10:30 caen en la hora 10
    expect(stats.peakHour?.key).toBe('10');

    // Saturday = índice 5 (lunes=0)
    expect(stats.weekdays[5].count).toBe(1);

    const cancelledSvc = stats.topServices.find((s) => s.key === 's3');
    expect(cancelledSvc).toBeUndefined(); // canceladas no cuentan como demanda

    const s1 = stats.topServices.find((s) => s.key === 's1');
    expect(s1?.bookings).toBe(3); // 2 completadas + 1 confirmada (no canceladas)
    expect(s1?.completed).toBe(2);
    expect(s1?.revenueByCurrency.CUP).toBe(8000);

    const s2 = stats.topServices.find((s) => s.key === 's2');
    expect(s2?.noShow).toBe(1);
    expect(s2?.completed).toBe(0);

    const e1 = stats.employeeStats.find((e) => e.key === 'e1');
    expect(e1?.completed).toBe(2);
    // e1: a(completed)+b(completed)+d(cancelled)+e(confirmed); cancelada excluida
    expect(e1?.bookings).toBe(3);
    expect(e1?.revenueByCurrency.CUP).toBe(8000);

    const e2 = stats.employeeStats.find((e) => e.key === 'e2');
    expect(e2?.noShow).toBe(1);
    expect(e2?.attendanceRate).toBe(0);
  });

  it('soporta bucketing diario, mensual y anual', () => {
    const day = computeStats(
      [makeBooking({ status: 'completed', date: '2026-12-11', start_time: '09:15' })],
      'day',
      '2026-12-11',
      '2026-12-11',
    );
    expect(day.series).toHaveLength(24);
    expect(day.series[9].total).toBe(1);

    const month = computeStats(
      [makeBooking({ status: 'completed', date: '2026-12-11' })],
      'month',
      '2026-12-01',
      '2026-12-31',
    );
    expect(month.series).toHaveLength(31);
    expect(month.series.find((b) => b.key === '2026-12-11')?.total).toBe(1);

    const year = computeStats(
      [makeBooking({ status: 'completed', date: '2026-12-11' })],
      'year',
      '2026-01-01',
      '2026-12-31',
    );
    expect(year.series).toHaveLength(12);
    expect(year.series.find((b) => b.key === '2026-12')?.total).toBe(1);
  });

  it('maneja periodo vacío sin NaN', () => {
    const stats = computeStats([], 'month', FROM, TO);
    expect(stats.total).toBe(0);
    expect(stats.attendanceRate).toBeNull();
    expect(stats.noShowRate).toBeNull();
    expect(stats.cancellationRate).toBeNull();
    expect(stats.revenueByCurrency).toEqual({});
    expect(stats.topServices).toEqual([]);
    expect(stats.employeeStats).toEqual([]);
    expect(formatPct(stats.attendanceRate)).toBe('—');
  });
});

describe('helpers', () => {
  it('percentDelta', () => {
    expect(percentDelta(150, 100)).toBe(50);
    expect(percentDelta(50, 100)).toBe(-50);
    expect(percentDelta(0, 0)).toBe(0);
    expect(percentDelta(5, 0)).toBeNull();
    expect(percentDelta(0, 5)).toBe(-100);
  });

  it('toIsoDate usa fecha local', () => {
    expect(toIsoDate(new Date(2026, 11, 11, 23, 30))).toBe('2026-12-11');
  });
});
