import { describe, expect, it } from 'vitest';
import type { HolidayException, Schedule } from '@/modules/appointments/types/schedule.types';
import {
  CLOSURE_FALLBACK_MINUTES,
  minutesToLabel,
  resolveClosureCutoffMinutes,
  timeToMinutes,
} from '@/modules/appointments/utils/closureSchedule';

function schedule(day: number, endTime: string, employeeId: string | null = 'emp-1'): Schedule {
  return {
    id: `${employeeId ?? 'business'}-${day}-${endTime}`,
    tenant_id: 'tenant',
    employee_id: employeeId,
    day_of_week: day,
    start_time: '09:00',
    end_time: endTime,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  } as Schedule;
}

function holiday(overrides: Partial<HolidayException>): HolidayException {
  return {
    id: 'h1',
    tenant_id: 'tenant',
    employee_id: null,
    date: '2026-12-11',
    is_closed: false,
    start_time: null,
    end_time: null,
    reason: null,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

// 2026-12-11 is a Friday.
const FRIDAY = '2026-12-11';

describe('closureSchedule', () => {
  it('usa end_time 17:00 para horario Friday → cierre 17', () => {
    const cutoff = resolveClosureCutoffMinutes({
      date: FRIDAY,
      employeeId: 'emp-1',
      schedules: [schedule(5, '17:00')],
    });
    expect(cutoff).toBe(17 * 60);
    expect(minutesToLabel(cutoff)).toBe('17:00');
  });

  it('varios turnos el mismo día → max(end_time)', () => {
    const cutoff = resolveClosureCutoffMinutes({
      date: FRIDAY,
      employeeId: 'emp-1',
      schedules: [schedule(5, '13:00'), schedule(5, '17:00'), schedule(5, '15:00')],
    });
    expect(cutoff).toBe(17 * 60);
  });

  it('respeta minutos, no solo hora', () => {
    const cutoff = resolveClosureCutoffMinutes({
      date: FRIDAY,
      employeeId: 'emp-1',
      schedules: [schedule(5, '17:30')],
    });
    expect(cutoff).toBe(17 * 60 + 30);
    expect(minutesToLabel(cutoff)).toBe('17:30');
    expect(17 * 60 < cutoff).toBe(true);
  });

  it('ignora días no coincidentes y schedules inactivos', () => {
    const inactive = { ...schedule(5, '17:00'), is_active: false };
    expect(
      resolveClosureCutoffMinutes({
        date: FRIDAY,
        employeeId: 'emp-1',
        schedules: [schedule(4, '17:00'), inactive],
      }),
    ).toBe(CLOSURE_FALLBACK_MINUTES);
  });

  it('empleado propio prevalece; si no, employee_id NULL', () => {
    expect(
      resolveClosureCutoffMinutes({
        date: FRIDAY,
        employeeId: 'emp-1',
        schedules: [schedule(5, '19:00', null), schedule(5, '17:00', 'emp-1')],
      }),
    ).toBe(17 * 60);

    expect(
      resolveClosureCutoffMinutes({
        date: FRIDAY,
        employeeId: 'emp-1',
        schedules: [schedule(5, '18:00', null)],
      }),
    ).toBe(18 * 60);
  });

  it('holiday_exceptions is_closed=true → sin jornada, cierre disponible', () => {
    expect(
      resolveClosureCutoffMinutes({
        date: FRIDAY,
        employeeId: 'emp-1',
        schedules: [schedule(5, '17:00')],
        holidays: [holiday({ date: FRIDAY, is_closed: true })],
      }),
    ).toBe(0);
  });

  it('holiday_exceptions is_closed=false + end_time override', () => {
    expect(
      resolveClosureCutoffMinutes({
        date: FRIDAY,
        employeeId: 'emp-1',
        schedules: [schedule(5, '17:00')],
        holidays: [holiday({ date: FRIDAY, is_closed: false, end_time: '16:15' })],
      }),
    ).toBe(16 * 60 + 15);
  });

  it('sin horario ese día → fallback conservador, no hard-coded 19 final', () => {
    expect(
      resolveClosureCutoffMinutes({ date: FRIDAY, employeeId: 'emp-1', schedules: [] }),
    ).toBe(CLOSURE_FALLBACK_MINUTES);
  });

  it('timeToMinutes acepta Postgres HH:MM:SS', () => {
    expect(timeToMinutes('17:00:00')).toBe(1020);
    expect(timeToMinutes('17:30')).toBe(1050);
  });
});
