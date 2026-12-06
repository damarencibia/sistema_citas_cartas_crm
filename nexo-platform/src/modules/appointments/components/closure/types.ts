import type { ServiceCurrency } from '../../types/service.types';

export type ClosureStep = 'scheduled' | 'extras' | 'summary';

/** Totales en centavos agrupados por moneda; solo aparecen las monedas con movimientos. */
export type CurrencyTotals = Partial<Record<ServiceCurrency, number>>;

export type ClosureFilter = 'all' | 'pending' | 'attended' | 'no_show';

export interface ClosureSummary {
  total: number;
  attended: number;
  noShows: number;
  pending: number;
  extras: number;
  totalAttended: number;
}

export interface ServiceBreakdownRow {
  name: string;
  count: number;
  unitPrice: number;
  amount: number;
  currency: ServiceCurrency;
}
