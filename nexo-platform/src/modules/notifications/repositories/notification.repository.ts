import { supabase } from '@/shared/api/supabase.client';
import { isNetworkLikeError } from '@/shared/offline/sync';
import type { AppNotification } from '../types/notification.types';

const NOTIFICATIONS_TTL_MS = 24 * 60 * 60 * 1000;

const isBrowserOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

function ttlCutoff(): string {
  return new Date(Date.now() - NOTIFICATIONS_TTL_MS).toISOString();
}

export const notificationRepository = {
  async getMine(limit = 50, offset = 0): Promise<AppNotification[]> {
    // Sondeo en segundo plano: sin red se degrada a vacío sin lanzar.
    if (isBrowserOffline()) return [];
    const { data, error } = await (supabase as any)
      .from('notifications')
      .select('*')
      .gte('created_at', ttlCutoff())
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) {
      if (isNetworkLikeError(error)) return [];
      throw error;
    }
    return (data ?? []) as AppNotification[];
  },

  async getUnreadCount(): Promise<number> {
    if (isBrowserOffline()) return 0;
    const { count, error } = await (supabase as any)
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false)
      .gte('created_at', ttlCutoff());
    if (error) {
      if (isNetworkLikeError(error)) return 0;
      throw error;
    }
    return count ?? 0;
  },

  async markAsRead(id: string): Promise<void> {
    const { error } = await (supabase as any)
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
  },

  async markAllAsRead(): Promise<void> {
    const { error } = await (supabase as any)
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('is_read', false);
    if (error) throw error;
  },

  async remove(id: string): Promise<void> {
    const { error } = await (supabase as any).from('notifications').delete().eq('id', id);
    if (error) throw error;
  },

  async clearAll(): Promise<void> {
    const { error } = await (supabase as any)
      .from('notifications')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) throw error;
  },
};
