import { supabase } from '@/shared/api/supabase.client';
import {
  cacheClosures,
  getCachedClosure,
  getCachedClosuresRange,
  markClosureReopenedLocally,
  upsertClosureCache,
} from '@/shared/offline/local-db';
import { enqueueAndCount, isNetworkLikeError } from '@/shared/offline/sync';
import type { DailyClosure, CloseDayDTO } from '../types/booking.types';

const isBrowserOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

export const dailyClosureRepository = {
  async getByEmployeeAndDate(employeeId: string, date: string): Promise<DailyClosure | null> {
    if (isBrowserOffline()) return getCachedClosure(employeeId, date);
    const { data, error } = await (supabase as any)
      .from('daily_closures')
      .select('*')
      .eq('employee_id', employeeId)
      .eq('date', date)
      .is('reopened_at', null)
      .maybeSingle();
    if (error) {
      if (isNetworkLikeError(error)) return getCachedClosure(employeeId, date);
      throw error;
    }
    if (data) void upsertClosureCache(data as DailyClosure);
    return (data as DailyClosure) ?? null;
  },

  /** Cierres vigentes (sin reopen) en un rango de fechas del empleado */
  async getByEmployeeAndRange(employeeId: string, startDate: string, endDate: string): Promise<DailyClosure[]> {
    if (isBrowserOffline()) return getCachedClosuresRange(employeeId, startDate, endDate);
    const { data, error } = await (supabase as any)
      .from('daily_closures')
      .select('*')
      .eq('employee_id', employeeId)
      .gte('date', startDate)
      .lte('date', endDate)
      .is('reopened_at', null);
    if (error) {
      if (isNetworkLikeError(error)) return getCachedClosuresRange(employeeId, startDate, endDate);
      throw error;
    }
    const rows = (data as DailyClosure[]) ?? [];
    void cacheClosures(rows);
    return rows;
  },

  async close(tenantId: string, dto: CloseDayDTO): Promise<DailyClosure> {
    const row = {
      tenant_id: tenantId,
      employee_id: dto.employee_id,
      date: dto.date,
      closed_by: dto.closed_by ?? null,
      total_bookings: dto.total_bookings,
      attended: dto.attended,
      no_shows: dto.no_shows,
      extras: dto.extras,
      total_attended: dto.total_attended,
      reopened_at: null,
    };
    const optimistic = {
      id: crypto.randomUUID(),
      ...row,
      closed_at: new Date().toISOString(),
    } as DailyClosure;

    if (isBrowserOffline()) {
      await enqueueAndCount('closure.close', { row });
      await upsertClosureCache(optimistic);
      return optimistic;
    }

    const { data, error } = await (supabase as any)
      .from('daily_closures')
      .upsert(row, { onConflict: 'tenant_id,employee_id,date' })
      .select('*')
      .single();
    if (error) {
      if (isNetworkLikeError(error)) {
        await enqueueAndCount('closure.close', { row });
        await upsertClosureCache(optimistic);
        return optimistic;
      }
      throw error;
    }
    void upsertClosureCache(data as DailyClosure);
    return data as DailyClosure;
  },

  async reopen(employeeId: string, date: string): Promise<void> {
    const reopenedAt = new Date().toISOString();
    if (isBrowserOffline()) {
      await enqueueAndCount('closure.reopen', { employeeId, date, reopenedAt });
      await markClosureReopenedLocally(employeeId, date);
      return;
    }
    const { error } = await (supabase as any)
      .from('daily_closures')
      .update({ reopened_at: reopenedAt })
      .eq('employee_id', employeeId)
      .eq('date', date)
      .is('reopened_at', null);
    if (error) {
      if (isNetworkLikeError(error)) {
        await enqueueAndCount('closure.reopen', { employeeId, date, reopenedAt });
        await markClosureReopenedLocally(employeeId, date);
        return;
      }
      throw error;
    }
    void markClosureReopenedLocally(employeeId, date);
  },
};
