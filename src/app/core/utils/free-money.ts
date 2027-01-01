import { Account, CurrencyCode } from '../models';
import { BudgetStatus } from './budgets';
import { RecurringState, RecurringStatus } from './recurring';

export interface PlannedExpense {
  id: string;
  /** Vacío en los presupuestos, que toman el nombre de su categoría. */
  name: string;
  categoryId: string;
  amount: number;
}

export interface PlannedRecurring extends PlannedExpense {
  state: RecurringState;
}

export interface PlannedSpending {
  /** Todos los del mes, pagados o no, más los atrasados del anterior. */
  recurring: PlannedRecurring[];
  recurringTotal: number;
  /** Parte de `recurringTotal` que aún no se ha pagado, incluidos los que empiezan el próximo mes. */
  recurringUnpaid: number;
  budgets: PlannedExpense[];
  budgetsTotal: number;
}

/**
 * Lo que aún falta por gastar: gastos fijos sin pagar y lo que queda en los presupuestos.
 * Lo ya pagado se muestra, pero no se descuenta: ese dinero ya salió de la cuenta.
 * Un gasto fijo cuya categoría tiene presupuesto sale de él, así que se descuenta una sola vez.
 */
export function computePlannedSpending(
  recurringStatuses: readonly RecurringStatus[],
  budgetStatuses: readonly BudgetStatus[],
  accounts: readonly Account[],
  currency: CurrencyCode,
  currentMonth: string,
): PlannedSpending {
  const accountIds = new Set(accounts.filter((a) => a.currency === currency).map((a) => a.id));
  const recurring = recurringStatuses
    .filter(
      ({ item, month, state, payment }) =>
        accountIds.has(payment?.accountId ?? item.accountId) && (month === currentMonth || state === 'overdue'),
    )
    .map(({ item, month, state, payment }) => ({
      id: `${item.id} ${month}`,
      name: item.name,
      categoryId: item.categoryId,
      amount: payment?.amount ?? item.amount,
      state,
    }));
  // Los que empiezan el próximo mes también se pagarán con el dinero de hoy.
  const unpaid = recurring.filter(({ state }) => state !== 'paid');
  const budgets = budgetStatuses
    .map(({ budget, remaining }) => {
      const reserved = sum(unpaid.filter(({ categoryId }) => categoryId === budget.categoryId));
      return {
        id: budget.id, name: '', categoryId: budget.categoryId, amount: Math.max(0, remaining - reserved),
      };
    })
    .filter(({ amount }) => amount > 0);
  return {
    recurring,
    recurringTotal: sum(recurring),
    recurringUnpaid: sum(unpaid),
    budgets,
    budgetsTotal: sum(budgets),
  };
}

function sum(items: readonly PlannedExpense[]): number {
  return items.reduce((total, { amount }) => total + amount, 0);
}
