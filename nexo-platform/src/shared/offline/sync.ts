import { ref } from 'vue';
import { supabase } from '@/shared/api/supabase.client';
import {
  countOps,
  deleteOp,
  enqueueOp,
  listOps,
  putBooking,
  putExtra,
  deleteCachedExtra,
  upsertClosureCache,
  markClosureReopenedLocally,
  touchOp,
  type OutboxOp,
} from './local-db';

/**
 * Motor de sincronización offline-first.
 *
 * - `isOffline` / `pendingOpsCount`: estado reactivo para banners de UI.
 * - `flushOutbox()`: intenta enviar las operaciones encoladas (en orden) a
 *   Supabase. Se dispara al recuperar conexión, al volver la app a primer
 *   plano, al iniciar y cada minuto. Un fallo de red detiene el envío (se
 *   reintenta en el próximo disparo); una operación con 5+ intentos se
 *   "estaciona" (queda en la cola visible, pero no bloquea al resto).
 *
 * La ejecución de cada operación usa llamadas directas a Supabase (sin pasar
 * por los repositorios) para no re-encolar en cascada.
 */

export const isOffline = ref(typeof navigator !== 'undefined' ? !navigator.onLine : false);
export const pendingOpsCount = ref(0);
export const isSyncing = ref(false);

let initialized = false;
let flushPromise: Promise<void> | null = null;

/** Error de APP supabase-js atribuible a red/timeout (no a datos inválidos). */
export function isNetworkLikeError(error: unknown): boolean {
  if (!error) return false;
  const message = (
    typeof error === 'object' && 'message' in error ? String((error as { message: unknown }).message) : String(error)
  ).toLowerCase();
  return /fetch|network|load failed|abort|timeout|timed out|superó|sin conexión|connection/.test(message);
}

export async function refreshPendingCount(): Promise<void> {
  pendingOpsCount.value = await countOps();
}

async function executeOp(op: OutboxOp): Promise<void> {
  const p = op.payload as Record<string, any>;
  switch (op.op) {
    case 'booking.update': {
      const { data, error } = await supabase
        .from('bookings')
        .update(p.update)
        .eq('id', p.id)
        .select()
        .single();
      if (error) throw error;
      if (data) await putBooking(data as any);
      break;
    }
    case 'booking.logStatus': {
      const { error } = await supabase.from('booking_status_log').insert(p.row);
      if (error) throw error;
      break;
    }
    case 'extra.create': {
      const { data, error } = await (supabase as any)
        .from('daily_extras')
        .insert(p.row)
        .select('*, service:services(name, duration_minutes, color, price, currency)')
        .single();
      if (error) throw error;
      if (data) await putExtra(data);
      break;
    }
    case 'extra.delete': {
      const { error } = await (supabase as any).from('daily_extras').delete().eq('id', p.id);
      if (error) throw error;
      await deleteCachedExtra(String(p.id));
      break;
    }
    case 'closure.close': {
      const { data, error } = await (supabase as any)
        .from('daily_closures')
        .upsert(p.row, { onConflict: 'tenant_id,employee_id,date' })
        .select('*')
        .single();
      if (error) throw error;
      if (data) await upsertClosureCache(data);
      break;
    }
    case 'closure.reopen': {
      const { error } = await (supabase as any)
        .from('daily_closures')
        .update({ reopened_at: p.reopenedAt })
        .eq('employee_id', p.employeeId)
        .eq('date', p.date)
        .is('reopened_at', null);
      if (error) throw error;
      await markClosureReopenedLocally(String(p.employeeId), String(p.date));
      break;
    }
  }
}

export function flushOutbox(): Promise<void> {
  if (flushPromise) return flushPromise;
  flushPromise = (async () => {
    isSyncing.value = true;
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const ops = await listOps();
      for (const op of ops) {
        if (op.id == null) continue;
        if (op.attempts >= 5) continue; // estacionada: no bloquea al resto
        try {
          await executeOp(op);
          await deleteOp(op.id);
          pendingOpsCount.value = Math.max(0, pendingOpsCount.value - 1);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          await touchOp(op.id, message);
          pendingOpsCount.value = await countOps();
          if (!isNetworkLikeError(error)) {
            // Error de datos/servidor: se reintenta en el próximo disparo,
            // no en un bucle dentro de este flush.
            break;
          }
          break; // sin red a mitad de camino: cortar y reintentar después
        }
      }
      await refreshPendingCount();
    } finally {
      isSyncing.value = false;
      flushPromise = null;
    }
  })();
  return flushPromise;
}

/** Encola una operación y actualiza el contador reactivo. */
export async function enqueueAndCount(
  op: OutboxOp['op'],
  payload: Record<string, unknown>,
): Promise<number> {
  const id = await enqueueOp(op, payload);
  pendingOpsCount.value = await countOps();
  return id;
}

export function initOfflineSync(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('online', () => {
    isOffline.value = false;
    void flushOutbox();
  });
  window.addEventListener('offline', () => {
    isOffline.value = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      void flushOutbox();
    }
  });
  window.setInterval(() => {
    if (navigator.onLine) void flushOutbox();
  }, 60_000);

  void refreshPendingCount();
  if (navigator.onLine) void flushOutbox();
}
