const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Fecha local `YYYY-MM-DD`. No usa `toISOString`, que cambiaría de día por la noche en Colombia. */
export function toIsoDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) {
    return false;
  }
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** Mes `YYYY-MM` de una fecha `YYYY-MM-DD`. */
export function toMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function addMonths(monthKey: string, count: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  return toMonthKey(toIsoDate(new Date(year, month - 1 + count, 1)));
}

export function addDays(isoDate: string, count: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return toIsoDate(new Date(year, month - 1, day + count));
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function toLocalDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Por ejemplo, «Enero de 2027». */
export function formatMonth(monthKey: string): string {
  const format = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' });
  return capitalize(format.format(toLocalDate(`${monthKey}-01`)));
}

/** «Hoy», «Ayer» o el día con su fecha. */
export function formatDay(isoDate: string, today: string): string {
  if (isoDate === today) {
    return 'Hoy';
  }
  if (isoDate === addDays(today, -1)) {
    return 'Ayer';
  }
  const format = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  return capitalize(format.format(toLocalDate(isoDate)));
}

/** Fecha del día indicado en un mes `YYYY-MM`. En meses cortos aplica el último día. */
export function getMonthDay(monthKey: string, day: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return toIsoDate(new Date(year, month - 1, Math.min(day, lastDay)));
}

/** Próxima fecha, hoy incluido, que cae en el día indicado. En meses cortos aplica el último día. */
export function nextMonthDay(day: number, today: string): string {
  const current = getMonthDay(toMonthKey(today), day);
  return current >= today ? current : getMonthDay(addMonths(toMonthKey(today), 1), day);
}

export function daysBetween(from: string, to: string): number {
  const toUtc = (isoDate: string) => {
    const [year, month, day] = isoDate.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  // En UTC todos los días duran lo mismo, también con cambio de hora.
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

/** Por ejemplo, «15 ene». */
export function formatShortDate(isoDate: string): string {
  const month = new Intl.DateTimeFormat('es-CO', { month: 'short' }).format(toLocalDate(isoDate));
  return `${Number(isoDate.slice(8))} ${month.replace('.', '')}`;
}

/** Por ejemplo, «Ene». */
export function formatMonthName(monthKey: string): string {
  return capitalize(formatShortDate(`${monthKey}-01`).split(' ')[1]);
}
