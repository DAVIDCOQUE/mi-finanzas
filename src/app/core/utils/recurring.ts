import { Account, CurrencyCode, RecurringExpense, Transaction } from '../models';
import { getMonthDay, toIsoDate } from './date';

/** `later`: su día ya había pasado al crearlo, así que ese mes no se reclama. */
export type RecurringState = 'paid' | 'overdue' | 'pending' | 'later';

export interface RecurringStatus {
  item: RecurringExpense;
  month: string;
  dueDate: string;
  state: RecurringState;
  payment: Transaction | null;
}

/** Total de los gastos fijos de un mes y lo que falta por pagar. Solo suma los de una moneda. */
export function getRecurringTotals(
  statuses: readonly RecurringStatus[],
  accounts: ReadonlyMap<string, Account>,
  currency: CurrencyCode,
): { all: number; unpaid: number } {
  const total = { all: 0, unpaid: 0 };
  for (const { item, state, payment } of statuses) {
    if (accounts.get(payment?.accountId ?? item.accountId)?.currency !== currency) {
      continue;
    }
    total.all += payment?.amount ?? item.amount;
    total.unpaid += state === 'overdue' || state === 'pending' ? item.amount : 0;
  }
  return total;
}

/** Pago registrado de un gasto fijo en un mes. */
export function findPayment(
  transactions: readonly Transaction[],
  recurringId: string,
  month: string,
): Transaction | null {
  return (
    transactions.find(
      (item) =>
        item.type === 'expense' && item.recurringId === recurringId && item.recurringMonth === month,
    ) ?? null
  );
}

/** Estado de los gastos fijos en un mes, por fecha de pago. Los desactivados solo salen si se pagaron. */
export function computeRecurring(
  items: readonly RecurringExpense[],
  transactions: readonly Transaction[],
  month: string,
  today: string,
): RecurringStatus[] {
  return items
    .map((item): RecurringStatus => {
      const payment = findPayment(transactions, item.id, month);
      const dueDate = getMonthDay(month, item.dueDay);
      const createdOn = toIsoDate(new Date(item.createdAt));
      const state = payment
        ? 'paid'
        : dueDate < createdOn
          ? 'later'
          : dueDate < today
            ? 'overdue'
            : 'pending';
      return { item, month, dueDate, state, payment };
    })
    .filter(({ item, state }) => item.isActive || state === 'paid')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.item.name.localeCompare(b.item.name, 'es'));
}
