import { localDb } from './local-db';
import { OFFLINE_WARN_BEFORE_MS, resolveMaxOfflineMs } from './config';
import type { Database } from '@/shared/types/supabase.gen';

/**
 * Snapshot de sesión offline por tenant.
 *
 * Al iniciar sesión CON conexión se guarda aquí lo necesario para reabrir la
 * PWA sin red: perfil, tenant y el temporizador de offline
 * (`expiresAt = lastSyncAt + maxOfflineMs`, ver config.ts). Nunca se guarda
 * la contraseña: la credencial sigue siendo la sesión que Supabase persiste
 * por su cuenta; esto solo permite rehidratar el estado de la app mientras
 * el plazo siga vigente.
 *
 * `lastSyncAt` se renueva en cada sincronización exitosa (sync.ts) y en los
 * bootstraps online; al expirar, el guard bloquea el acceso hasta reconectar
 * (los datos locales y la cola de operaciones no se tocan).
 */

export type OfflineProfile = Database['public']['Tables']['users']['Row'];

export interface OfflineSessionSnapshot {
  tenantId: string;
  userId: string;
  profile: OfflineProfile | null;
  maxOfflineMs: number;
  lastSyncAt: number;
  expiresAt: number;
}

export type OfflineSessionState = 'none' | 'valid' | 'expiring' | 'expired';

export interface OfflineStatus {
  state: OfflineSessionState;
  remainingMs: number;
  expiresAt: number | null;
  lastSyncAt: number | null;
}

export function computeExpiresAt(lastSyncAt: number, maxOfflineMs: number): number {
  return lastSyncAt + maxOfflineMs;
}

/** Estado del temporizador para un snapshot dado (lógica pura, testeable). */
export function evaluateOfflineStatus(
  snapshot: OfflineSessionSnapshot | null | undefined,
  now: number = Date.now(),
  warnBeforeMs: number = OFFLINE_WARN_BEFORE_MS,
): OfflineStatus {
  if (!snapshot) {
    return { state: 'none', remainingMs: 0, expiresAt: null, lastSyncAt: null };
  }
  const remainingMs = snapshot.expiresAt - now;
  if (remainingMs <= 0) {
    return { state: 'expired', remainingMs: 0, expiresAt: snapshot.expiresAt, lastSyncAt: snapshot.lastSyncAt };
  }
  return {
    state: remainingMs <= warnBeforeMs ? 'expiring' : 'valid',
    remainingMs,
    expiresAt: snapshot.expiresAt,
    lastSyncAt: snapshot.lastSyncAt,
  };
}

// ── Persistencia (IndexedDB meta, vía adaptador inyectable para tests) ───────

export interface OfflineMetaStore {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
}

const dexieMetaStore: OfflineMetaStore = {
  async get(key: string) {
    const row = await localDb.meta.get(key);
    return row?.value;
  },
  async put(key: string, value: unknown) {
    await localDb.meta.put({ key, value });
  },
};

const SNAPSHOTS_KEY = 'offlineSessions';
const LAST_TENANT_KEY = 'offlineSessions:lastTenantId';

type SnapshotsMap = Record<string, OfflineSessionSnapshot>;

async function readMap(store: OfflineMetaStore): Promise<SnapshotsMap> {
  const raw = await store.get(SNAPSHOTS_KEY);
  return raw && typeof raw === 'object' ? (raw as SnapshotsMap) : {};
}

/**
 * Guarda/actualiza el snapshot del tenant. Sin `lastSyncAt` explícito se
 * conserva el anterior si existe (el perfil puede refrescarse sin reiniciar
 * el temporizador); la renovación ocurre solo en touchOfflineSync().
 */
export async function saveOfflineSnapshot(
  input: {
    tenantId: string;
    userId: string;
    profile: OfflineProfile | null;
    maxOfflineMs?: number;
    lastSyncAt?: number;
  },
  store: OfflineMetaStore = dexieMetaStore,
  now: number = Date.now(),
): Promise<OfflineSessionSnapshot> {
  const map = await readMap(store);
  const prev = map[input.tenantId];
  const lastSyncAt = input.lastSyncAt ?? prev?.lastSyncAt ?? now;
  const maxOfflineMs = input.maxOfflineMs ?? prev?.maxOfflineMs ?? resolveMaxOfflineMs();
  const snapshot: OfflineSessionSnapshot = {
    tenantId: input.tenantId,
    userId: input.userId,
    profile: input.profile,
    maxOfflineMs,
    lastSyncAt,
    expiresAt: computeExpiresAt(lastSyncAt, maxOfflineMs),
  };
  map[input.tenantId] = snapshot;
  await store.put(SNAPSHOTS_KEY, map);
  await store.put(LAST_TENANT_KEY, input.tenantId);
  return snapshot;
}

/** Snapshot del tenant indicado, o el último usado si no se indica tenant. */
export async function loadOfflineSnapshot(
  tenantId?: string | null,
  store: OfflineMetaStore = dexieMetaStore,
): Promise<OfflineSessionSnapshot | null> {
  const map = await readMap(store);
  if (tenantId) return map[tenantId] ?? null;
  const lastTenantId = (await store.get(LAST_TENANT_KEY)) as string | undefined;
  if (lastTenantId && map[lastTenantId]) return map[lastTenantId];
  const all = Object.values(map);
  return all.length > 0 ? all[all.length - 1] : null;
}

/**
 * Renueva el temporizador: última sincronización = ahora.
 * Sin tenantId renueva el snapshot más reciente. Sin snapshot, no-op (hay
 * sesiones online previas a esta función: no se inventa un vencimiento).
 */
export async function touchOfflineSync(
  tenantId?: string | null,
  store: OfflineMetaStore = dexieMetaStore,
  now: number = Date.now(),
): Promise<OfflineSessionSnapshot | null> {
  const snapshot = await loadOfflineSnapshot(tenantId, store);
  if (!snapshot) return null;
  return saveOfflineSnapshot(
    {
      tenantId: snapshot.tenantId,
      userId: snapshot.userId,
      profile: snapshot.profile,
      maxOfflineMs: snapshot.maxOfflineMs,
      lastSyncAt: now,
    },
    store,
    now,
  );
}

/** Estado actual del temporizador (del tenant indicado o el último). */
export async function getOfflineStatus(
  tenantId?: string | null,
  store: OfflineMetaStore = dexieMetaStore,
  now: number = Date.now(),
): Promise<OfflineStatus> {
  const snapshot = await loadOfflineSnapshot(tenantId, store).catch(() => null);
  return evaluateOfflineStatus(snapshot, now);
}
