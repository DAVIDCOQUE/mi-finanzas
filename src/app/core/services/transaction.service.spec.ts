import { TestBed } from '@angular/core/testing';
import { AppDatabase } from '../database/app-database';
import { Account, AccountType, CurrencyCode, EntityData, Transaction } from '../models';
import { computeBalances, computeFlow } from '../utils/balances';
import { AccountService } from './account.service';
import { TransactionService } from './transaction.service';

describe('servicios de cuentas y movimientos', () => {
  let db: AppDatabase;
  let accounts: AccountService;
  let transactions: TransactionService;
  let bank: Account;
  let card: Account;
  let expenseCategory: string;
  let incomeCategory: string;

  const createAccount = (name: string, type: AccountType, initialBalance = 0, currency: CurrencyCode = 'COP') =>
    accounts.save({ name, type, currency, initialBalance, isActive: true });
  const expense = (changes: object = {}) =>
    ({
      type: 'expense', amount: 100, accountId: bank.id, categoryId: expenseCategory,
      description: '', date: '2026-01-15', ...changes,
    }) as EntityData<Transaction>;
  const transfer = (changes: object = {}) =>
    ({
      type: 'transfer', amount: 100, toAmount: 100, accountId: bank.id, toAccountId: card.id,
      description: '', date: '2026-01-15', ...changes,
    }) as EntityData<Transaction>;
  const balanceOf = async (id: string) =>
    computeBalances(await db.accounts.toArray(), await db.transactions.toArray()).get(id);

  beforeEach(async () => {
    db = TestBed.inject(AppDatabase);
    accounts = TestBed.inject(AccountService);
    transactions = TestBed.inject(TransactionService);
    bank = await createAccount('Banco', 'bank', 1000);
    card = await createAccount('Tarjeta', 'credit', -300);
    const categories = await db.categories.toArray();
    expenseCategory = categories.find((c) => c.kind === 'expense')!.id;
    incomeCategory = categories.find((c) => c.kind === 'income')!.id;
  });

  afterEach(async () => {
    await db.delete();
  });

  it('recalcula el saldo al crear, editar y eliminar', async () => {
    const saved = await transactions.save(expense());
    expect(await balanceOf(bank.id)).toBe(900);
    await transactions.save(expense({ amount: 250 }), saved.id);
    expect(await balanceOf(bank.id)).toBe(750);
    await transactions.remove(saved.id);
    expect(await balanceOf(bank.id)).toBe(1000);
  });

  it('convertir un gasto en pago de tarjeta corrige saldo, deuda y gasto', async () => {
    const saved = await transactions.save(expense());
    await transactions.save(transfer(), saved.id);
    expect(await balanceOf(bank.id)).toBe(900);
    expect(await balanceOf(card.id)).toBe(-200);
    expect(computeFlow(await db.accounts.toArray(), await db.transactions.toArray())).toEqual([]);
  });

  it.each([
    ['importe cero', () => expense({ amount: 0 }), 'mayor que cero'],
    ['importe negativo', () => expense({ amount: -5 }), 'mayor que cero'],
    ['importe con fracción', () => expense({ amount: 1.5 }), 'mayor que cero'],
    ['cuenta inexistente', () => expense({ accountId: 'x' }), 'Elige una cuenta'],
    ['categoría de otro tipo', () => expense({ categoryId: incomeCategory }), 'Elige una categoría'],
    ['ingreso en tarjeta', () => expense({ type: 'income', accountId: card.id, categoryId: incomeCategory }), 'transferencia'],
    ['misma cuenta', () => transfer({ toAccountId: bank.id }), 'distintas'],
    ['importes distintos', () => transfer({ toAmount: 90 }), 'coincidir'],
    ['fecha imposible', () => expense({ date: '2026-02-30' }), 'fecha válida'],
    ['fecha futura', () => expense({ date: '2999-01-01' }), 'futura'],
  ])('rechaza %s y no guarda nada', async (_name, build, message) => {
    await expect(transactions.save(build())).rejects.toThrow(message);
    expect(await db.transactions.count()).toBe(0);
  });

  it('acepta importes distintos entre monedas distintas', async () => {
    const okx = await createAccount('OKX', 'investment', 0, 'USDT');
    await transactions.save(transfer({ toAccountId: okx.id, toAmount: 7 }));
    expect(await balanceOf(okx.id)).toBe(7);
  });

  it('solo elimina cuentas sin movimientos, también si son el destino', async () => {
    const saved = await transactions.save(transfer());
    await expect(accounts.remove(bank.id)).rejects.toThrow('tiene movimientos');
    await expect(accounts.remove(card.id)).rejects.toThrow('tiene movimientos');
    await transactions.remove(saved.id);
    await accounts.remove(card.id);
    expect(await db.accounts.count()).toBe(1);
  });

  it('protege nombre, tipo y moneda de una cuenta', async () => {
    await expect(createAccount(' BANCO ', 'cash')).rejects.toThrow('Ya existe');
    await expect(createAccount('  ', 'cash')).rejects.toThrow('nombre');
    await expect(accounts.save({ ...bank, type: 'credit' }, bank.id)).rejects.toThrow('tarjeta');
    await accounts.save({ ...bank, currency: 'USD' }, bank.id);
    await transactions.save(expense());
    await expect(accounts.save({ ...bank, currency: 'EUR' }, bank.id)).rejects.toThrow('moneda');
  });
});
