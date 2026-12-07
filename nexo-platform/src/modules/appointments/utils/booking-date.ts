/** Utilidades de fecha/hora para el flujo público de reservas. */

export function toLocalIso(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

export function addDaysIso(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toLocalIso(date);
}

export function parseIso(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

export function dayOfMonth(iso: string): number {
  return parseIso(iso).getDate();
}

function capitalized(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatLongDate(iso: string): string {
  return capitalized(
    parseIso(iso).toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  );
}

export function formatWeekdayShort(iso: string): string {
  return parseIso(iso)
    .toLocaleDateString('es-ES', { weekday: 'short' })
    .replace('.', '');
}

export function formatMonthShort(iso: string): string {
  return parseIso(iso)
    .toLocaleDateString('es-ES', { month: 'short' })
    .replace('.', '');
}

export function formatTime(time: string | null | undefined): string {
  return (time ?? '').slice(0, 5);
}

export function formatMoney(centavos: number, currency = 'CUP'): string {
  return `$${(centavos / 100).toFixed(2)} ${currency}`;
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
