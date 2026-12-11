import type { Booking, BookingSource, BookingStatus } from '../types/booking.types';

export type StatsPeriod = 'day' | 'week' | 'month' | 'year';

export interface DateRange {
  from: string;
  to: string;
}

export interface PeriodInfo extends DateRange {
  period: StatsPeriod;
  label: string;
  previous: DateRange;
  previousLabel: string;
}

export type TrendSegmentKey = 'completed' | 'confirmed' | 'pending' | 'noShow' | 'cancelled';

export interface TrendBucket {
  key: string;
  label: string;
  fullLabel: string;
  completed: number;
  confirmed: number;
  pending: number;
  noShow: number;
  cancelled: number;
  total: number;
}

export interface CountBucket {
  key: string;
  label: string;
  fullLabel: string;
  count: number;
}

export interface RevenueByCurrency {
  [currency: string]: number | undefined;
}

export interface ServiceStat {
  key: string;
  name: string;
  color: string | null;
  bookings: number;
  completed: number;
  noShow: number;
  revenueByCurrency: RevenueByCurrency;
  revenueTotal: number;
}

export interface EmployeeStat {
  key: string;
  name: string;
  color: string | null;
  bookings: number;
  completed: number;
  noShow: number;
  revenueByCurrency: RevenueByCurrency;
  revenueTotal: number;
  attendanceRate: number | null;
}

export interface StatsAggregate {
  total: number;
  completed: number;
  noShow: number;
  cancelled: number;
  confirmed: number;
  pendingApproval: number;
  attendanceRate: number | null;
  noShowRate: number | null;
  cancellationRate: number | null;
  revenueByCurrency: RevenueByCurrency;
  averageTicketByCurrency: RevenueByCurrency;
  uniqueCustomers: number;
  series: TrendBucket[];
  peakHours: CountBucket[];
  peakHour: CountBucket | null;
  weekdays: CountBucket[];
  sources: CountBucket[];
  topServices: ServiceStat[];
  employeeStats: EmployeeStat[];
}

export const TREND_SEGMENTS: Array<{ key: TrendSegmentKey; label: string; color: string }> = [
  { key: 'completed', label: 'Completadas', color: 'success' },
  { key: 'confirmed', label: 'Confirmadas', color: 'primary' },
  { key: 'pending', label: 'Por aprobar', color: 'info' },
  { key: 'noShow', label: 'No asistieron', color: 'warning' },
  { key: 'cancelled', label: 'Canceladas', color: 'error' },
];

export const STATUS_SEGMENTS: Array<{
  key: TrendSegmentKey;
  label: string;
  color: string;
  pick: (a: StatsAggregate) => number;
}> = [
  { key: 'completed', label: 'Completadas', color: 'success', pick: (a) => a.completed },
  { key: 'confirmed', label: 'Confirmadas', color: 'primary', pick: (a) => a.confirmed },
  { key: 'pending', label: 'Por aprobar', color: 'info', pick: (a) => a.pendingApproval },
  { key: 'noShow', label: 'No asistieron', color: 'warning', pick: (a) => a.noShow },
  { key: 'cancelled', label: 'Canceladas', color: 'error', pick: (a) => a.cancelled },
];

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const WEEKDAY_FULL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTH_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const SOURCE_LABELS: Record<BookingSource, string> = {
  online: 'Online',
  manual: 'Manual',
  phone: 'Teléfono',
  walk_in: 'Sin cita',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

function startOfWeek(anchor: Date): Date {
  const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate(), 12);
  const weekday = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - weekday);
  return d;
}

function cloneMidDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}

function shiftAnchor(period: StatsPeriod, date: Date, direction: -1 | 1): Date {
  const d = cloneMidDay(date);
  switch (period) {
    case 'day':
      d.setDate(d.getDate() + direction);
      break;
    case 'week':
      d.setDate(d.getDate() + 7 * direction);
      break;
    case 'month':
      d.setDate(1);
      d.setMonth(d.getMonth() + direction);
      break;
    case 'year':
      d.setDate(1);
      d.setMonth(0);
      d.setFullYear(d.getFullYear() + direction);
      break;
  }
  return d;
}

function rangeForAnchor(period: StatsPeriod, anchor: Date): DateRange {
  const d = cloneMidDay(anchor);
  switch (period) {
    case 'day': {
      const iso = toIsoDate(d);
      return { from: iso, to: iso };
    }
    case 'week': {
      const from = startOfWeek(d);
      const to = new Date(from);
      to.setDate(from.getDate() + 6);
      return { from: toIsoDate(from), to: toIsoDate(to) };
    }
    case 'month': {
      const from = new Date(d.getFullYear(), d.getMonth(), 1, 12);
      const to = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12);
      return { from: toIsoDate(from), to: toIsoDate(to) };
    }
    case 'year': {
      const from = new Date(d.getFullYear(), 0, 1, 12);
      const to = new Date(d.getFullYear(), 11, 31, 12);
      return { from: toIsoDate(from), to: toIsoDate(to) };
    }
  }
}

function formatRangeLabel(period: StatsPeriod, range: DateRange): string {
  const from = parseIsoDate(range.from);
  const to = parseIsoDate(range.to);
  switch (period) {
    case 'day':
      return capitalize(
        from.toLocaleDateString('es-ES', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
      );
    case 'week': {
      const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
      if (sameMonth) {
        return `${from.getDate()} – ${to.getDate()} de ${MONTH_LONG[from.getMonth()]} de ${from.getFullYear()}`;
      }
      const fromMonth = MONTH_SHORT[from.getMonth()];
      const toMonth = MONTH_SHORT[to.getMonth()];
      return `${from.getDate()} ${fromMonth} – ${to.getDate()} ${toMonth} ${to.getFullYear()}`;
    }
    case 'month':
      return capitalize(`${MONTH_LONG[from.getMonth()]} de ${from.getFullYear()}`);
    case 'year':
      return `${from.getFullYear()}`;
  }
}

export function getPeriodInfo(period: StatsPeriod, anchor: Date): PeriodInfo {
  const range = rangeForAnchor(period, anchor);
  const previousAnchor = shiftAnchor(period, anchor, -1);
  const previous = rangeForAnchor(period, previousAnchor);
  return {
    period,
    ...range,
    label: formatRangeLabel(period, range),
    previous,
    previousLabel: formatRangeLabel(period, previous),
  };
}

export function shiftPeriodAnchor(period: StatsPeriod, anchor: Date, direction: -1 | 1): Date {
  return shiftAnchor(period, anchor, direction);
}

export function canGoToNextPeriod(period: StatsPeriod, anchor: Date, today = new Date()): boolean {
  const nextAnchor = shiftAnchor(period, anchor, 1);
  const nextRange = rangeForAnchor(period, nextAnchor);
  return nextRange.from <= toIsoDate(cloneMidDay(today));
}

function iterateDates(fromIso: string, toIso: string): Date[] {
  const days: Date[] = [];
  const current = parseIsoDate(fromIso);
  const end = parseIsoDate(toIso);
  while (current <= end) {
    days.push(cloneMidDay(current));
    current.setDate(current.getDate() + 1);
  }
  return days;
}

function buildTrendBuckets(period: StatsPeriod, from: string, to: string): TrendBucket[] {
  const empty = { completed: 0, confirmed: 0, pending: 0, noShow: 0, cancelled: 0, total: 0 };

  if (period === 'day') {
    return Array.from({ length: 24 }, (_, hour) => {
      const key = pad2(hour);
      return {
        ...empty,
        key,
        label: hour % 3 === 0 ? key : '',
        fullLabel: `${key}:00`,
      };
    });
  }

  if (period === 'year') {
    const year = parseIsoDate(from).getFullYear();
    return Array.from({ length: 12 }, (_, monthIndex) => {
      const key = `${year}-${pad2(monthIndex + 1)}`;
      return {
        ...empty,
        key,
        label: MONTH_SHORT[monthIndex],
        fullLabel: capitalize(`${MONTH_LONG[monthIndex]} de ${year}`),
      };
    });
  }

  return iterateDates(from, to).map((date) => {
    const iso = toIsoDate(date);
    const weekdayIndex = (date.getDay() + 6) % 7;
    if (period === 'week') {
      return {
        ...empty,
        key: iso,
        label: WEEKDAY_LABELS[weekdayIndex],
        fullLabel: `${WEEKDAY_FULL[weekdayIndex]} ${date.getDate()}`,
      };
    }
    return {
      ...empty,
      key: iso,
      label: String(date.getDate()),
      fullLabel: `${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`,
    };
  });
}

function bucketKeyForBooking(booking: Booking, period: StatsPeriod): string {
  if (period === 'day') {
    const hour = booking.start_time?.slice(0, 2) ?? '';
    return hour === '' ? '' : hour;
  }
  if (period === 'year') return (booking.date ?? '').slice(0, 7);
  return booking.date ?? '';
}

function customerKey(booking: Booking): string | null {
  if (booking.customer_id) return `id:${booking.customer_id}`;
  if (booking.customer_email) return `email:${booking.customer_email.trim().toLowerCase()}`;
  if (booking.customer_phone) {
    const digits = booking.customer_phone.replace(/\D/g, '');
    if (digits) return `phone:${digits}`;
  }
  if (booking.customer_name) return `name:${booking.customer_name.trim().toLowerCase()}`;
  return null;
}

function sourceLabel(source: BookingSource | null | undefined): string {
  if (!source) return 'Otros';
  return SOURCE_LABELS[source] ?? 'Otros';
}

function statusGroup(status: BookingStatus): TrendSegmentKey | null {
  switch (status) {
    case 'completed':
      return 'completed';
    case 'confirmed':
    case 'in_progress':
      return 'confirmed';
    case 'pending_approval':
      return 'pending';
    case 'no_show':
      return 'noShow';
    case 'cancelled':
      return 'cancelled';
    default:
      return null;
  }
}

function revenuePriceCents(booking: Booking): number {
  const price = booking.service?.price;
  return typeof price === 'number' && Number.isFinite(price) ? price : 0;
}

function revenueCurrency(booking: Booking): string {
  return booking.service?.currency ?? 'CUP';
}

function addRevenue(target: RevenueByCurrency, currency: string, amountCents: number): void {
  if (amountCents === 0) return;
  target[currency] = (target[currency] ?? 0) + amountCents;
}

export function percentDelta(current: number, previous: number): number | null {
  if (previous === 0) {
    if (current === 0) return 0;
    return null;
  }
  return Math.round(((current - previous) / previous) * 100);
}

export function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${Math.round(value * 100)}%`;
}

export function emptyStats(period: StatsPeriod, from: string, to: string): StatsAggregate {
  return {
    total: 0,
    completed: 0,
    noShow: 0,
    cancelled: 0,
    confirmed: 0,
    pendingApproval: 0,
    attendanceRate: null,
    noShowRate: null,
    cancellationRate: null,
    revenueByCurrency: {},
    averageTicketByCurrency: {},
    uniqueCustomers: 0,
    series: buildTrendBuckets(period, from, to),
    peakHours: buildPeakHourSeeds(),
    peakHour: null,
    weekdays: WEEKDAY_LABELS.map((label, index) => ({
      key: String(index),
      label,
      fullLabel: WEEKDAY_FULL[index],
      count: 0,
    })),
    sources: [],
    topServices: [],
    employeeStats: [],
  };
}

function buildPeakHourSeeds(): CountBucket[] {
  return Array.from({ length: 24 }, (_, hour) => {
    const key = pad2(hour);
    return {
      key,
      label: key,
      fullLabel: `${key}:00 – ${key}:59`,
      count: 0,
    };
  });
}

export function computeStats(
  bookings: Booking[],
  period: StatsPeriod,
  from: string,
  to: string,
): StatsAggregate {
  const series = buildTrendBuckets(period, from, to);
  const seriesByKey = new Map(series.map((bucket) => [bucket.key, bucket]));

  let total = 0;
  let completed = 0;
  let noShow = 0;
  let cancelled = 0;
  let confirmed = 0;
  let pendingApproval = 0;

  const revenueByCurrency: RevenueByCurrency = {};
  const completedByCurrency: Record<string, number> = {};
  const customers = new Set<string>();

  const peakHours = buildPeakHourSeeds();
  const weekdays: CountBucket[] = WEEKDAY_LABELS.map((label, index) => ({
    key: String(index),
    label,
    fullLabel: WEEKDAY_FULL[index],
    count: 0,
  }));
  const sourceCounts = new Map<string, number>();

  const services = new Map<string, ServiceStat>();
  const employees = new Map<string, EmployeeStat>();

  for (const booking of bookings) {
    if (!booking) continue;
    total += 1;

    const group = statusGroup(booking.status);
    const bucketKey = bucketKeyForBooking(booking, period);
    const bucket = seriesByKey.get(bucketKey);

    if (booking.status === 'completed') {
      completed += 1;
      const amount = revenuePriceCents(booking);
      const currency = revenueCurrency(booking);
      addRevenue(revenueByCurrency, currency, amount);
      completedByCurrency[currency] = (completedByCurrency[currency] ?? 0) + 1;
      const customer = customerKey(booking);
      if (customer) customers.add(customer);
    } else if (booking.status === 'no_show') {
      noShow += 1;
    } else if (booking.status === 'cancelled') {
      cancelled += 1;
    } else if (booking.status === 'pending_approval') {
      pendingApproval += 1;
    } else if (booking.status === 'confirmed' || booking.status === 'in_progress') {
      confirmed += 1;
    }

    if (bucket && group) {
      bucket[group] += 1;
      bucket.total += 1;
    }

    if (booking.status !== 'cancelled') {
      // Demanda: citas que realmente ocuparon un turno (incluye no_show, excluye canceladas).
      const hourRaw = booking.start_time?.slice(0, 2) ?? '';
      const hour = Number.parseInt(hourRaw, 10);
      if (Number.isFinite(hour) && hour >= 0 && hour < 24) {
        peakHours[hour].count += 1;
      }

      const dateParts = (booking.date ?? '').split('-').map(Number);
      if (dateParts.length === 3 && dateParts.every((n) => Number.isFinite(n))) {
        const d = new Date(dateParts[0], (dateParts[1] || 1) - 1, dateParts[2] || 1, 12);
        if (!Number.isNaN(d.getTime())) {
          const weekdayIndex = (d.getDay() + 6) % 7;
          weekdays[weekdayIndex].count += 1;
        }
      }

      const sourceKey = sourceLabel(booking.source);
      sourceCounts.set(sourceKey, (sourceCounts.get(sourceKey) ?? 0) + 1);

      const serviceKey = booking.service_id ?? `name:${booking.service?.name ?? 'desconocido'}`;
      const service =
        services.get(serviceKey) ??
        ({
          key: serviceKey,
          name: booking.service?.name ?? 'Servicio',
          color: booking.service?.color ?? null,
          bookings: 0,
          completed: 0,
          noShow: 0,
          revenueByCurrency: {},
          revenueTotal: 0,
        } satisfies ServiceStat);
      service.bookings += 1;
      if (booking.status === 'completed') {
        service.completed += 1;
        const amount = revenuePriceCents(booking);
        addRevenue(service.revenueByCurrency, revenueCurrency(booking), amount);
        service.revenueTotal += amount;
      } else if (booking.status === 'no_show') {
        service.noShow += 1;
      }
      services.set(serviceKey, service);

      const employeeKey = booking.employee_id ?? 'unassigned';
      const employeeName = booking.employee
        ? `${booking.employee.first_name ?? ''} ${booking.employee.last_name ?? ''}`.trim()
        : '';
      const employee =
        employees.get(employeeKey) ??
        ({
          key: employeeKey,
          name: employeeName || 'Sin asignar',
          color: booking.employee?.color ?? null,
          bookings: 0,
          completed: 0,
          noShow: 0,
          revenueByCurrency: {},
          revenueTotal: 0,
          attendanceRate: null,
        } satisfies EmployeeStat);
      employee.bookings += 1;
      if (booking.status === 'completed') {
        employee.completed += 1;
        const amount = revenuePriceCents(booking);
        addRevenue(employee.revenueByCurrency, revenueCurrency(booking), amount);
        employee.revenueTotal += amount;
      } else if (booking.status === 'no_show') {
        employee.noShow += 1;
      }
      employees.set(employeeKey, employee);
    }
  }

  const attended = completed + noShow;
  const averageTicketByCurrency: RevenueByCurrency = {};
  for (const [currency, amount] of Object.entries(revenueByCurrency)) {
    if (amount === undefined || amount === 0) continue;
    const completedForCurrency = completedByCurrency[currency] ?? 0;
    if (completedForCurrency === 0) continue;
    averageTicketByCurrency[currency] = Math.round(amount / completedForCurrency);
  }

  const topServices = Array.from(services.values()).sort((a, b) => {
    if (b.bookings !== a.bookings) return b.bookings - a.bookings;
    if (b.completed !== a.completed) return b.completed - a.completed;
    return b.revenueTotal - a.revenueTotal;
  });

  const employeeStats = Array.from(employees.values()).map((e) => ({
    ...e,
    attendanceRate: e.completed + e.noShow > 0 ? e.completed / (e.completed + e.noShow) : null,
  }));
  employeeStats.sort((a, b) => {
    if (b.completed !== a.completed) return b.completed - a.completed;
    if (b.bookings !== a.bookings) return b.bookings - a.bookings;
    return b.revenueTotal - a.revenueTotal;
  });

  const sources = Array.from(sourceCounts.entries())
    .map(([label, count]) => ({ key: label, label, fullLabel: label, count }))
    .sort((a, b) => b.count - a.count);

  let peakHour: CountBucket | null = null;
  for (const bucket of peakHours) {
    if (bucket.count > 0 && (!peakHour || bucket.count > peakHour.count)) peakHour = bucket;
  }

  return {
    total,
    completed,
    noShow,
    cancelled,
    confirmed,
    pendingApproval,
    attendanceRate: attended > 0 ? completed / attended : null,
    noShowRate: attended > 0 ? noShow / attended : null,
    cancellationRate: total > 0 ? cancelled / total : null,
    revenueByCurrency,
    averageTicketByCurrency,
    uniqueCustomers: customers.size,
    series,
    peakHours,
    peakHour,
    weekdays,
    sources,
    topServices,
    employeeStats,
  };
}
