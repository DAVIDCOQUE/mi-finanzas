import { Account } from '../models';
import { BudgetStatus } from './budgets';
import { computePlannedSpending } from './free-money';
import { RecurringState, RecurringStatus } from './recurring';

const accounts = [
  { id: 'bank', currency: 'COP' },
  { id: 'okx', currency: 'USDT' },
] as Account[];
const fixed = (name: string, amount: number, state: RecurringState, categoryId = name, accountId = 'bank') =>
  ({ item: { id: name, name, amount, categoryId, accountId }, month: '2026-12', state }) as RecurringStatus;
const budget = (categoryId: string, remaining: number) =>
  ({ budget: { id: categoryId, categoryId }, remaining }) as BudgetStatus;
const run = (recurring: RecurringStatus[], budgets: BudgetStatus[]) => {
  const { recurringTotal, budgetsTotal } = computePlannedSpending(recurring, budgets, accounts, 'COP');
  return [recurringTotal, budgetsTotal];
};

describe('computePlannedSpending', () => {
  it('suma solo los gastos fijos sin pagar y lo que queda en los presupuestos', () => {
    const recurring = [
      fixed('arriendo', 900, 'pending'), fixed('luz', 100, 'overdue'),
      fixed('internet', 80, 'paid'), fixed('seguro', 50, 'later'),
    ];
    expect(run(recurring, [budget('novia', 300), budget('ropa', 120)])).toEqual([1000, 420]);
  });

  it('un presupuesto superado no devuelve dinero', () => {
    expect(run([], [budget('novia', -100), budget('ropa', 50)])).toEqual([0, 50]);
  });

  it('no descuenta dos veces un gasto fijo que sale de un presupuesto', () => {
    expect(run([fixed('gym', 80, 'pending', 'salud')], [budget('salud', 200)])).toEqual([80, 120]);
    expect(run([fixed('gym', 80, 'pending', 'salud')], [budget('salud', 50)])).toEqual([80, 0]);
  });

  it('no mezcla otras monedas', () => {
    expect(run([fixed('nube', 10, 'pending', 'nube', 'okx')], [])).toEqual([0, 0]);
  });
});
