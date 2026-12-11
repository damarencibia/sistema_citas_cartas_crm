import type { HolidayException, Schedule } from '../types/schedule.types';

/** Cierre si no hay horario definido para ese día. Conserva el valor histórico. */
export const CLOSURE_FALLBACK_MINUTES = 19 * 60;

export function timeToMinutes(value: string | null | undefined): number {
  const match = /^(\d{1,2}):(\d{2})/.exec((value ?? '').trim());
  if (!match) return 0;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return Math.max(0, Math.min(24 * 60, hours * 60 + minutes));
}

export function minutesToLabel(minutes: number): string {
  const safe = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  const hours = String(Math.floor(safe / 60)).padStart(2, '0');
  const mins = String(safe % 60).padStart(2, '0');
  return `${hours}:${mins}`;
}

export function localDateIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dayOfWeek(date: string): number {
  return new Date(`${date}T12:00:00`).getDay();
}

function holidayMatches(holiday: HolidayException, date: string, employeeId: string | null): boolean {
  if (holiday.date !== date) return false;
  return holiday.employee_id === null || holiday.employee_id === employeeId;
}

export interface ResolveClosureCutoffInput {
  date: string | null;
  employeeId: string | null;
  schedules: Schedule[];
  holidays?: HolidayException[];
  fallbackMinutes?: number;
}

/**
 * Hora desde la que puede cerrarse el día, derivada del horario real.
 *
 * - Varios turnos el mismo día: `max(end_time)`.
 * - Turnos propios del empleado; si no hay, horario `employee_id=NULL`.
 * - `holiday_exceptions` por fecha + empleado/global.
 * - `is_closed=true`: no hay jornada pendiente; cierre disponible (0).
 * - `is_closed=false` + `end_time`: override del fin de jornada.
 * - Sin horario ese día: `CLOSURE_FALLBACK_MINUTES` (19 h).
 */
export function resolveClosureCutoffMinutes(input: ResolveClosureCutoffInput): number {
  const fallback = input.fallbackMinutes ?? CLOSURE_FALLBACK_MINUTES;
  if (!input.date) return fallback;

  const employeeId = input.employeeId ?? null;
  const matchingHolidays = (input.holidays ?? []).filter((holiday) =>
    holidayMatches(holiday, input.date!, employeeId),
  );

  if (matchingHolidays.some((holiday) => holiday.is_closed)) return 0;

  const holidayEnd = matchingHolidays
    .filter((holiday) => !holiday.is_closed && holiday.end_time)
    .sort((a, b) => Number(Boolean(b.employee_id)) - Number(Boolean(a.employee_id)))[0];
  if (holidayEnd?.end_time) return timeToMinutes(holidayEnd.end_time);

  const schedules = input.schedules ?? [];
  const day = dayOfWeek(input.date);
  const active = schedules.filter((schedule) => schedule.is_active && schedule.day_of_week === day);
  const employeeRows = employeeId
    ? active.filter((schedule) => schedule.employee_id === employeeId)
    : [];
  const businessRows = active.filter((schedule) => schedule.employee_id === null);
  const rows = employeeRows.length ? employeeRows : businessRows;
  if (!rows.length) return fallback;

  return rows.reduce((latest, schedule) => Math.max(latest, timeToMinutes(schedule.end_time)), 0);
}
