import { Account, Budget, Transaction } from '../models';
import { computeBudgets, getBudgetLevel, toPercent } from './budgets';

const entity = { createdAt: '', updatedAt: '' };
const accounts = [
  { ...entity, id: 'bank', type: 'bank', currency: 'COP' },
  { ...entity, id: 'card', type: 'credit', currency: 'COP' },
  { ...entity, id: 'okx', type: 'investment', currency: 'USDT' },
] as Account[];
const budget = (categoryId: string, amount: number, month = '2026-12'): Budget => ({
  ...entity, id: categoryId + month, categoryId, amount, month,
});
const movement = (data: object) =>
  ({ ...entity, id: '', type: 'expense', accountId: 'bank', categoryId: 'food', date: '2026-12-10', ...data }) as Transaction;

describe('presupuestos', () => {
  it.each([
    [0.69, 'ok'],
    [70 / 100, 'notice'],
    [0.899, 'notice'],
    [90 / 100, 'warning'],
    [0.999, 'warning'],
    [1, 'exceeded'],
    [1.5, 'exceeded'],
  ])('un consumo de %d está en nivel %s', (usage, level) => {
    expect(getBudgetLevel(usage)).toBe(level);
  });

  it('no redondea hacia el siguiente porcentaje', () => {
    expect(toPercent(0.999)).toBe(99);
    expect(toPercent(0.29)).toBe(29);
    expect(toPercent(0.57)).toBe(57);
  });

  it('cuenta compras con tarjeta, pero no transferencias, ingresos, otros meses ni otras monedas', () => {
    const transactions = [
      movement({ amount: 30 }),
      movement({ amount: 45, accountId: 'card' }),
      movement({ amount: 500, type: 'transfer', toAccountId: 'card', toAmount: 500, categoryId: undefined }),
      movement({ amount: 500, type: 'income' }),
      movement({ amount: 500, date: '2026-11-30' }),
      movement({ amount: 500, accountId: 'okx' }),
    ];
    const [status] = computeBudgets([budget('food', 100)], accounts, transactions, '2026-12', 'COP');
    expect(status).toMatchObject({ spent: 75, remaining: 25, usage: 0.75, level: 'notice' });
  });

  it('filtra por mes y ordena por consumo', () => {
    const budgets = [budget('food', 100), budget('bus', 10), budget('bus', 10, '2026-11')];
    const statuses = computeBudgets(
      budgets, accounts, [movement({ amount: 20 }), movement({ amount: 12, categoryId: 'bus' })], '2026-12', 'COP',
    );
    expect(statuses.map((s) => [s.budget.categoryId, s.remaining])).toEqual([['bus', -2], ['food', 80]]);
  });
});
