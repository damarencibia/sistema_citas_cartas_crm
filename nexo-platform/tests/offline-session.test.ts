import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OFFLINE_DEFAULT_MAX_MS,
  OFFLINE_WARN_BEFORE_MS,
  formatRemainingMs,
  parseMaxOfflineMs,
  resolveMaxOfflineMs,
} from '@/shared/offline/config';
import {
  computeExpiresAt,
  evaluateOfflineStatus,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
  touchOfflineSync,
  type OfflineMetaStore,
  type OfflineProfile,
  type OfflineSessionSnapshot,
} from '@/shared/offline/offline-session';

const HOUR = 60 * 60 * 1000;

function makeSnapshot(overrides: Partial<OfflineSessionSnapshot> = {}): OfflineSessionSnapshot {
  const lastSyncAt = 1_000_000_000_000;
  return {
    tenantId: 'tenant-1',
    userId: 'user-1',
    profile: null,
    maxOfflineMs: OFFLINE_DEFAULT_MAX_MS,
    lastSyncAt,
    expiresAt: computeExpiresAt(lastSyncAt, OFFLINE_DEFAULT_MAX_MS),
    ...overrides,
  };
}

class MemoryMetaStore implements OfflineMetaStore {
  data = new Map<string, unknown>();
  async get(key: string): Promise<unknown> {
    return this.data.get(key);
  }
  async put(key: string, value: unknown): Promise<void> {
    this.data.set(key, value);
  }
}

const PROFILE = { id: 'row-1', tenant_id: 'tenant-1' } as unknown as OfflineProfile;

describe('offline config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('default es 24 horas', () => {
    expect(OFFLINE_DEFAULT_MAX_MS).toBe(24 * HOUR);
    expect(resolveMaxOfflineMs()).toBe(24 * HOUR);
  });

  it('parsea env válidos e ignora inválidos', () => {
    expect(parseMaxOfflineMs('1000')).toBe(1000);
    expect(parseMaxOfflineMs(2500.9)).toBe(2500);
    expect(parseMaxOfflineMs('')).toBeNull();
    expect(parseMaxOfflineMs(undefined)).toBeNull();
    expect(parseMaxOfflineMs(null)).toBeNull();
    expect(parseMaxOfflineMs('abc')).toBeNull();
    expect(parseMaxOfflineMs(0)).toBeNull();
    expect(parseMaxOfflineMs(-5)).toBeNull();
  });

  it('env VITE_OFFLINE_MAX_MS tiene precedencia sobre el default', () => {
    vi.stubEnv('VITE_OFFLINE_MAX_MS', String(2 * HOUR));
    expect(resolveMaxOfflineMs()).toBe(2 * HOUR);
  });

  it('offline_max_hours por tenant tiene precedencia sobre env y default', () => {
    vi.stubEnv('VITE_OFFLINE_MAX_MS', String(2 * HOUR));
    expect(resolveMaxOfflineMs({ tenantMaxHours: 72 })).toBe(72 * HOUR);
    expect(resolveMaxOfflineMs({ tenantMaxHours: null })).toBe(2 * HOUR);
    expect(resolveMaxOfflineMs({ tenantMaxHours: 0 })).toBe(2 * HOUR);
  });

  it('formatea el tiempo restante', () => {
    expect(formatRemainingMs(0)).toBe('vencido');
    expect(formatRemainingMs(-1)).toBe('vencido');
    expect(formatRemainingMs(30 * 60_000)).toBe('30 min');
    expect(formatRemainingMs(90 * 60_000)).toBe('1 h 30 min');
    expect(formatRemainingMs(48 * HOUR)).toBe('48 h');
  });
});

describe('evaluateOfflineStatus', () => {
  it('sin snapshot: none', () => {
    expect(evaluateOfflineStatus(null).state).toBe('none');
    expect(evaluateOfflineStatus(undefined).state).toBe('none');
  });

  it('reciente: valid con el resto correcto', () => {
    const snap = makeSnapshot();
    const status = evaluateOfflineStatus(snap, snap.lastSyncAt + HOUR);
    expect(status.state).toBe('valid');
    expect(status.remainingMs).toBe(OFFLINE_DEFAULT_MAX_MS - HOUR);
    expect(status.expiresAt).toBe(snap.expiresAt);
  });

  it('dentro de la ventana de aviso: expiring', () => {
    const snap = makeSnapshot({ maxOfflineMs: 10 * HOUR });
    const snap2 = { ...snap, expiresAt: computeExpiresAt(snap.lastSyncAt, 10 * HOUR) };
    const atBoundary = snap2.lastSyncAt + 10 * HOUR - OFFLINE_WARN_BEFORE_MS;
    expect(evaluateOfflineStatus(snap2, atBoundary).state).toBe('expiring');
    expect(evaluateOfflineStatus(snap2, snap2.lastSyncAt).state).toBe('valid');
  });

  it('en y después del vencimiento: expired', () => {
    const snap = makeSnapshot();
    expect(evaluateOfflineStatus(snap, snap.expiresAt).state).toBe('expired');
    expect(evaluateOfflineStatus(snap, snap.expiresAt + 1).state).toBe('expired');
    expect(evaluateOfflineStatus(snap, snap.expiresAt - 1).remainingMs).toBe(1);
  });
});

describe('snapshot offline (store en memoria)', () => {
  it('guarda, carga por tenant y como último', async () => {
    const store = new MemoryMetaStore();
    const now = 5_000_000;
    await saveOfflineSnapshot(
      { tenantId: 't-a', userId: 'u-1', profile: PROFILE, maxOfflineMs: 24 * HOUR },
      store,
      now,
    );
    await saveOfflineSnapshot(
      { tenantId: 't-b', userId: 'u-2', profile: null, maxOfflineMs: 24 * HOUR },
      store,
      now + 1000,
    );

    expect((await loadOfflineSnapshot('t-a', store))?.profile?.id).toBe('row-1');
    expect((await loadOfflineSnapshot('t-b', store))?.userId).toBe('u-2');
    // Sin tenant: el último usado.
    expect((await loadOfflineSnapshot(null, store))?.tenantId).toBe('t-b');
    expect(await loadOfflineSnapshot('t-inexistente', store)).toBeNull();
  });

  it('refrescar perfil conserva lastSyncAt (no reinicia el temporizador)', async () => {
    const store = new MemoryMetaStore();
    const t0 = 5_000_000;
    const first = await saveOfflineSnapshot(
      { tenantId: 't-a', userId: 'u-1', profile: PROFILE },
      store,
      t0,
    );
    const refreshed = await saveOfflineSnapshot(
      { tenantId: 't-a', userId: 'u-1', profile: PROFILE },
      store,
      t0 + 10 * HOUR,
    );
    expect(refreshed.lastSyncAt).toBe(first.lastSyncAt);
    expect(refreshed.expiresAt).toBe(first.expiresAt);
  });

  it('touchOfflineSync renueva el vencimiento desde ahora', async () => {
    const store = new MemoryMetaStore();
    const t0 = 5_000_000;
    await saveOfflineSnapshot(
      { tenantId: 't-a', userId: 'u-1', profile: PROFILE, maxOfflineMs: 24 * HOUR },
      store,
      t0,
    );
    const touched = await touchOfflineSync('t-a', store, t0 + 23 * HOUR);
    expect(touched?.lastSyncAt).toBe(t0 + 23 * HOUR);
    expect(touched?.expiresAt).toBe(t0 + 23 * HOUR + 24 * HOUR);
    expect(evaluateOfflineStatus(touched, t0 + 24 * HOUR).state).toBe('valid');

    // Tenant sin snapshot: no-op, no inventa vencimiento.
    expect(await touchOfflineSync('t-inexistente', store, t0)).toBeNull();
  });

  it('un plazo distinto por tenant se respeta al renovar', async () => {
    const store = new MemoryMetaStore();
    await saveOfflineSnapshot(
      { tenantId: 't-corto', userId: 'u-1', profile: PROFILE, maxOfflineMs: 2 * HOUR },
      store,
      0,
    );
    const snap = await loadOfflineSnapshot('t-corto', store);
    expect(evaluateOfflineStatus(snap, 2 * HOUR).state).toBe('expired');
    const touched = await touchOfflineSync('t-corto', store, 2 * HOUR);
    expect(touched?.expiresAt).toBe(4 * HOUR);
  });
});
