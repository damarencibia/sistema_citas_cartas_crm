import type { Booking, DailyExtra } from '../types/booking.types';
import type { ServiceCurrency } from '../types/service.types';
import type {
  ClosureSummary,
  CurrencyTotals,
  ServiceBreakdownRow,
} from '../components/closure/types';

export interface ClosureTotals extends ClosureSummary {
  revenueScheduledByCurrency: CurrencyTotals;
  revenueExtrasByCurrency: CurrencyTotals;
  totalRevenueByCurrency: CurrencyTotals;
  serviceBreakdown: ServiceBreakdownRow[];
}

function addToTotals(totals: CurrencyTotals, currency: ServiceCurrency, price: number) {
  totals[currency] = (totals[currency] ?? 0) + price;
}

/**
 * Totales económicos del cierre de un día (fuente única): los usan
 * tanto el diálogo de cierre como el panel lateral de la agenda.
 * `bookings` y `extras` deben venir ya filtrados por empleado y fecha.
 */
export function computeClosureTotals(bookings: Booking[], extras: DailyExtra[]): ClosureTotals {
  const total = bookings.length;
  const attended = bookings.filter((booking) => booking.status === 'completed').length;
  const noShows = bookings.filter((booking) => booking.status === 'no_show').length;

  const revenueScheduledByCurrency: CurrencyTotals = {};
  for (const booking of bookings) {
    if (booking.status !== 'completed' || !booking.service) continue;
    addToTotals(revenueScheduledByCurrency, booking.service.currency ?? 'CUP', booking.service.price ?? 0);
  }

  const revenueExtrasByCurrency: CurrencyTotals = {};
  for (const extra of extras) {
    if (!extra.service) continue;
    addToTotals(revenueExtrasByCurrency, extra.service.currency ?? 'CUP', extra.service.price ?? 0);
  }

  const totalRevenueByCurrency: CurrencyTotals = { ...revenueScheduledByCurrency };
  for (const [currency, cents] of Object.entries(revenueExtrasByCurrency)) {
    addToTotals(totalRevenueByCurrency, currency as ServiceCurrency, cents ?? 0);
  }

  const breakdownMap = new Map<string, ServiceBreakdownRow>();
  function addRow(name: string, price: number, currency: ServiceCurrency) {
    const key = `${name}::${currency}`;
    const row = breakdownMap.get(key) ?? { name, count: 0, unitPrice: price, amount: 0, currency };
    row.count += 1;
    row.amount += price;
    breakdownMap.set(key, row);
  }

  for (const booking of bookings) {
    if (booking.status !== 'completed') continue;
    addRow(
      booking.service?.name || 'Servicio',
      booking.service?.price ?? 0,
      booking.service?.currency ?? 'CUP',
    );
  }
  for (const extra of extras) {
    addRow(
      extra.service?.name || 'Extra',
      extra.service?.price ?? 0,
      extra.service?.currency ?? 'CUP',
    );
  }

  return {
    total,
    attended,
    noShows,
    pending: total - attended - noShows,
    extras: extras.length,
    totalAttended: attended + extras.length,
    revenueScheduledByCurrency,
    revenueExtrasByCurrency,
    totalRevenueByCurrency,
    serviceBreakdown: Array.from(breakdownMap.values()).sort((a, b) => b.amount - a.amount),
  };
}
