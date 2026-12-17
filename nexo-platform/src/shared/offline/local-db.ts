import Dexie, { type Table } from 'dexie';
import type { Booking, DailyClosure, DailyExtra } from '@/modules/appointments/types/booking.types';
import type { Employee } from '@/modules/appointments/types/employee.types';
import type { Service } from '@/modules/appointments/types/service.types';

/**
 * Base local (IndexedDB) para trabajar sin conexión.
 *
 * Guarda un espejo de las reservas/extras/cierres ya cargados desde Supabase
 * y la cola de operaciones pendientes (outbox) que se sincronizan al volver
 * la conexión. La sesión/app-shell ya la cachea el Service Worker; esto cubre
 * los DATOS.
 *
 * Seguridad: al cerrar sesión se borra todo (ver auth.store.logout) y al
 * iniciar con otro usuario se limpia si el dueño guardado no coincide, para
 * no mezclar datos entre cuentas/tenants en el mismo dispositivo.
 */

export type OutboxOpKind =
  | 'booking.create'
  | 'booking.update'
  | 'booking.logStatus'
  | 'extra.create'
  | 'extra.delete'
  | 'closure.close'
  | 'closure.reopen';

export interface OutboxOp {
  id?: number;
  op: OutboxOpKind;
  payload: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  lastError: string | null;
}

interface MetaEntry {
  key: string;
  value: unknown;
}

class NexoOfflineDb extends Dexie {
  bookings!: Table<Booking, string>;
  dailyExtras!: Table<DailyExtra, string>;
  dailyClosures!: Table<DailyClosure, string>;
  employees!: Table<Employee, string>;
  employeeServices!: Table<{ employee_id: string; services: Service[] }, string>;
  outbox!: Table<OutboxOp, number>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super('nexo-offline-v1');
    this.version(1).stores({
      bookings: 'id, date, employee_id, status',
      dailyExtras: 'id, [employee_id+date], employee_id, date',
      dailyClosures: 'id, [employee_id+date], date',
      outbox: '++id, createdAt, op',
      meta: 'key',
    });
    this.version(2).stores({
      bookings: 'id, date, employee_id, status',
      dailyExtras: 'id, [employee_id+date], employee_id, date',
      dailyClosures: 'id, [employee_id+date], date',
      employees: 'id, tenant_id, is_active',
      outbox: '++id, createdAt, op',
      meta: 'key',
    });
    this.version(3).stores({
      employeeServices: 'employee_id',
    });
  }
}

export const localDb = new NexoOfflineDb();

const OWNER_KEY = 'ownerUserId';

export async function bindOfflineOwner(userId: string | null | undefined): Promise<void> {
  if (!userId) return;
  try {
    const current = await localDb.meta.get(OWNER_KEY);
    if (current && current.value !== userId) {
      await clearOfflineData();
    }
    await localDb.meta.put({ key: OWNER_KEY, value: userId });
  } catch {
    // IndexedDB no disponible (modo privado, etc.): la app sigue online-only.
  }
}

export async function clearOfflineData(): Promise<void> {
  try {
    await Promise.all([
      localDb.bookings.clear(),
      localDb.dailyExtras.clear(),
      localDb.dailyClosures.clear(),
      localDb.employees.clear(),
      localDb.employeeServices.clear(),
      localDb.outbox.clear(),
      localDb.meta.clear(),
    ]);
  } catch {
    // Sin almacenamiento local disponible no hay nada que limpiar.
  }
}

// ── Reservas (espejo) ────────────────────────────────────────────────────────

export async function cacheBookings(rows: Booking[]): Promise<void> {
  if (!rows.length) return;
  try {
    await localDb.bookings.bulkPut(rows);
  } catch (error) {
    // La caché es best-effort: nunca debe romper el flujo online.
    console.warn('[offline] cacheBookings falló', error);
  }
}

export async function putBooking(row: Booking): Promise<void> {
  try {
    await localDb.bookings.put(row);
  } catch {
    // best-effort
  }
}

export async function getCachedBooking(id: string): Promise<Booking | undefined> {
  try {
    return await localDb.bookings.get(id);
  } catch {
    return undefined;
  }
}

export interface CachedBookingsFilter {
  date?: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  employeeId?: string | null;
}

/** Mismo criterio que bookingRepository.getByFilters, sobre la copia local. */
export async function getCachedBookings(filters: CachedBookingsFilter): Promise<Booking[]> {
  try {
    let rows: Booking[];
    if (filters.date) {
      rows = await localDb.bookings.where('date').equals(filters.date).toArray();
    } else if (filters.dateFrom || filters.dateTo) {
      rows = await localDb.bookings
        .where('date')
        .between(filters.dateFrom ?? '0000-01-01', filters.dateTo ?? '9999-12-31', true, true)
        .toArray();
    } else {
      rows = await localDb.bookings.toArray();
    }
    return rows
      .filter((b) => !b.deleted_at && b.status !== 'cancelled')
      .filter((b) => !filters.employeeId || b.employee_id === filters.employeeId)
      .sort((a, b) => `${a.date}T${a.start_time}`.localeCompare(`${b.date}T${b.start_time}`));
  } catch {
    return [];
  }
}

// ── Extras de cierre ─────────────────────────────────────────────────────────

export async function cacheExtras(employeeId: string, date: string, rows: DailyExtra[]): Promise<void> {
  try {
    await localDb.transaction('rw', localDb.dailyExtras, async () => {
      await localDb.dailyExtras.where('[employee_id+date]').equals([employeeId, date]).delete();
      if (rows.length) await localDb.dailyExtras.bulkPut(rows);
    });
  } catch {
    // best-effort
  }
}

export async function getCachedExtras(employeeId: string, date: string): Promise<DailyExtra[]> {
  try {
    const rows = await localDb.dailyExtras
      .where('[employee_id+date]')
      .equals([employeeId, date])
      .toArray();
    return rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
  } catch {
    return [];
  }
}

export async function putExtra(row: DailyExtra): Promise<void> {
  try {
    await localDb.dailyExtras.put(row);
  } catch {
    // best-effort
  }
}

export async function deleteCachedExtra(id: string): Promise<void> {
  try {
    await localDb.dailyExtras.delete(id);
  } catch {
    // best-effort
  }
}

// ── Cierres diarios ──────────────────────────────────────────────────────────

export async function cacheClosures(rows: DailyClosure[]): Promise<void> {
  if (!rows.length) return;
  try {
    await localDb.dailyClosures.bulkPut(rows);
  } catch {
    // best-effort
  }
}

export async function upsertClosureCache(row: DailyClosure): Promise<void> {
  try {
    await localDb.dailyClosures.put(row);
  } catch {
    // best-effort
  }
}

export async function getCachedClosure(employeeId: string, date: string): Promise<DailyClosure | null> {
  try {
    const rows = await localDb.dailyClosures
      .where('[employee_id+date]')
      .equals([employeeId, date])
      .toArray();
    return rows.find((r) => !r.reopened_at) ?? null;
  } catch {
    return null;
  }
}

export async function getCachedClosuresRange(
  employeeId: string,
  startDate: string,
  endDate: string,
): Promise<DailyClosure[]> {
  try {
    const rows = await localDb.dailyClosures
      .where('date')
      .between(startDate, endDate, true, true)
      .toArray();
    return rows.filter((r) => r.employee_id === employeeId && !r.reopened_at);
  } catch {
    return [];
  }
}

/** Marca el cierre local como reabierto (optimista, sin conexión). */
export async function markClosureReopenedLocally(employeeId: string, date: string): Promise<void> {
  try {
    const rows = await localDb.dailyClosures
      .where('[employee_id+date]')
      .equals([employeeId, date])
      .toArray();
    const now = new Date().toISOString();
    await Promise.all(
      rows.filter((r) => !r.reopened_at).map((r) => localDb.dailyClosures.update(r.id, { reopened_at: now })),
    );
  } catch {
    // best-effort
  }
}

// ── Empleados (espejo para selects offline) ──────────────────────────────────

export async function cacheEmployees(rows: Employee[]): Promise<void> {
  if (!rows.length) return;
  try {
    await localDb.employees.bulkPut(rows);
  } catch {
    // best-effort
  }
}

export async function getCachedEmployees(tenantId?: string | null): Promise<Employee[]> {
  try {
    const rows = tenantId
      ? await localDb.employees.where('tenant_id').equals(tenantId).toArray()
      : await localDb.employees.toArray();
    return rows
      .filter((e) => !e.deleted_at)
      .sort((a, b) => a.first_name.localeCompare(b.first_name));
  } catch {
    return [];
  }
}

export async function cacheEmployeeServices(employeeId: string, services: Service[]): Promise<void> {
  try {
    await localDb.employeeServices.put({ employee_id: employeeId, services });
  } catch {
    // best-effort
  }
}

export async function getCachedEmployeeServices(employeeId: string): Promise<Service[]> {
  try {
    const entry = await localDb.employeeServices.get(employeeId);
    return entry?.services ?? [];
  } catch {
    return [];
  }
}

// ── Cola de operaciones (outbox) ─────────────────────────────────────────────
export async function enqueueOp(op: OutboxOpKind, payload: Record<string, unknown>): Promise<number> {
  const id = await localDb.outbox.add({
    op,
    payload,
    createdAt: Date.now(),
    attempts: 0,
    lastError: null,
  });
  return id;
}

export async function listOps(): Promise<OutboxOp[]> {
  try {
    return await localDb.outbox.orderBy('createdAt').toArray();
  } catch {
    return [];
  }
}

export async function deleteOp(id: number): Promise<void> {
  try {
    await localDb.outbox.delete(id);
  } catch {
    // best-effort
  }
}

export async function touchOp(id: number, errorMessage: string): Promise<void> {
  try {
    const op = await localDb.outbox.get(id);
    if (!op) return;
    await localDb.outbox.update(id, { attempts: op.attempts + 1, lastError: errorMessage });
  } catch {
    // best-effort
  }
}

/** Reintento manual: las ops estacionadas (>=5 intentos) vuelven a la cola. */
export async function resetParkedOps(): Promise<void> {
  try {
    await localDb.outbox.toCollection().modify((op) => {
      if (op.attempts >= 5) {
        op.attempts = 0;
        op.lastError = null;
      }
    });
  } catch {
    // best-effort
  }
}

export async function countOps(): Promise<number> {
  try {
    return await localDb.outbox.count();
  } catch {
    return 0;
  }
}
