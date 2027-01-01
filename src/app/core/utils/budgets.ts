import { Account, Budget, Category, CurrencyCode, EntityData, Transaction } from '../models';
import { toMonthKey } from './date';
import { DEFAULT_GOAL_ICON, suggestGoalStyle } from './goal-style';

/** Tramos de alerta: 70 %, 90 % y 100 % del presupuesto. */
export type BudgetLevel = 'ok' | 'notice' | 'warning' | 'exceeded';

export interface BudgetStatus {
  budget: Budget;
  spent: number;
  /** Negativo si se superó el presupuesto. */
  remaining: number;
  /** 1 equivale al 100 %. */
  usage: number;
  level: BudgetLevel;
}

export function getBudgetLevel(usage: number): BudgetLevel {
  if (usage >= 1) {
    return 'exceeded';
  }
  if (usage >= 0.9) {
    return 'warning';
  }
  return usage >= 0.7 ? 'notice' : 'ok';
}

/** Categoría que se crea junto con un presupuesto que tiene nombre propio. */
export function buildBudgetCategory(name: string): EntityData<Category> {
  const style = suggestGoalStyle(name);
  const { icon, color } =
    style.icon === DEFAULT_GOAL_ICON ? { icon: 'bag-handle-outline', color: '#9a45f0' } : style;
  return { name: name.trim(), kind: 'expense', icon, color, isActive: true };
}

/** Hacia abajo, para no anunciar el 100 % antes de alcanzarlo. */
export function toPercent(usage: number): number {
  return Math.floor(usage * 100 + 1e-9);
}

/**
 * Ejecución de los presupuestos de un mes, del más al menos consumido.
 * Cuenta los gastos en la moneda principal, incluidas las compras con tarjeta.
 */
export function computeBudgets(
  budgets: readonly Budget[],
  accounts: readonly Account[],
  transactions: readonly Transaction[],
  month: string,
  currency: CurrencyCode,
): BudgetStatus[] {
  const accountIds = new Set(accounts.filter((a) => a.currency === currency).map((a) => a.id));
  const spentByCategory = new Map<string, number>();
  for (const transaction of transactions) {
    if (
      transaction.type === 'expense' &&
      toMonthKey(transaction.date) === month &&
      accountIds.has(transaction.accountId)
    ) {
      const spent = spentByCategory.get(transaction.categoryId) ?? 0;
      spentByCategory.set(transaction.categoryId, spent + transaction.amount);
    }
  }
  return budgets
    .filter((budget) => budget.month === month)
    .map((budget) => {
      const spent = spentByCategory.get(budget.categoryId) ?? 0;
      const usage = spent / budget.amount;
      return { budget, spent, remaining: budget.amount - spent, usage, level: getBudgetLevel(usage) };
    })
    .sort((a, b) => b.usage - a.usage);
}
