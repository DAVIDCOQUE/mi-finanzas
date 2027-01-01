import { Account, AccountType, CurrencyCode, Transaction } from '../models';
import { CardPayment } from './credit-cards';

const AVAILABLE_TYPES: readonly AccountType[] = ['bank', 'wallet', 'cash'];

/** Saldo actual de cada cuenta. En `credit`, un saldo negativo es deuda. */
export function computeBalances(
  accounts: readonly Account[],
  transactions: readonly Transaction[],
): Map<string, number> {
  const balances = new Map(accounts.map((account) => [account.id, account.initialBalance]));
  const add = (accountId: string, amount: number) =>
    balances.set(accountId, (balances.get(accountId) ?? 0) + amount);

  for (const transaction of transactions) {
    switch (transaction.type) {
      case 'income':
        add(transaction.accountId, transaction.amount);
        break;
      case 'expense':
        add(transaction.accountId, -transaction.amount);
        break;
      case 'transfer':
        add(transaction.accountId, -transaction.amount);
        add(transaction.toAccountId, transaction.toAmount);
        break;
    }
  }
  return balances;
}

export interface CurrencyTotals {
  currency: CurrencyCode;
  /** Bancos, billeteras y efectivo. */
  available: number;
  savings: number;
  investment: number;
  /** Deuda total de tarjetas, en positivo. Un saldo a favor no compensa la deuda de otra. */
  debt: number;
  /** Lo que falta para el próximo pago de las tarjetas. */
  cardPayments: number;
}

export function createTotals(currency: CurrencyCode): CurrencyTotals {
  return { currency, available: 0, savings: 0, investment: 0, debt: 0, cardPayments: 0 };
}

/** Totales de las cuentas activas por moneda. Nunca se suman monedas distintas. */
export function computeTotals(
  accounts: readonly Account[],
  balances: ReadonlyMap<string, number>,
  cardPayments: ReadonlyMap<string, CardPayment>,
): CurrencyTotals[] {
  const totals = new Map<CurrencyCode, CurrencyTotals>();
  for (const { id, type, currency, isActive } of accounts) {
    if (!isActive) {
      continue;
    }
    const total = totals.get(currency) ?? createTotals(currency);
    const balance = balances.get(id) ?? 0;
    if (type === 'credit') {
      total.debt += Math.max(0, -balance);
      total.cardPayments += cardPayments.get(id)?.pending ?? 0;
    } else if (AVAILABLE_TYPES.includes(type)) {
      total.available += balance;
    } else if (type === 'savings') {
      total.savings += balance;
    } else {
      total.investment += balance;
    }
    totals.set(currency, total);
  }
  return [...totals.values()];
}

export interface CurrencyFlow {
  currency: CurrencyCode;
  income: number;
  expense: number;
}

/** Ingresos y gastos por moneda. Las transferencias y los pagos de tarjeta no cuentan. */
export function computeFlow(
  accounts: readonly Account[],
  transactions: readonly Transaction[],
): CurrencyFlow[] {
  const currencies = new Map(accounts.map((account) => [account.id, account.currency]));
  const flows = new Map<CurrencyCode, CurrencyFlow>();
  for (const transaction of transactions) {
    const currency = currencies.get(transaction.accountId);
    if (transaction.type === 'transfer' || !currency) {
      continue;
    }
    const flow = flows.get(currency) ?? { currency, income: 0, expense: 0 };
    flow[transaction.type] += transaction.amount;
    flows.set(currency, flow);
  }
  return [...flows.values()];
}
