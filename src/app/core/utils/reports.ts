import { Account, CurrencyCode, Transaction } from '../models';
import { computeFlow } from './balances';
import { toMonthKey } from './date';
import { DateRange } from './periods';

export interface TransactionFilter {
  range: DateRange;
  categoryId?: string;
  /** Incluye las transferencias en las que la cuenta es el destino. */
  accountId?: string;
}

export function filterTransactions(
  transactions: readonly Transaction[],
  { range, categoryId, accountId }: TransactionFilter,
): Transaction[] {
  return transactions.filter(
    (t) =>
      t.date >= range.from &&
      t.date <= range.to &&
      (!categoryId || (t.type !== 'transfer' && t.categoryId === categoryId)) &&
      (!accountId || t.accountId === accountId || (t.type === 'transfer' && t.toAccountId === accountId)),
  );
}

export interface Flow {
  income: number;
  expense: number;
}

/** Ingresos y gastos en una sola moneda. */
export function getFlow(
  accounts: readonly Account[],
  transactions: readonly Transaction[],
  currency: CurrencyCode,
): Flow {
  const flow = computeFlow(accounts, transactions).find((item) => item.currency === currency);
  return { income: flow?.income ?? 0, expense: flow?.expense ?? 0 };
}

export interface MonthlyFlow extends Flow {
  month: string;
}

export function computeMonthlyFlows(
  accounts: readonly Account[],
  transactions: readonly Transaction[],
  months: readonly string[],
  currency: CurrencyCode,
): MonthlyFlow[] {
  const byMonth = new Map<string, Transaction[]>(months.map((month) => [month, []]));
  for (const transaction of transactions) {
    byMonth.get(toMonthKey(transaction.date))?.push(transaction);
  }
  return [...byMonth].map(([month, items]) => ({ month, ...getFlow(accounts, items, currency) }));
}

export interface CategorySpending {
  categoryId: string;
  amount: number;
  /** Parte del gasto total: 1 equivale al 100 %. */
  share: number;
}

/** Gasto por categoría en una moneda, de mayor a menor. */
export function computeCategorySpending(
  accounts: readonly Account[],
  transactions: readonly Transaction[],
  currency: CurrencyCode,
): CategorySpending[] {
  const accountIds = new Set(accounts.filter((a) => a.currency === currency).map((a) => a.id));
  const amounts = new Map<string, number>();
  let total = 0;
  for (const transaction of transactions) {
    if (transaction.type === 'expense' && accountIds.has(transaction.accountId)) {
      const { categoryId, amount } = transaction;
      amounts.set(categoryId, (amounts.get(categoryId) ?? 0) + amount);
      total += amount;
    }
  }
  return [...amounts]
    .map(([categoryId, amount]) => ({ categoryId, amount, share: amount / total }))
    .sort((a, b) => b.amount - a.amount);
}
