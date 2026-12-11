import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

export function formatDate(date: string | Date, fmt = 'dd/MM/yyyy'): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, fmt, { locale: es });
}

export function formatTime(date: string | Date, fmt = 'HH:mm'): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, fmt);
}

export function formatRelative(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return formatDistanceToNow(d, { addSuffix: true, locale: es });
}

export function formatCurrency(cents: number, currency = 'ARS'): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
  }).format(cents / 100);
}

/**
 * Formatea totales agrupados por moneda (montos en centavos) sin sumarlos
 * entre sí. Ej.: { CUP: 150000, USD: 2500 } → "$ 1.500,00 · US$ 25,00".
 * Si no hay monedas registradas, muestra cero en CUP.
 */
export function formatCurrencyTotals(totals: Partial<Record<string, number>>): string {
  const entries = Object.entries(totals);
  if (!entries.length) return formatCurrency(0, 'CUP');
  return entries.map(([currency, cents]) => formatCurrency(cents ?? 0, currency)).join(' · ');
}

/** Monto ya expresado en unidades (no centavos), p. ej. planes en USD. */
export function formatUsd(amount: number | string): string {
  const value = typeof amount === 'string' ? Number(amount) : amount;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  return phone;
}

export function formatFullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}
