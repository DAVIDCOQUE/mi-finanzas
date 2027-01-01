import { TestBed } from '@angular/core/testing';
import Dexie from 'dexie';
import { AppDatabase, DATABASE_NAME } from '../database/app-database';
import { RecurringExpense, Transaction } from '../models';
import { todayIso, toMonthKey } from '../utils/date';
import { computeRecurring } from '../utils/recurring';
import { AccountService } from './account.service';
import { CategoryService } from './category.service';
import { RecurringExpenseService } from './recurring-expense.service';
import { SettingsService } from './settings.service';

describe('gastos fijos', () => {
  let db: AppDatabase;
  let service: RecurringExpenseService;
  let rent: RecurringExpense;

  beforeEach(async () => {
    db = TestBed.inject(AppDatabase);
    service = TestBed.inject(RecurringExpenseService);
    await TestBed.inject(SettingsService).load();
    const account = await TestBed.inject(AccountService).save({
      name: 'Banco', type: 'bank', currency: 'COP', initialBalance: 1000, isActive: true,
    });
    const category = (await db.categories.toArray()).find(({ name }) => name === 'Vivienda')!;
    rent = await service.save({
      name: 'Arriendo', amount: 700, accountId: account.id, categoryId: category.id, dueDay: 5, isActive: true,
    });
  });

  afterEach(async () => {
    await db.delete();
  });

  it('pagar registra el gasto de hoy, sin repetirlo con un doble toque', async () => {
    const month = toMonthKey(todayIso());
    await Promise.all([service.pay(rent.id, month), service.pay(rent.id, month)]);
    expect(await db.transactions.toArray()).toMatchObject([
      { type: 'expense', amount: 700, description: 'Arriendo', date: todayIso(), recurringMonth: month },
    ]);
  });

  it('protege la cuenta y la categoría que usa', async () => {
    await expect(TestBed.inject(AccountService).remove(rent.accountId)).rejects.toThrow('gastos fijos');
    await expect(TestBed.inject(CategoryService).remove(rent.categoryId)).rejects.toThrow('gastos fijos');
    await service.remove(rent.id);
    await TestBed.inject(AccountService).remove(rent.accountId);
  });

  it.each([
    [{ name: ' arriendo ' }, 'Ya existe'],
    [{ name: 'Otro', amount: 0 }, 'mayor que cero'],
    [{ name: 'Otro', dueDay: 32 }, 'entre 1 y 31'],
  ])('rechaza %o', async (change, message) => {
    const { id, createdAt, updatedAt, ...data } = rent;
    await expect(service.save({ ...data, ...change })).rejects.toThrow(message);
  });

  it('calcula el estado de cada mes', () => {
    const item = { ...rent, dueDay: 31, createdAt: new Date(2027, 0, 10).toISOString() };
    const stateOf = (month: string, today: string, transactions: Transaction[] = [], dueDay = 31) =>
      computeRecurring([{ ...item, dueDay }], transactions, month, today)[0];
    expect(stateOf('2027-02', '2027-02-28')).toMatchObject({ dueDate: '2027-02-28', state: 'pending' });
    expect(stateOf('2027-02', '2027-03-01').state).toBe('overdue');
    // Aunque se cree después de su día, el mes no ha terminado y falta pagarlo.
    expect(stateOf('2027-01', '2027-01-31', [], 5).state).toBe('overdue');
    const payment = { type: 'expense', recurringId: item.id, recurringMonth: '2027-02' } as Transaction;
    expect(stateOf('2027-02', '2027-03-01', [payment]).state).toBe('paid');
    expect(computeRecurring([{ ...item, isActive: false }], [], '2027-02', '2027-02-01')).toEqual([]);
  });

  it('una base anterior a los gastos fijos conserva sus datos al actualizar', async () => {
    await db.delete();
    const old = new Dexie(DATABASE_NAME);
    old.version(1).stores({
      accounts: 'id', creditCards: 'id, &accountId',
      transactions: 'id, date, accountId, toAccountId, categoryId', categories: 'id, kind',
      budgets: 'id, month, &[categoryId+month]', goals: 'id, sortOrder', settings: 'id',
    });
    await old.table('accounts').add({ id: 'a', name: 'Banco' });
    await old.table('categories').bulkAdd([
      { id: 'c', name: 'Salud', color: '#e53e3e' },
      { id: 'd', name: 'Propia', color: '#123456' },
    ]);
    old.close();
    await db.open();
    expect(await db.accounts.toArray()).toEqual([{ id: 'a', name: 'Banco' }]);
    expect(await db.recurringExpenses.count()).toBe(0);
    const colors = (await db.categories.bulkGet(['c', 'd'])).map((category) => category?.color);
    expect(colors).toEqual(['#ee3b5b', '#123456']);
    expect(await db.categories.where('kind').equals('expense').count()).toBe(6);
  });
});
