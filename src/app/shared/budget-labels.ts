import { BudgetLevel, BudgetStatus, toPercent } from '../core/utils/budgets';
import { formatMoney } from '../core/utils/money';
import { CurrencyCode } from '../core/models';

const LEVEL_NOTES: Readonly<Record<Exclude<BudgetLevel, 'exceeded'>, string>> = {
  ok: '',
  notice: 'Modera el gasto',
  warning: 'Casi agotado',
};

/** Texto que acompaña a la barra, para que la alerta no dependa solo del color. */
export function describeBudget({ usage, level, remaining }: BudgetStatus, currency: CurrencyCode): string {
  const percent = `${toPercent(usage)} %`;
  if (level === 'exceeded') {
    return remaining < 0
      ? `${percent} · Superado por ${formatMoney(-remaining, currency)}`
      : `${percent} · Agotado`;
  }
  return LEVEL_NOTES[level] ? `${percent} · ${LEVEL_NOTES[level]}` : percent;
}
