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
 * Totales económicos del cierre de un día (fuente única del panel de agenda).
 * `bookings` y `extras` deben venir ya filtrados por empleado y fecha.
 *
 * Las reservas canceladas no forman parte de la jornada y no bloquean el
 * cierre. Las pendientes de aprobación tampoco bloquean: solo las citas
 * confirmadas o en curso cuentan como "por marcar".
 */
export function computeClosureTotals(bookings: Booking[], extras: DailyExtra[]): ClosureTotals {
  const activeBookings = bookings.filter((booking) => booking.status !== 'cancelled');
  const total = activeBookings.length;
  const attended = activeBookings.filter((booking) => booking.status === 'completed').length;
  const noShows = activeBookings.filter((booking) => booking.status === 'no_show').length;
  const pending = activeBookings.filter(
    (booking) => booking.status === 'confirmed' || booking.status === 'in_progress',
  ).length;

  const revenueScheduledByCurrency: CurrencyTotals = {};
  for (const booking of activeBookings) {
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

  for (const booking of activeBookings) {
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
    pending,
    extras: extras.length,
    totalAttended: attended + extras.length,
    revenueScheduledByCurrency,
    revenueExtrasByCurrency,
    totalRevenueByCurrency,
    serviceBreakdown: Array.from(breakdownMap.values()).sort((a, b) => b.amount - a.amount),
  };
}
