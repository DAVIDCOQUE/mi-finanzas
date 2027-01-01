import { TestBed } from '@angular/core/testing';
import { AppDatabase } from '../database/app-database';
import { Account, Transaction } from '../models';
import { needsBackup, parseBackup } from '../utils/backup';
import { AccountService } from './account.service';
import { BackupService } from './backup.service';
import { BudgetService } from './budget.service';
import { GoalService } from './goal.service';
import { RecurringExpenseService } from './recurring-expense.service';
import { SettingsService } from './settings.service';
import { TransactionService } from './transaction.service';

describe('respaldos', () => {
  let db: AppDatabase;
  let backup: BackupService;

  const dump = async () =>
    Object.fromEntries(
      await Promise.all(db.tables.map(async (table) => [table.name, await table.toArray()] as const)),
    );

  beforeEach(async () => {
    db = TestBed.inject(AppDatabase);
    backup = TestBed.inject(BackupService);
    await TestBed.inject(SettingsService).load();
    const accounts = TestBed.inject(AccountService);
    const movements = TestBed.inject(TransactionService);
    const bank = await accounts.save({
      name: 'Banco', type: 'bank', currency: 'COP', initialBalance: 100_050, isActive: true,
    });
    const card = await accounts.save(
      { name: 'Tarjeta', type: 'credit', currency: 'COP', initialBalance: -500, isActive: true },
      undefined,
      { creditLimit: 9000, statementDay: 20, paymentDueDay: 5, installments: 6 },
    );
    const { id: categoryId } = (await db.categories.toArray()).find((c) => c.name === 'Otros')!;
    const common = { accountId: bank.id, date: '2026-01-15' };
    await movements.save({ ...common, type: 'expense', amount: 1250, categoryId, description: '=SUMA(1;2) "x"' });
    await movements.save({
      ...common, accountId: card.id, type: 'expense', amount: 1200, categoryId, description: 'Celular', installments: 12,
    });
    await movements.save({
      ...common, type: 'transfer', amount: 300, toAmount: 300, toAccountId: card.id, description: '',
    });
    await TestBed.inject(BudgetService).save({ categoryId, month: '2026-01', amount: 5000, repeats: false });
    const recurring = TestBed.inject(RecurringExpenseService);
    const rent = await recurring.save({
      name: 'Arriendo', amount: 700, categoryId, accountId: bank.id, dueDay: 5, isActive: true,
    });
    await recurring.pay(rent.id, '2026-01');
    const [goal] = await db.goals.toArray();
    await db.goals.update(goal.id, { color: '#e5303f' });
    await db.settings.toCollection().modify({ accent: 'purple', feedbackEnabled: false, budgetsMonth: '2026-01' });
  });

  afterEach(async () => {
    await db.delete();
  });

  it('empezar de cero borra movimientos y saldos, y conserva lo configurado', async () => {
    const before = await dump();
    await backup.startOver();
    const after = await dump();
    expect(after['transactions']).toEqual([]);
    const kept = (list: unknown[]) => (list as Account[]).map(({ id, name }) => ({ id, name }));
    expect(kept(after['accounts'])).toEqual(kept(before['accounts']));
    expect((after['accounts'] as Account[]).every(({ initialBalance }) => initialBalance === 0)).toBe(true);
    for (const table of ['creditCards', 'categories', 'budgets', 'goals', 'recurringExpenses', 'settings']) {
      expect(after[table]).toEqual(before[table]);
    }
  });

  it('exporta y restaura todo sin pérdidas', async () => {
    const before = await dump();
    const json = await backup.exportJson();
    await backup.reset();
    expect(await db.transactions.count()).toBe(0);

    await backup.restore(parseBackup(json).data);
    const after = await dump();
    const [settings] = after['settings'] as any[];
    expect(settings.lastBackupAt).toBeTruthy();
    expect({ ...after, settings: [] }).toEqual({ ...before, settings: [] });
  });

  it('borrar todo deja la app como recién instalada', async () => {
    await TestBed.inject(SettingsService).setTheme('dark');
    await backup.reset();
    expect(await db.accounts.count()).toBe(0);
    expect(await db.budgets.count()).toBe(0);
    expect(await db.categories.count()).toBe(25);
    expect(await db.goals.count()).toBe(3);
    expect(TestBed.inject(SettingsService).theme()).toBe('light');
  });

  it.each<[string, (content: any) => void, string]>([
    ['de otra app', (c) => (c.app = 'otra'), 'no es un respaldo'],
    ['de otra versión', (c) => (c.version = 3), 'otra versión'],
    ['sin una tabla', (c) => delete c.data.goals, 'goals'],
    ['con importe decimal', (c) => (c.data.transactions[0].amount = 1.5), 'amount'],
    ['con importe negativo', (c) => (c.data.transactions[0].amount = -1), 'mayor que cero'],
    ['con importe como texto', (c) => (c.data.accounts[0].initialBalance = '5'), 'initialBalance'],
    ['con cuenta inexistente', (c) => (c.data.transactions[0].accountId = 'x'), 'cuenta'],
    ['con fecha imposible', (c) => (c.data.transactions[0].date = '2026-02-30'), 'fecha'],
    ['con tipo desconocido', (c) => (c.data.accounts[0].type = 'crypto'), 'type'],
    ['con tarjeta suelta', (c) => (c.data.creditCards[0].accountId = 'x'), 'su cuenta no existe'],
    ['con identificadores repetidos', (c) => c.data.goals.push(c.data.goals[0]), 'repetidos'],
    ['con color peligroso', (c) => (c.data.categories[0].color = 'url(x)'), 'color'],
    ['con registro nulo', (c) => (c.data.budgets[0] = null), 'presupuesto 1'],
  ])('rechaza un respaldo %s', async (_name, damage, message) => {
    const content = JSON.parse(await backup.exportJson());
    damage(content);
    expect(() => parseBackup(JSON.stringify(content))).toThrow(message);
  });

  it.each(['', 'null', '[]', '{}', 'hola', '5'])('rechaza el archivo "%s"', (text) => {
    expect(() => parseBackup(text)).toThrow('no es un respaldo');
  });

  it('acepta respaldos anteriores a los gastos fijos', async () => {
    const content = JSON.parse(await backup.exportJson());
    content.version = 1;
    delete content.data.recurringExpenses;
    expect(parseBackup(JSON.stringify(content)).data.recurringExpenses).toEqual([]);
  });

  it('descarta campos desconocidos', async () => {
    const content = JSON.parse(await backup.exportJson());
    content.data.accounts[0].extra = 'x';
    expect(parseBackup(JSON.stringify(content)).data.accounts[0]).not.toHaveProperty('extra');
  });

  it('si la restauración falla, conserva los datos', async () => {
    const before = await dump();
    const { data } = parseBackup(await backup.exportJson());
    data.accounts.push(data.accounts[0]);
    await expect(backup.restore(data)).rejects.toThrow();
    expect(await dump()).toEqual(before);
  });

  it('exporta CSV para Excel y neutraliza las fórmulas', async () => {
    const csv = await backup.exportCsv();
    expect(csv.startsWith('\uFEFFFecha;Tipo;')).toBe(true);
    expect(csv).toContain('2026-01-15;Gasto;12,50;COP;Banco;Otros;;;;"\'=SUMA(1;2) ""x"""\r\n');
    expect(csv).toContain('2026-01-15;Transferencia;3;COP;Banco;;Tarjeta;3;COP;\r\n');
  });

  it('recuerda el respaldo tras dos semanas con cambios pendientes', () => {
    const items = [{ updatedAt: '2026-12-01T00:00:00.000Z' }] as Transaction[];
    expect(needsBackup([], null, new Date('2026-12-31'))).toBe(false);
    expect(needsBackup(items, null, new Date('2026-12-14'))).toBe(false);
    expect(needsBackup(items, null, new Date('2026-12-15'))).toBe(true);
    expect(needsBackup(items, '2026-12-02T00:00:00.000Z', new Date('2026-12-31'))).toBe(false);
  });

  it('crea, edita y avanza metas conservando su orden', async () => {
    const goals = TestBed.inject(GoalService);
    const [first] = await db.goals.orderBy('sortOrder').toArray();
    const created = await goals.save({
      name: ' Leer ', description: '', icon: 'flag-outline', deadline: '2027-12-31', status: 'active',
      indicators: [{ id: 'i', label: 'Libros', kind: 'count', current: 0, target: 12 }],
    });
    expect(created).toMatchObject({ name: 'Leer', sortOrder: 3 });
    await goals.advance(created.id, 'i', 1);
    expect((await db.goals.get(created.id))?.indicators[0].current).toBe(1);
    expect((await goals.save({ ...first, name: 'Otro nombre' }, first.id)).sortOrder).toBe(0);
  });
});
