import { EntityData, Goal, GoalIndicator } from '../models';
import { daysBetween, isIsoDate } from './date';

/** Avance de un indicador, de 0 a 1. */
export function getIndicatorProgress({ current, target }: GoalIndicator): number {
  return Math.min(1, current / target);
}

/** Suma `delta` al avance. Un porcentaje no sale de 0 a 100 y ningún avance baja de cero. */
export function advanceIndicator(indicator: GoalIndicator, delta: number): GoalIndicator {
  const max = indicator.kind === 'percentage' ? 100 : Infinity;
  return { ...indicator, current: Math.min(max, Math.max(0, indicator.current + delta)) };
}

/** Promedio de los indicadores, para que ninguno compense a otro por exceso. */
export function getGoalProgress({ indicators }: Pick<Goal, 'indicators'>): number {
  const total = indicators.reduce((sum, indicator) => sum + getIndicatorProgress(indicator), 0);
  return total / indicators.length;
}

export function validateGoal(data: EntityData<Goal>): string | null {
  if (!data.name.trim()) {
    return 'Escribe un nombre.';
  }
  if (!isIsoDate(data.deadline)) {
    return 'Elige una fecha límite válida.';
  }
  if (data.indicators.length === 0) {
    return 'Agrega al menos un indicador.';
  }
  for (const { label, kind, current, target } of data.indicators) {
    if (!label.trim()) {
      return 'Ponle nombre a cada indicador.';
    }
    if (!Number.isSafeInteger(target) || target <= 0) {
      return `El objetivo de «${label.trim()}» debe ser mayor que cero.`;
    }
    if (!Number.isSafeInteger(current) || current < 0) {
      return `El avance de «${label.trim()}» no es válido.`;
    }
    if (kind === 'percentage' && (current > 100 || target > 100)) {
      return `«${label.trim()}» no puede superar el 100 %.`;
    }
  }
  return null;
}

/** Días que faltan; negativo si la fecha ya pasó. */
export function getDaysLeft(goal: Pick<Goal, 'deadline'>, today: string): number {
  return daysBetween(today, goal.deadline);
}
