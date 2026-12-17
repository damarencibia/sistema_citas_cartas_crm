/**
 * Configuración central del modo offline (PWA).
 *
 * ÚNICA fuente de verdad del plazo máximo que un tenant puede trabajar sin
 * conexión. Nada de valores hardcodeados en stores, guards o vistas: todo
 * lee de acá.
 *
 * Resolución del plazo (de más a menos específico):
 * 1. `tenants.offline_max_hours` (por tenant, en BD; null = sin override).
 * 2. Env `VITE_OFFLINE_MAX_MS` (build-time, mismo valor para todos los tenants).
 * 3. Default: 24 horas.
 *
 * El temporizador se ancla a la ÚLTIMA sincronización exitosa
 * (`lastSyncAt` del snapshot de sesión): offlineExpiresAt = lastSyncAt +
 * plazo. Al expirar sin conexión, el guard bloquea el acceso hasta
 * reconectar (los datos locales y la cola de operaciones se conservan).
 */

/** Default: 24 horas sin conexión por tenant. */
export const OFFLINE_DEFAULT_MAX_MS = 24 * 60 * 60 * 1000;

/** Aviso previo: desde este tiempo restante el banner muestra la cuenta regresiva como urgente. */
export const OFFLINE_WARN_BEFORE_MS = 4 * 60 * 60 * 1000;

/** Parsea un valor crudo en milisegundos. Devuelve null si no es un número > 0 válido. */
export function parseMaxOfflineMs(raw: string | number | null | undefined): number | null {
  if (raw == null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

/**
 * Plazo máximo sin conexión aplicable.
 * Precedencia: horas por tenant (BD) > env VITE_OFFLINE_MAX_MS > default 24 h.
 */
export function resolveMaxOfflineMs(opts?: { tenantMaxHours?: number | null }): number {
  if (opts?.tenantMaxHours != null && Number.isFinite(opts.tenantMaxHours) && opts.tenantMaxHours > 0) {
    return Math.floor(opts.tenantMaxHours * 60 * 60 * 1000);
  }
  const fromEnv = parseMaxOfflineMs(import.meta.env.VITE_OFFLINE_MAX_MS as string | undefined);
  if (fromEnv) return fromEnv;
  return OFFLINE_DEFAULT_MAX_MS;
}

/** "3 h 20 min" / "18 min" / "vencido" — para el banner de estado offline. */
export function formatRemainingMs(ms: number): string {
  if (ms <= 0) return 'vencido';
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 60) return `${Math.max(1, totalMinutes)} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
}
