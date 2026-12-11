import { createPinia, setActivePinia } from 'pinia';
import { useUiStore } from '../src/shared/stores/ui.store';
import type { AppNotification } from '../src/modules/notifications/types/notification.types';

const realtime = vi.hoisted(() => {
  let insertHandler: ((payload: { new: AppNotification }) => Promise<void>) | null = null;

  const channel = {
    on(
      type: string,
      filter: { event?: string },
      handler: (payload: { new: AppNotification }) => Promise<void>,
    ) {
      if (type === 'postgres_changes' && filter.event === 'INSERT') insertHandler = handler;
      return channel;
    },
    subscribe() {
      return channel;
    },
  };

  return {
    channel,
    supabase: {
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(),
    },
    emitInsert(payload: { new: AppNotification }) {
      if (!insertHandler) throw new Error('Realtime INSERT handler not registered');
      return insertHandler(payload);
    },
    reset() {
      insertHandler = null;
    },
  };
});

vi.mock('@/shared/api/supabase.client', () => ({ supabase: realtime.supabase }));

function incoming(id: string, type: AppNotification['type'] = 'booking_created'): AppNotification {
  return {
    id,
    tenant_id: 'tenant-1',
    recipient_user_id: 'user-1',
    type,
    title: `Título ${id}`,
    body: `Cuerpo ${id}`,
    data: null,
    is_read: false,
    read_at: null,
    created_at: new Date().toISOString(),
  };
}

describe('notifications realtime', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    realtime.reset();
    vi.clearAllMocks();
  });

  it('shows every realtime event immediately and stacks multiple notifications', async () => {
    const { useNotificationStore } =
      await import('../src/modules/notifications/stores/notification.store');
    const notificationStore = useNotificationStore();
    const uiStore = useUiStore();

    notificationStore.subscribe();

    await realtime.emitInsert({ new: incoming('1', 'booking_created') });
    await realtime.emitInsert({ new: incoming('2', 'booking_pending_approval') });
    await realtime.emitInsert({ new: incoming('3', 'waitlist_offer') });

    expect(uiStore.toasts).toHaveLength(3);
    expect(uiStore.toasts.map((toast) => toast.title)).toEqual([
      'Título 3',
      'Título 2',
      'Título 1',
    ]);
    expect(uiStore.toasts[0]).toMatchObject({
      message: 'Cuerpo 3',
      color: 'info',
      icon: 'mdi-clock-alert-outline',
    });
    expect(uiStore.toasts[1]?.color).toBe('warning');

    await realtime.emitInsert({ new: incoming('3', 'booking_created') });
    expect(uiStore.toasts).toHaveLength(3);
  });
});
