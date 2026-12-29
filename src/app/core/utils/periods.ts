import { addDays, addMonths, toMonthKey } from './date';

/** Rango de fechas locales `YYYY-MM-DD`, ambas incluidas. */
export interface DateRange {
  from: string;
  to: string;
}

export function getMonthRange(month: string): DateRange {
  return { from: `${month}-01`, to: addDays(`${addMonths(month, 1)}-01`, -1) };
}

/** Semana de lunes a domingo. */
export function getWeekRange(today: string): DateRange {
  const [year, month, day] = today.split('-').map(Number);
  const daysSinceMonday = (new Date(year, month - 1, day).getDay() + 6) % 7;
  const from = addDays(today, -daysSinceMonday);
  return { from, to: addDays(from, 6) };
}

/** Admite los extremos en cualquier orden. */
export function getCustomRange(first: string, second: string): DateRange {
  return first <= second ? { from: first, to: second } : { from: second, to: first };
}

/**
 * Tramo del mes anterior comparable con `month`. Si el mes está en curso, llega
 * hasta el mismo día, para no comparar unos días con un mes completo.
 */
export function getComparisonRange(month: string, today: string): DateRange {
  const previous = getMonthRange(addMonths(month, -1));
  if (toMonthKey(today) !== month || today === getMonthRange(month).to) {
    return previous;
  }
  const sameDay = `${previous.from.slice(0, 8)}${today.slice(8)}`;
  return { from: previous.from, to: sameDay < previous.to ? sameDay : previous.to };
}
