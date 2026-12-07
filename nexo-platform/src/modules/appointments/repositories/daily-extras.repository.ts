import { supabase } from '@/shared/api/supabase.client';
import {
  cacheExtras,
  deleteCachedExtra,
  getCachedExtras,
  putExtra,
} from '@/shared/offline/local-db';
import { enqueueAndCount, isNetworkLikeError } from '@/shared/offline/sync';
import type { DailyExtra, CreateDailyExtraDTO } from '../types/booking.types';

const SELECT = '*, service:services(name, duration_minutes, color, price, currency)';

export const dailyExtrasRepository = {
  async getByEmployeeAndDate(employeeId: string, date: string): Promise<DailyExtra[]> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return getCachedExtras(employeeId, date);
    }
    const { data, error } = await (supabase as any)
      .from('daily_extras')
      .select(SELECT)
      .eq('employee_id', employeeId)
      .eq('date', date)
      .order('created_at');
    if (error) {
      if (isNetworkLikeError(error)) return getCachedExtras(employeeId, date);
      throw error;
    }
    const rows = (data ?? []) as DailyExtra[];
    void cacheExtras(employeeId, date, rows);
    return rows;
  },

  async create(tenantId: string, dto: CreateDailyExtraDTO): Promise<DailyExtra> {
    const row = {
      id: crypto.randomUUID(),
      tenant_id: tenantId,
      employee_id: dto.employee_id,
      date: dto.date,
      customer_name: dto.customer_name,
      service_id: dto.service_id ?? null,
      notes: dto.notes ?? null,
    };
    const optimistic = {
      ...row,
      created_at: new Date().toISOString(),
    } as DailyExtra;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueAndCount('extra.create', { row });
      await putExtra(optimistic);
      return optimistic;
    }

    const { data, error } = await (supabase as any)
      .from('daily_extras')
      .insert(row)
      .select(SELECT)
      .single();
    if (error) {
      if (isNetworkLikeError(error)) {
        await enqueueAndCount('extra.create', { row });
        await putExtra(optimistic);
        return optimistic;
      }
      throw error;
    }
    void putExtra(data as DailyExtra);
    return data as DailyExtra;
  },

  async remove(id: string): Promise<void> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await enqueueAndCount('extra.delete', { id });
      await deleteCachedExtra(id);
      return;
    }
    const { error } = await (supabase as any).from('daily_extras').delete().eq('id', id);
    if (error) {
      if (isNetworkLikeError(error)) {
        await enqueueAndCount('extra.delete', { id });
        await deleteCachedExtra(id);
        return;
      }
      throw error;
    }
    void deleteCachedExtra(id);
  },
};
