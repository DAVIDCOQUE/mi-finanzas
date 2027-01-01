import { Account, AccountType, CurrencyCode, EntityData, Transaction } from '../models';
import { computeBalances, computeFlow, computeTotals } from './balances';

const entity = { createdAt: '', updatedAt: '' };

function account(
  id: string,
  type: AccountType,
  initialBalance: number,
  currency: CurrencyCode = 'COP',
  isActive = true,
): Account {
  return { ...entity, id, name: id, type, currency, initialBalance, isActive };
}

let nextId = 0;
function movement(data: Partial<EntityData<Transaction>> & Pick<Transaction, 'type'>): Transaction {
  return {
    ...entity, id: String(nextId++), accountId: 'bank', categoryId: 'c', description: '',
    date: '2026-12-01', amount: 0, ...data,
  } as Transaction;
}
const income = (amount: number, accountId = 'bank') => movement({ type: 'income', amount, accountId });
const expense = (amount: number, accountId = 'bank') => movement({ type: 'expense', amount, accountId });
const transfer = (amount: number, accountId: string, toAccountId: string, toAmount = amount) =>
  movement({ type: 'transfer', amount, accountId, toAccountId, toAmount });

describe('reglas contables', () => {
  const accounts = [
    account('bank', 'bank', 1000),
    account('wallet', 'wallet', 0),
    account('savings', 'savings', 50),
    account('card', 'credit', -200),
  ];
  const run = (...transactions: Transaction[]) => {
    const balances = computeBalances(accounts, transactions);
    return { balances, totals: computeTotals(accounts, balances, new Map())[0], flow: computeFlow(accounts, transactions) };
  };

  it('sin movimientos, el saldo es el inicial', () => {
    const { totals, flow } = run();
    expect(totals).toEqual({ currency: 'COP', available: 1000, savings: 50, investment: 0, debt: 200, cardPayments: 0 });
    expect(flow).toEqual([]);
  });

  it('los ingresos aumentan el saldo y los gastos lo disminuyen', () => {
    const { balances, flow } = run(income(500), expense(300));
    expect(balances.get('bank')).toBe(1200);
    expect(flow).toEqual([{ currency: 'COP', income: 500, expense: 300 }]);
  });

  it('una transferencia mueve dinero sin ser ingreso ni gasto', () => {
    const { balances, totals, flow } = run(transfer(400, 'bank', 'wallet'));
    expect(balances.get('bank')).toBe(600);
    expect(balances.get('wallet')).toBe(400);
    expect(totals.available).toBe(1000);
    expect(flow).toEqual([]);
  });

  it('una compra con tarjeta aumenta la deuda y no toca el dinero disponible', () => {
    const { totals, flow } = run(expense(100, 'card'));
    expect(totals).toMatchObject({ available: 1000, debt: 300 });
    expect(flow[0].expense).toBe(100);
  });

  it('pagar la tarjeta reduce deuda y saldo sin contar la compra dos veces', () => {
    const { totals, flow } = run(expense(100, 'card'), transfer(120, 'bank', 'card'));
    expect(totals).toMatchObject({ available: 880, debt: 180 });
    expect(flow).toEqual([{ currency: 'COP', income: 0, expense: 100 }]);
  });

  it('un pago total deja la deuda en cero y uno mayor deja saldo a favor', () => {
    expect(run(transfer(200, 'bank', 'card')).totals.debt).toBe(0);
    const { balances, totals } = run(transfer(250, 'bank', 'card'));
    expect(balances.get('card')).toBe(50);
    expect(totals.debt).toBe(0);
  });

  it('el saldo a favor de una tarjeta no oculta la deuda de otra', () => {
    const cards = [account('a', 'credit', 100), account('b', 'credit', -300)];
    expect(computeTotals(cards, computeBalances(cards, []), new Map())[0].debt).toBe(300);
  });

  it('no mezcla monedas y usa el importe recibido en destino', () => {
    const mixed = [account('bank', 'bank', 1000), account('okx', 'investment', 0, 'USDT')];
    const balances = computeBalances(mixed, [transfer(400, 'bank', 'okx', 7)]);
    expect(computeTotals(mixed, balances, new Map())).toEqual([
      { currency: 'COP', available: 600, savings: 0, investment: 0, debt: 0, cardPayments: 0 },
      { currency: 'USDT', available: 0, savings: 0, investment: 7, debt: 0, cardPayments: 0 },
    ]);
  });

  it('excluye de los totales las cuentas inactivas', () => {
    const inactive = [account('old', 'bank', 900, 'COP', false)];
    expect(computeTotals(inactive, computeBalances(inactive, []), new Map())).toEqual([]);
  });
});
