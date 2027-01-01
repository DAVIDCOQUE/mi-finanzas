import { Account, CurrencyCode } from '../models';
import { BudgetStatus } from './budgets';
import { RecurringStatus } from './recurring';

export interface PlannedExpense {
  id: string;
  /** Vacío en los presupuestos, que toman el nombre de su categoría. */
  name: string;
  categoryId: string;
  amount: number;
}

export interface PlannedSpending {
  recurring: PlannedExpense[];
  recurringTotal: number;
  budgets: PlannedExpense[];
  budgetsTotal: number;
}

/**
 * Lo que aún falta por gastar: gastos fijos sin pagar y lo que queda en los presupuestos.
 * Un gasto fijo cuya categoría tiene presupuesto sale de él, así que se descuenta una sola vez.
 */
export function computePlannedSpending(
  recurringStatuses: readonly RecurringStatus[],
  budgetStatuses: readonly BudgetStatus[],
  accounts: readonly Account[],
  currency: CurrencyCode,
): PlannedSpending {
  const accountIds = new Set(accounts.filter((a) => a.currency === currency).map((a) => a.id));
  const recurring = recurringStatuses
    .filter(({ state, item }) => (state === 'overdue' || state === 'pending') && accountIds.has(item.accountId))
    .map(({ item, month }) => ({
      id: `${item.id} ${month}`, name: item.name, categoryId: item.categoryId, amount: item.amount,
    }));
  const budgets = budgetStatuses
    .map(({ budget, remaining }) => {
      const reserved = sum(recurring.filter(({ categoryId }) => categoryId === budget.categoryId));
      return {
        id: budget.id, name: '', categoryId: budget.categoryId, amount: Math.max(0, remaining - reserved),
      };
    })
    .filter(({ amount }) => amount > 0);
  return { recurring, recurringTotal: sum(recurring), budgets, budgetsTotal: sum(budgets) };
}

function sum(items: readonly PlannedExpense[]): number {
  return items.reduce((total, { amount }) => total + amount, 0);
}
