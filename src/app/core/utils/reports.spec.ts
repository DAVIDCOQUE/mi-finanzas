import { Account, Transaction } from '../models';
import { getComparisonRange, getCustomRange, getMonthRange, getWeekRange } from './periods';
import { computeCategorySpending, computeMonthlyFlows, filterTransactions, getFlow } from './reports';

const accounts = [
  { id: 'bank', type: 'bank', currency: 'COP' },
  { id: 'card', type: 'credit', currency: 'COP' },
  { id: 'okx', type: 'investment', currency: 'USDT' },
] as Account[];
const movement = (data: object) =>
  ({ type: 'expense', accountId: 'bank', categoryId: 'food', amount: 10, date: '2026-12-10', ...data }) as Transaction;
const payment = movement({ type: 'transfer', toAccountId: 'card', toAmount: 10, categoryId: undefined });

describe('periodos', () => {
  it('calcula el mes completo, también en febrero bisiesto', () => {
    expect(getMonthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(getMonthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it.each(['2026-12-28', '2026-12-31', '2027-01-03'])('la semana de %s va de lunes a domingo', (day) => {
    expect(getWeekRange(day)).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });

  it('ordena un rango invertido', () => {
    expect(getCustomRange('2026-12-10', '2026-12-01')).toEqual({ from: '2026-12-01', to: '2026-12-10' });
  });

  it.each([
    ['2026-12', '2026-12-28', '2026-11-01', '2026-11-28'],
    ['2026-12', '2026-12-31', '2026-11-01', '2026-11-30'],
    ['2027-03', '2027-03-30', '2027-02-01', '2027-02-28'],
    ['2026-10', '2026-12-28', '2026-09-01', '2026-09-30'],
    ['2027-02', '2027-02-28', '2027-01-01', '2027-01-31'],
  ])('compara %s, siendo hoy %s, con el tramo equivalente', (month, today, from, to) => {
    expect(getComparisonRange(month, today)).toEqual({ from, to });
  });
});

describe('estadísticas', () => {
  const range = getMonthRange('2026-12');

  it('filtra por fechas, con ambos extremos incluidos', () => {
    const dates = ['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01'].map((date) => movement({ date }));
    expect(filterTransactions(dates, { range }).map((t) => t.date)).toEqual(['2026-12-01', '2026-12-31']);
  });

  it('filtra por categoría y por cuenta, sea origen o destino', () => {
    const all = [movement({}), movement({ categoryId: 'bus', accountId: 'card' }), payment];
    expect(filterTransactions(all, { range, categoryId: 'food' })).toEqual([all[0]]);
    expect(filterTransactions(all, { range, accountId: 'card' })).toEqual([all[1], payment]);
  });

  it('reparte el gasto por categoría sin pagos de tarjeta ni otras monedas', () => {
    const all = [
      movement({ amount: 30 }),
      movement({ amount: 60, categoryId: 'bus', accountId: 'card' }),
      movement({ amount: 10 }),
      movement({ amount: 999, accountId: 'okx' }),
      movement({ amount: 999, type: 'income' }),
      payment,
    ];
    expect(computeCategorySpending(accounts, all, 'COP')).toEqual([
      { categoryId: 'bus', amount: 60, share: 0.6 },
      { categoryId: 'food', amount: 40, share: 0.4 },
    ]);
  });

  it('suma por mes, incluye los meses vacíos y omite los no pedidos', () => {
    const all = [
      movement({ amount: 5, date: '2026-10-31' }),
      movement({ amount: 7, type: 'income', date: '2026-12-01' }),
      movement({ amount: 99, date: '2026-09-30' }),
    ];
    expect(computeMonthlyFlows(accounts, all, ['2026-10', '2026-11', '2026-12'], 'COP')).toEqual([
      { month: '2026-10', income: 0, expense: 5 },
      { month: '2026-11', income: 0, expense: 0 },
      { month: '2026-12', income: 7, expense: 0 },
    ]);
  });

  it('sin movimientos en la moneda, el resultado es cero', () => {
    expect(getFlow(accounts, [payment], 'COP')).toEqual({ income: 0, expense: 0 });
  });
});
