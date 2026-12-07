import { bookingRepository } from '../repositories/booking.repository';
import type { Employee } from '../types/employee.types';
import type { Service } from '../types/service.types';
import type { AvailableSlot } from '../types/booking.types';

export type SlotKind = 'auto' | 'predefined' | 'window';

export interface BookableSlot {
  start_time: string;
  end_time: string;
  slot_type: SlotKind;
  /** Empleado que puede atender este hueco. */
  employee_id: string;
}

export interface OccupiedSlot {
  start_time: string;
  end_time: string;
  employee_id: string;
}

export interface DayAvailability {
  slots: BookableSlot[];
  loading: boolean;
  error: string | null;
}

const slotsCache = new Map<string, BookableSlot[]>();
const occupiedCache = new Map<string, OccupiedSlot[]>();
const slotsInflight = new Map<string, Promise<BookableSlot[]>>();
const occupiedInflight = new Map<string, Promise<OccupiedSlot[]>>();

interface EmployeeGrid {
  employee: Employee;
  rows: AvailableSlot[];
}

let generation = 0;

function cacheKey(serviceId: string, scope: string | null, date: string): string {
  return `${serviceId}|${scope ?? 'any'}|${date}`;
}

function activeEmployees(employees: Employee[], scope: string | null): Employee[] {
  return scope ? employees.filter((employee) => employee.id === scope) : employees;
}

async function fetchEmployeeSlots(
  tenantId: string,
  service: Service,
  employeeId: string,
  date: string,
): Promise<BookableSlot[]> {
  const rows = await bookingRepository.getAvailableSlots(
    tenantId,
    employeeId,
    date,
    service.duration_minutes,
    service.id,
  );
  return rows.map((row) => ({
    start_time: row.start_time,
    end_time: row.end_time,
    slot_type: row.slot_type,
    employee_id: employeeId,
  }));
}

function mergeSlots(lists: BookableSlot[][]): BookableSlot[] {
  const unique = new Map<string, BookableSlot>();
  for (const list of lists) {
    for (const slot of list) {
      const key = `${slot.start_time}|${slot.end_time}|${slot.slot_type}`;
      if (!unique.has(key)) unique.set(key, slot);
    }
  }
  return Array.from(unique.values()).sort((a, b) => a.start_time.localeCompare(b.start_time));
}

export function useBookingAvailability() {
  function getDay(
    tenantId: string,
    service: Service,
    employees: Employee[],
    scope: string | null,
    date: string,
  ): Promise<BookableSlot[]> {
    const key = cacheKey(service.id, scope, date);
    const cached = slotsCache.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = slotsInflight.get(key);
    if (inflight) return inflight;

    const targets = activeEmployees(employees, scope);
    if (!targets.length) return Promise.resolve([]);

    const currentGeneration = generation;
    const failures: Array<{ employeeId: string; error: unknown }> = [];
    const request = (async () => {
      const results = await Promise.all(
        targets.map(async (employee) => {
          try {
            return await fetchEmployeeSlots(tenantId, service, employee.id, date);
          } catch (error) {
            failures.push({ employeeId: employee.id, error });
            return null;
          }
        }),
      );
      const successful = results.filter((result): result is BookableSlot[] => result !== null);
      if (!successful.length) {
        throw new Error(
          `No se pudo cargar la disponibilidad. Fallos: ${failures
            .map((f) => `${f.employeeId} (${f.error instanceof Error ? f.error.message : 'error desconocido'})`)
            .join(', ')}`,
        );
      }
      const merged = mergeSlots(successful);
      if (currentGeneration === generation) slotsCache.set(key, merged);
      return merged;
    })().finally(() => {
      slotsInflight.delete(key);
    });

    slotsInflight.set(key, request);
    return request;
  }

  /**
   * Horarios ocupados del día, ya descontando los que otro especialista sí puede
   * cubrir (relevante en modo "cualquiera").
   */
  function getOccupied(
    tenantId: string,
    service: Service,
    employees: Employee[],
    scope: string | null,
    date: string,
  ): Promise<OccupiedSlot[]> {
    const key = cacheKey(service.id, scope, date);
    const cached = occupiedCache.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = occupiedInflight.get(key);
    if (inflight) return inflight;

    const targets = activeEmployees(employees, scope);
    if (!targets.length) return Promise.resolve([]);

    const currentGeneration = generation;
    const failures: Array<{ employeeId: string; error: unknown }> = [];
    const request = (async () => {
      const results = await Promise.all(
        targets.map(async (employee) => {
          try {
            const rows = await bookingRepository.getFullSlotGrid(
              tenantId,
              employee.id,
              date,
              service.duration_minutes,
              service.id,
            );
            return { employee, rows };
          } catch (error) {
            failures.push({ employeeId: employee.id, error });
            return null;
          }
        }),
      );
      const successful = results.filter(
        (result): result is EmployeeGrid => result !== null,
      );
      if (!successful.length) {
        throw new Error(
          `No se pudo cargar la disponibilidad. Fallos: ${failures
            .map((f) => `${f.employeeId} (${f.error instanceof Error ? f.error.message : 'error desconocido'})`)
            .join(', ')}`,
        );
      }

      const availableStarts = new Set<string>();
      const occupied = new Map<string, OccupiedSlot>();
      for (const { employee, rows } of successful) {
        for (const row of rows) {
          if (row.status === 'available') {
            availableStarts.add(row.start_time);
          } else if (row.status === 'occupied') {
            if (!occupied.has(row.start_time)) {
              occupied.set(row.start_time, {
                start_time: row.start_time,
                end_time: row.end_time,
                employee_id: employee.id,
              });
            }
          }
        }
      }

      const merged = Array.from(occupied.values())
        .filter((slot) => !availableStarts.has(slot.start_time))
        .sort((a, b) => a.start_time.localeCompare(b.start_time));
      if (currentGeneration === generation) occupiedCache.set(key, merged);
      return merged;
    })().finally(() => {
      occupiedInflight.delete(key);
    });

    occupiedInflight.set(key, request);
    return request;
  }

  /** Invalida la caché (por ejemplo, tras un conflicto de horario al confirmar). */
  function clear(): void {
    generation += 1;
    slotsCache.clear();
    occupiedCache.clear();
    slotsInflight.clear();
    occupiedInflight.clear();
  }

  return { getDay, getOccupied, clear };
}
