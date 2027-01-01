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
  const { recurringUnpaid, budgetsTotal } = computePlannedSpending(recurring, budgets, accounts, 'COP', '2026-12');
  return [recurringUnpaid, budgetsTotal];
};

describe('computePlannedSpending', () => {
  it('suma los gastos fijos sin pagar, también los que empiezan el próximo mes, y lo que queda en los presupuestos', () => {
    const recurring = [
      fixed('arriendo', 900, 'pending'), fixed('luz', 100, 'overdue'),
      fixed('internet', 80, 'paid'), fixed('seguro', 50, 'later'),
    ];
    expect(run(recurring, [budget('novia', 300), budget('ropa', 120)])).toEqual([1050, 420]);
  });

  it('muestra todos los del mes, pagados o no, y del anterior solo los atrasados', () => {
    const statuses = [
      { ...fixed('agua', 40, 'paid'), month: '2026-11' },
      { ...fixed('gas', 30, 'overdue'), month: '2026-11' },
      { ...fixed('arriendo', 900, 'paid'), payment: { accountId: 'bank', amount: 950 } },
      fixed('seguro', 50, 'later'),
    ] as RecurringStatus[];
    const plan = computePlannedSpending(statuses, [], accounts, 'COP', '2026-12');
    expect(plan.recurring.map(({ name, amount }) => [name, amount])).toEqual([
      ['gas', 30], ['arriendo', 950], ['seguro', 50],
    ]);
    expect(plan).toMatchObject({ recurringTotal: 1030, recurringUnpaid: 80 });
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
