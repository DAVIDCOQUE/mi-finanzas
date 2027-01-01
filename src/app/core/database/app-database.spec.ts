import { TestBed } from '@angular/core/testing';
import { CATEGORY_ICONS } from '../icons';
import { Category, EntityData, ExpenseTransaction, SETTINGS_ID, Transaction } from '../models';
import { AppDatabase } from './app-database';
import { BudgetRepository } from './repositories/budget.repository';
import { CategoryRepository } from './repositories/category.repository';
import { GoalRepository } from './repositories/goal.repository';
import { SettingsRepository } from './repositories/settings.repository';
import { TransactionRepository } from './repositories/transaction.repository';
import { buildAddedCategories } from './seed-data';

describe('categorías añadidas después', () => {
  it('no repite las que ya existen, aunque cambien las mayúsculas', () => {
    const added = buildAddedCategories([{ name: 'pareja', kind: 'expense' } as Category], '2026-12-31');
    expect(added.map(({ name }) => name)).toEqual(['Familia', 'Inversión', 'Ropa', 'Regalos', 'Viajes']);
  });
});

describe('AppDatabase', () => {
  let db: AppDatabase;

  const expense: EntityData<ExpenseTransaction> = {
    type: 'expense',
    amount: 1_200_000,
    accountId: 'account-1',
    categoryId: 'category-1',
    description: '',
    date: '2027-01-31',
  };

  beforeEach(() => {
    db = TestBed.inject(AppDatabase);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('crea categorías, metas y ajustes, pero ninguna cuenta ni movimiento', async () => {
    const categories = await TestBed.inject(CategoryRepository).findAll();
    expect(categories.filter((c) => c.kind === 'expense')).toHaveLength(21);
    expect(categories.filter((c) => c.kind === 'income')).toHaveLength(4);
    expect(categories.every((c) => CATEGORY_ICONS.includes(c.icon))).toBe(true);

    const goals = await TestBed.inject(GoalRepository).findAll();
    expect(goals.map((g) => g.name)).toEqual([
      'Fondo de emergencia',
      'Aprender algo nuevo',
      'Hacer ejercicio',
    ]);

    expect(await db.accounts.count()).toBe(0);
    expect(await db.transactions.count()).toBe(0);
  });

  it('conserva los datos y no repite la carga inicial al reabrir', async () => {
    const created = await TestBed.inject(TransactionRepository).create(expense);
    db.close();
    await db.open();

    expect(await db.transactions.get(created.id)).toEqual(created);
    expect(await db.categories.count()).toBe(25);
  });

  it('reemplaza un movimiento sin dejar campos del tipo anterior', async () => {
    const repository = TestBed.inject(TransactionRepository);
    const created = await repository.create(expense);
    const transfer: EntityData<Transaction> = {
      type: 'transfer',
      amount: 500,
      accountId: 'account-1',
      toAccountId: 'account-2',
      toAmount: 500,
      description: '',
      date: '2027-02-01',
    };
    await repository.replace(created.id, transfer);

    const stored = await repository.findById(created.id);
    expect(stored).toMatchObject({ ...transfer, createdAt: created.createdAt });
    expect(stored).not.toHaveProperty('categoryId');
  });

  it('rechaza reemplazar un registro inexistente', async () => {
    await expect(TestBed.inject(TransactionRepository).replace('missing', expense)).rejects.toThrow(
      'El registro ya no existe.',
    );
  });

  it('elimina un registro', async () => {
    const repository = TestBed.inject(TransactionRepository);
    const created = await repository.create(expense);
    await repository.remove(created.id);
    expect(await repository.findById(created.id)).toBeUndefined();
  });

  it('impide dos presupuestos de la misma categoría en un mes', async () => {
    const repository = TestBed.inject(BudgetRepository);
    const budget = { categoryId: 'category-1', month: '2027-01', amount: 100 };
    await repository.create(budget);
    await expect(repository.create(budget)).rejects.toThrow();
    await expect(repository.create({ ...budget, month: '2027-02' })).resolves.toBeDefined();
  });

  it('actualiza los ajustes en un único registro', async () => {
    const repository = TestBed.inject(SettingsRepository);
    await repository.update({ theme: 'dark' });
    expect(await repository.get()).toMatchObject({
      id: SETTINGS_ID,
      theme: 'dark',
      mainCurrency: 'COP',
    });
    expect(await db.settings.count()).toBe(1);
  });
});
