import { createPinia, setActivePinia } from 'pinia';
import {
  contrastRatio,
  DEFAULT_PLATFORM_COLORS,
  normalizeHexColor,
  PLATFORM_COLOR_PRESETS,
  resolvePlatformColors,
} from '../src/shared/utils/platformTheme';

const mocks = vi.hoisted(() => ({
  userRow: null as unknown,
  updateResult: { data: { id: 'user-1' }, error: null } as unknown,
  applyTenantTheme: vi.fn(),
}));

vi.mock('@/app/plugins/vuetify', () => ({
  applyTenantTheme: mocks.applyTenantTheme,
}));

vi.mock('@/shared/api/supabase.client', () => {
  function createChain(op: 'select' | 'update') {
    const chain: Record<string, unknown> = { __op: op };
    chain.select = vi.fn(() => chain);
    chain.eq = vi.fn(() => chain);
    chain.abortSignal = vi.fn(() => chain);
    chain.maybeSingle = vi.fn(async () =>
      op === 'update' ? mocks.updateResult : { data: mocks.userRow, error: null },
    );
    return chain;
  }

  return {
    supabase: {
      from: vi.fn(() => ({
        select: vi.fn(() => createChain('select')),
        update: vi.fn(() => createChain('update')),
      })),
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null } })),
        onAuthStateChange: vi.fn(),
      },
    },
  };
});

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    supabase_user_id: 'uid-1',
    email: 'god@nexo.test',
    first_name: 'Super',
    last_name: 'Admin',
    phone: null,
    avatar_url: null,
    role: 'super_admin',
    tenant_id: null,
    is_active: true,
    initial_password_pending: false,
    last_login_at: null,
    deleted_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ui_preferences: { primary: '#2563EB', secondary: '#64748B' },
    ...overrides,
  };
}

describe('platformTheme utils', () => {
  it('resolves valid colors and normalizes hex', () => {
    expect(resolvePlatformColors({ primary: '#2563eb', secondary: ' #64748b ' })).toEqual({
      primary: '#2563EB',
      secondary: '#64748B',
    });
    expect(normalizeHexColor(' #fc4c13 ')).toBe('#FC4C13');
  });

  it('rejects missing or invalid preferences', () => {
    expect(resolvePlatformColors(null)).toBeNull();
    expect(resolvePlatformColors('texto')).toBeNull();
    expect(resolvePlatformColors({})).toBeNull();
    expect(resolvePlatformColors({ primary: '#2563EB' })).toBeNull();
    expect(resolvePlatformColors({ primary: 'blue', secondary: '#64748B' })).toBeNull();
    expect(resolvePlatformColors({ primary: '#12345', secondary: '#64748B' })).toBeNull();
  });

  it('keeps the Nexo preset as the default colors', () => {
    expect(PLATFORM_COLOR_PRESETS[0]).toMatchObject(DEFAULT_PLATFORM_COLORS);
    expect(PLATFORM_COLOR_PRESETS.length).toBeGreaterThanOrEqual(5);
  });

  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FC4C13', '#FC4C13')).toBeCloseTo(1, 5);
    expect(contrastRatio('#2563EB', '#FFFFFF')).toBeGreaterThan(3);
  });
});

describe('auth store platform colors', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mocks.applyTenantTheme.mockClear();
    mocks.userRow = userRow();
    mocks.updateResult = { data: { id: 'user-1' }, error: null };
  });

  it('applies saved colors for super_admin on fetchProfile', async () => {
    const { useAuthStore } = await import('../src/shared/stores/auth.store');
    const authStore = useAuthStore();

    await authStore.fetchProfile('uid-1');

    expect(authStore.user?.role).toBe('super_admin');
    expect(mocks.applyTenantTheme).toHaveBeenCalledWith({
      primary: '#2563EB',
      secondary: '#64748B',
    });
    expect(authStore.initials).toBe('SA');
  });

  it('does not apply platform colors to tenant users', async () => {
    mocks.userRow = userRow({ role: 'owner', tenant_id: 'tenant-1' });
    const { useAuthStore } = await import('../src/shared/stores/auth.store');
    const authStore = useAuthStore();

    await authStore.fetchProfile('uid-1');

    expect(mocks.applyTenantTheme).not.toHaveBeenCalled();
  });

  it('does not apply colors when preferences are empty', async () => {
    mocks.userRow = userRow({ ui_preferences: {} });
    const { useAuthStore } = await import('../src/shared/stores/auth.store');
    const authStore = useAuthStore();

    await authStore.fetchProfile('uid-1');

    expect(mocks.applyTenantTheme).not.toHaveBeenCalled();
  });

  it('saves preferences and updates local profile on success', async () => {
    const { useAuthStore } = await import('../src/shared/stores/auth.store');
    const authStore = useAuthStore();
    await authStore.fetchProfile('uid-1');

    const ok = await authStore.saveUiPreferences({
      primary: '#7C3AED',
      secondary: '#7F7D8F',
    });

    expect(ok).toBe(true);
    expect(authStore.user?.ui_preferences).toEqual({
      primary: '#7C3AED',
      secondary: '#7F7D8F',
    });
  });

  it('returns false and keeps previous preferences when the update affects no row', async () => {
    const { useAuthStore } = await import('../src/shared/stores/auth.store');
    const authStore = useAuthStore();
    await authStore.fetchProfile('uid-1');
    mocks.updateResult = { data: null, error: null };

    const ok = await authStore.saveUiPreferences({
      primary: '#7C3AED',
      secondary: '#7F7D8F',
    });

    expect(ok).toBe(false);
    expect(authStore.user?.ui_preferences).toEqual({
      primary: '#2563EB',
      secondary: '#64748B',
    });
  });
});
