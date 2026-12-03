export type ClosureStep = 'scheduled' | 'extras' | 'summary';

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
}
