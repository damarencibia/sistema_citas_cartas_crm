import { onBeforeUnmount, onMounted, watch } from 'vue';
import { supabase } from '@/shared/api/supabase.client';

type RealtimeChannel = ReturnType<typeof supabase.channel>;

/** Agrupa ráfagas de cambios en un solo refresco. */
const DEBOUNCE_MS = 600;
/** Respaldo por si el websocket se cae o el navegador lo suspende. */
const POLL_MS = 60_000;

/**
 * Refresco automático de la agenda por tenant.
 *
 * - Se suscribe a Supabase Realtime (`bookings` y `walkin_queue`) filtrando
 *   por `tenant_id`; cualquier alta/edición/cancelación dispara `onChange`.
 * - Añade un polling ligero y un refresco al recuperar la visibilidad de la
 *   pestaña como red de seguridad.
 *
 * `onChange` normalmente es `refreshAgenda()`. Las llamadas se serializan:
 * si llega un evento mientras se está refrescando, se encola una sola vez.
 */
export function useAgendaRealtime(
  getTenantId: () => string,
  onChange: () => void | Promise<void>,
): void {
  let channel: RealtimeChannel | null = null;
  let activeTenant = '';
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let running = false;
  let queued = false;

  function run(): void {
    if (running) {
      queued = true;
      return;
    }
    running = true;
    Promise.resolve(onChange()).finally(() => {
      running = false;
      if (queued) {
        queued = false;
        schedule();
      }
    });
  }

  function schedule(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      // No gastamos peticiones en segundo plano; se refresca al volver.
      return;
    }
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      run();
    }, DEBOUNCE_MS);
  }

  function onVisibilityChange(): void {
    if (document.visibilityState === 'visible') {
      schedule();
    }
  }

  function disconnect(): void {
    if (channel) {
      void supabase.removeChannel(channel);
      channel = null;
    }
    activeTenant = '';
  }

  function connect(tenantId: string): void {
    if (!tenantId) {
      disconnect();
      return;
    }
    if (tenantId === activeTenant) return;
    disconnect();
    activeTenant = tenantId;

    channel = supabase
      .channel(`agenda:${tenantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings',
          filter: `tenant_id=eq.${tenantId}`,
        },
        schedule,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'walkin_queue',
          filter: `tenant_id=eq.${tenantId}`,
        },
        schedule,
      )
      .subscribe();
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange);
    pollTimer = setInterval(schedule, POLL_MS);
    connect(getTenantId());
  });

  // Si el tenant se resuelve después del montaje, reconecta al aparecer.
  watch(getTenantId, (tenantId) => connect(tenantId));

  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (debounceTimer) clearTimeout(debounceTimer);
    if (pollTimer) clearInterval(pollTimer);
    debounceTimer = null;
    pollTimer = null;
    disconnect();
  });
}
