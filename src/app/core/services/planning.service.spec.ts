import { TestBed } from '@angular/core/testing';
import { AppDatabase } from '../database/app-database';
import { Account, Category, EntityData } from '../models';
import { AccountService } from './account.service';
import { BudgetService } from './budget.service';
import { CategoryService } from './category.service';
import { TransactionService } from './transaction.service';

describe('tarjetas, categorías y presupuestos', () => {
  let db: AppDatabase;
  let accounts: AccountService;
  let categories: CategoryService;
  let budgets: BudgetService;
  let food: Category;
  let transport: Category;

  const card: EntityData<Account> = {
    name: 'Tarjeta', type: 'credit', currency: 'COP', initialBalance: -300, isActive: true,
  };
  const details = { creditLimit: 1000, statementDay: 20, paymentDueDay: 5 };
  const newCategory: EntityData<Category> = {
    name: 'Mascotas', kind: 'expense', icon: 'paw-outline', color: '#2f855a', isActive: true,
  };

  beforeEach(async () => {
    db = TestBed.inject(AppDatabase);
    accounts = TestBed.inject(AccountService);
    categories = TestBed.inject(CategoryService);
    budgets = TestBed.inject(BudgetService);
    const all = await db.categories.toArray();
    food = all.find((c) => c.name === 'Alimentación')!;
    transport = all.find((c) => c.name === 'Transporte')!;
  });

  afterEach(async () => {
    await db.delete();
  });

  it('guarda, actualiza, conserva y elimina los datos de la tarjeta con su cuenta', async () => {
    const account = await accounts.save(card, undefined, details);
    await accounts.save(card, account.id, { ...details, creditLimit: 2000 });
    await accounts.save({ ...card, isActive: false }, account.id);
    expect(await db.creditCards.toArray()).toMatchObject([{ accountId: account.id, creditLimit: 2000 }]);
    await accounts.remove(account.id);
    expect(await db.creditCards.count()).toBe(0);
  });

  it('no deja una cuenta a medias si los datos de la tarjeta son inválidos', async () => {
    await expect(accounts.save(card, undefined, { ...details, creditLimit: 0 })).rejects.toThrow('cupo');
    await expect(accounts.save(card, undefined, { ...details, statementDay: 32 })).rejects.toThrow('corte');
    await expect(accounts.save(card, undefined, { ...details, paymentDueDay: 0 })).rejects.toThrow('pago');
    expect(await db.accounts.count()).toBe(0);
  });

  it('valida las categorías', async () => {
    await expect(categories.save({ ...newCategory, name: ' alimentación ' })).rejects.toThrow('Ya existe');
    await expect(categories.save({ ...newCategory, name: ' ' })).rejects.toThrow('nombre');
    await expect(categories.save({ ...newCategory, color: 'red' })).rejects.toThrow('color');
    await expect(categories.save({ ...food, kind: 'income' }, food.id)).rejects.toThrow('ingresos');
    await expect(categories.save({ ...newCategory, name: 'Alimentación', kind: 'income' })).resolves.toBeDefined();
  });

  it('elimina solo categorías sin movimientos, junto con sus presupuestos', async () => {
    const { id: accountId } = await accounts.save({ ...card, name: 'Banco', type: 'bank' });
    const pets = await categories.save(newCategory);
    await budgets.save({ categoryId: pets.id, month: '2026-01', amount: 100 });
    const movements = TestBed.inject(TransactionService);
    const { id } = await movements.save({
      type: 'expense', amount: 10, accountId, categoryId: pets.id, description: '', date: '2026-01-10',
    });
    await expect(categories.remove(pets.id)).rejects.toThrow('tiene movimientos');
    await movements.remove(id);
    await categories.remove(pets.id);
    expect(await db.categories.get(pets.id)).toBeUndefined();
    expect(await db.budgets.count()).toBe(0);
  });

  it('valida los presupuestos', async () => {
    const data = { categoryId: food.id, month: '2026-12', amount: 100 };
    const saved = await budgets.save(data);
    await expect(budgets.save(data)).rejects.toThrow('ya tiene presupuesto');
    await expect(budgets.save({ ...data, month: '2027-01', amount: 0 })).rejects.toThrow('mayor que cero');
    await expect(budgets.save({ ...data, categoryId: 'x' })).rejects.toThrow('categoría');
    await budgets.save({ ...data, amount: 150 }, saved.id);
    expect((await db.budgets.get(saved.id))?.amount).toBe(150);
  });

  it('crea un presupuesto con nombre propio', async () => {
    const { categoryId } = await budgets.saveNamed(' Novia ', { month: '2026-12', amount: 600 });
    expect(await db.categories.get(categoryId)).toMatchObject({ name: 'Novia', kind: 'expense', icon: 'heart-outline' });
    await expect(budgets.saveNamed('novia', { month: '2026-12', amount: 1 })).rejects.toThrow('Ya existe');
    await expect(budgets.saveNamed('Personal', { month: '2026-12', amount: 0 })).rejects.toThrow('mayor que cero');
    // El fallo no deja la categoría creada a medias.
    expect(await db.categories.where('kind').equals('expense').count()).toBe(22);
  });

  it('repite los presupuestos cada mes una sola vez', async () => {
    const amounts = async (month: string) =>
      (await db.budgets.where('month').equals(month).toArray()).map(({ amount }) => amount);
    await budgets.save({ categoryId: food.id, month: '2026-12', amount: 100 });
    await budgets.startMonth('2026-12');
    await budgets.startMonth('2027-01');
    expect(await amounts('2027-01')).toEqual([100]);

    // Lo eliminado no vuelve, ni ese mes ni el siguiente.
    await budgets.remove((await db.budgets.where('month').equals('2027-01').first())!.id);
    await budgets.startMonth('2027-01');
    await budgets.startMonth('2027-02');
    expect(await amounts('2027-01')).toEqual([]);
    expect(await amounts('2027-02')).toEqual([]);
  });

  it('no repite los que son de un solo mes', async () => {
    await budgets.save({ categoryId: food.id, month: '2026-12', amount: 100 });
    await budgets.save({ categoryId: transport.id, month: '2026-12', amount: 50, repeats: false });
    await budgets.startMonth('2026-12');
    await budgets.startMonth('2027-01');
    const next = await db.budgets.where('month').equals('2027-01').toArray();
    expect(next.map(({ amount }) => amount)).toEqual([100]);
  });

  it('valida el número de cuotas', async () => {
    await expect(accounts.save(card, undefined, { ...details, installments: 0 })).rejects.toThrow('cuotas');
    await expect(accounts.save(card, undefined, { ...details, installments: NaN })).rejects.toThrow('cuotas');
    await expect(accounts.save(card, undefined, { ...details, installments: 12 })).resolves.toBeDefined();
  });

  it('repite el último mes con presupuestos aunque la app no se abriera en varios', async () => {
    await budgets.save({ categoryId: food.id, month: '2026-09', amount: 100 });
    await budgets.startMonth('2026-09');
    await budgets.startMonth('2026-12');
    expect(await db.budgets.where('month').equals('2026-12').count()).toBe(1);
  });

  it('copia un mes sin pisar lo definido ni incluir categorías inactivas', async () => {
    const pets = await categories.save(newCategory);
    for (const [categoryId, amount] of [[food.id, 100], [transport.id, 50], [pets.id, 30]] as const) {
      await budgets.save({ categoryId, month: '2026-11', amount });
    }
    await budgets.save({ categoryId: food.id, month: '2026-12', amount: 999 });
    await categories.save({ ...pets, isActive: false }, pets.id);
    await budgets.copyMonth('2026-11', '2026-12');

    const copied = await db.budgets.where('month').equals('2026-12').toArray();
    expect(copied.map((b) => b.amount).sort((a, b) => a - b)).toEqual([50, 999]);
  });
});
