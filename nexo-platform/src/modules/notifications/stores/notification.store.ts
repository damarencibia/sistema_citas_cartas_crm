import { defineStore } from 'pinia';
import { supabase } from '@/shared/api/supabase.client';
import { useUiStore } from '@/shared/stores/ui.store';
import { notificationRepository } from '../repositories/notification.repository';
import {
  NOTIFICATION_TYPE_LABELS,
  type AppNotification,
  type NotificationType,
} from '../types/notification.types';

type RealtimeChannel = ReturnType<typeof supabase.channel>;

const PAGE_SIZE = 20;

const REALTIME_TOAST_META: Record<
  NotificationType,
  { color: 'success' | 'error' | 'warning' | 'info'; icon: string }
> = {
  booking_created: { color: 'info', icon: 'mdi-calendar-plus' },
  booking_pending_approval: { color: 'warning', icon: 'mdi-calendar-clock' },
  waitlist_offer: { color: 'info', icon: 'mdi-clock-alert-outline' },
};

export const useNotificationStore = defineStore('notifications', {
  state: () => ({
    items: [] as AppNotification[],
    unreadCount: 0,
    loading: false,
    loadingMore: false,
    hasMore: false,
    channel: null as RealtimeChannel | null,
  }),

  getters: {
    hasUnread: (state) => state.unreadCount > 0,
  },

  actions: {
    async fetch() {
      this.loading = true;
      try {
        const [items, unread] = await Promise.all([
          notificationRepository.getMine(PAGE_SIZE + 1, 0),
          notificationRepository.getUnreadCount(),
        ]);
        if (items.length > PAGE_SIZE) {
          this.items = items.slice(0, PAGE_SIZE);
          this.hasMore = true;
        } else {
          this.items = items;
          this.hasMore = false;
        }
        this.unreadCount = unread;
      } finally {
        this.loading = false;
      }
    },

    async fetchMore() {
      if (this.loadingMore || !this.hasMore) return;
      this.loadingMore = true;
      try {
        const more = await notificationRepository.getMine(PAGE_SIZE + 1, this.items.length);
        const incoming = more.length > PAGE_SIZE ? more.slice(0, PAGE_SIZE) : more;
        this.items = this.items.concat(
          incoming.filter((n) => !this.items.some((existing) => existing.id === n.id)),
        );
        this.hasMore = more.length > PAGE_SIZE;
      } finally {
        this.loadingMore = false;
      }
    },

    async refreshUnread() {
      this.unreadCount = await notificationRepository.getUnreadCount();
    },

    async markAsRead(id: string) {
      await notificationRepository.markAsRead(id);
      const item = this.items.find((n) => n.id === id);
      if (item && !item.is_read) {
        item.is_read = true;
        item.read_at = new Date().toISOString();
        this.unreadCount = Math.max(0, this.unreadCount - 1);
      }
    },

    async markAllAsRead() {
      await notificationRepository.markAllAsRead();
      this.items.forEach((n) => {
        n.is_read = true;
        n.read_at = new Date().toISOString();
      });
      this.unreadCount = 0;
    },

    async remove(id: string) {
      const item = this.items.find((n) => n.id === id);
      this.items = this.items.filter((n) => n.id !== id);
      if (item && !item.is_read) {
        this.unreadCount = Math.max(0, this.unreadCount - 1);
      }
      try {
        await notificationRepository.remove(id);
      } catch {
        await this.fetch();
      }
    },

    async clearAll() {
      const previousItems = this.items;
      const previousUnread = this.unreadCount;
      this.items = [];
      this.unreadCount = 0;
      try {
        await notificationRepository.clearAll();
      } catch {
        this.items = previousItems;
        this.unreadCount = previousUnread;
      }
    },

    subscribe() {
      if (this.channel) return;
      const uiStore = useUiStore();
      this.channel = supabase
        .channel('notifications')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'notifications' },
          async (payload) => {
            const incoming = payload.new as AppNotification;
            const existing = this.items.find((n) => n.id === incoming.id);
            if (!existing) {
              this.items.unshift(incoming);
              this.items = this.items.slice(0, 50);
              this.unreadCount += 1;

              const meta = REALTIME_TOAST_META[incoming.type] ?? {
                color: 'info' as const,
                icon: 'mdi-bell-outline',
              };
              const title =
                incoming.title || NOTIFICATION_TYPE_LABELS[incoming.type] || 'Notificación';
              // Cards reservadas: solo eventos PWA (citas nuevas / lista de espera).
              uiStore.showEventNotification(incoming.type, {
                title,
                message: incoming.body || '',
                color: meta.color,
                icon: meta.icon,
              });
            }
          },
        )
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'notifications' },
          (payload) => {
            const id = (payload.old as AppNotification).id;
            const item = this.items.find((n) => n.id === id);
            if (!item) return;
            this.items = this.items.filter((n) => n.id !== id);
            if (!item.is_read) {
              this.unreadCount = Math.max(0, this.unreadCount - 1);
            }
          },
        )
        .subscribe();
    },

    unsubscribe() {
      if (this.channel) {
        supabase.removeChannel(
          this.channel as unknown as Parameters<typeof supabase.removeChannel>[0],
        );
        this.channel = null;
      }
    },
  },
});
