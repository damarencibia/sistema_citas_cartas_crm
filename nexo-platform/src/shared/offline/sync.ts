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
  resetParkedOps,
  touchOp,
  type OutboxOp,
} from './local-db';
import { touchOfflineSync } from './offline-session';

/**
 * Motor de sincronización offline-first.
 *
 * - `isOffline` / `pendingOpsCount`: estado reactivo para banners de UI.
 * - `flushOutbox()`: intenta enviar las operaciones encoladas (en orden) a
 *   Supabase. Se dispara al recuperar conexión, al volver la app a primer
 *   plano, al iniciar y cada minuto. Un fallo de red detiene el envío (se
 *   reintenta en el próximo disparo); una operación con 5+ intentos se
 *   "estaciona" (queda en la cola visible, pero no bloquea al resto; el
 *   reintento manual la devuelve a la cola con `resetParked`).
 * - `flushProgress`: `{done, total}` del flush en curso, para el banner
 *   "Sincronizando… X de Y registros".
 * - Al completar una pasada que CONTACTÓ al servidor (sin corte por red) se
 *   renueva el temporizador offline del tenant (offline-session.ts) y se
 *   emite `nexo:offline-synced` para que las vistas refresquen datos que
 *   entraron por otros canales mientras estábamos offline (pull).
 *
 * La ejecución de cada operación usa llamadas directas a Supabase (sin pasar
 * por los repositorios) para no re-encolar en cascada.
 */

export const isOffline = ref(typeof navigator !== 'undefined' ? !navigator.onLine : false);
export const pendingOpsCount = ref(0);
export const isSyncing = ref(false);
/** Progreso del flush en curso: registros ya subidos sobre el total al iniciar. */
export const flushProgress = ref({ done: 0, total: 0 });
/** Operaciones estacionadas (>=5 intentos): visibles pero sin reintento automático. */
export const parkedOpsCount = ref(0);

export const OFFLINE_SYNCED_EVENT = 'nexo:offline-synced';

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
  const ops = await listOps();
  pendingOpsCount.value = ops.length;
  parkedOpsCount.value = ops.filter((op) => op.attempts >= 5).length;
}

async function executeOp(op: OutboxOp): Promise<void> {
  const p = op.payload as Record<string, any>;
  switch (op.op) {
    case 'booking.create': {
      // La fila trae UUID generado en el dispositivo: reintentar tras una
      // respuesta perdida choca contra la PK y lo tratamos como éxito
      // (upsert ignorando duplicados) en vez de estacionar para siempre.
      const { data, error } = await supabase
        .from('bookings')
        .upsert(p.row, { onConflict: 'id', ignoreDuplicates: true })
        .select()
        .single();
      if (error) throw error;
      if (data) await putBooking(data as any);
      break;
    }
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
      // Upsert por el id generado en el dispositivo: si el insert original
      // llegó pero la respuesta se perdió, el reintento no duplica el log.
      const { error } = await supabase
        .from('booking_status_log')
        .upsert(p.row, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      break;
    }
    case 'extra.create': {
      const { data, error } = await (supabase as any)
        .from('daily_extras')
        .upsert(p.row, { onConflict: 'id', ignoreDuplicates: true })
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

export function flushOutbox(opts?: { resetParked?: boolean }): Promise<void> {
  if (flushPromise) return flushPromise;
  flushPromise = (async () => {
    isSyncing.value = true;
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (opts?.resetParked) await resetParkedOps();
      const ops = await listOps();
      const eligible = ops.filter((op) => op.id != null && op.attempts < 5);
      flushProgress.value = { done: 0, total: eligible.length };
      // Contacto con el servidor probado: alguna op respondió (éxito o error
      // de datos) o la cola estaba vacía con conexión. Un corte por red a
      // mitad NO renueva el temporizador offline.
      let contactedServer = eligible.length === 0;
      let abortedByNetwork = false;
      let uploaded = 0;
      for (const op of eligible) {
        try {
          await executeOp(op);
          contactedServer = true;
          uploaded++;
          await deleteOp(op.id!);
          flushProgress.value = { done: uploaded, total: eligible.length };
          pendingOpsCount.value = Math.max(0, pendingOpsCount.value - 1);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          await touchOp(op.id!, message);
          await refreshPendingCount();
          if (isNetworkLikeError(error)) {
            abortedByNetwork = true;
            break; // sin red a mitad de camino: cortar y reintentar después
          }
          // Error de datos/servidor: el servidor respondió (contacto real),
          // pero se reintenta en el próximo disparo, no en bucle acá.
          contactedServer = true;
          break;
        }
      }
      await refreshPendingCount();
      if (contactedServer && !abortedByNetwork) {
        await touchOfflineSync();
        if (uploaded > 0 && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(OFFLINE_SYNCED_EVENT));
        }
      }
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
