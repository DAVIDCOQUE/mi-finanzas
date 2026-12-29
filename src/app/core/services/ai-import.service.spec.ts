import { TestBed } from '@angular/core/testing';
import { AppDatabase } from '../database/app-database';
import { computeBalances } from '../utils/balances';
import { todayIso, toMonthKey } from '../utils/date';
import { AiImportService } from './ai-import.service';
import { SettingsService } from './settings.service';

const START = {
  miFinanzas: 1,
  remove: { goals: ['aprender algo nuevo', 'No existe'] },
  accounts: [
    { name: 'Davivienda', type: 'bank', currency: 'COP', balance: 1_500_000 },
    { name: 'RappiCard', type: 'credit', debt: 320_000.5, creditLimit: 2_000_000, statementDay: 20, paymentDay: 5 },
    { name: 'OKX', type: 'investment', currency: 'USDT', balance: 12.345678 },
  ],
  recurring: [{ name: 'Arriendo', amount: 800_000, category: 'vivienda', account: 'davivienda', day: 5 }],
  transactions: [
    { type: 'expense', amount: 25_000, account: 'Davivienda', category: 'Cafes y bebidas' },
    { type: 'transfer', amount: 100_000, account: 'Davivienda', toAccount: 'RappiCard' },
  ],
  budgets: [{ category: 'Alimentación', amount: 400_000 }],
  goals: [
    {
      name: 'Inglés', deadline: '2027-06-30',
      indicators: [{ label: 'Nivel A2', kind: 'percentage', current: 40 }],
    },
  ],
};

describe('AiImportService', () => {
  let db: AppDatabase;
  let service: AiImportService;

  const send = (content: object) => service.apply(JSON.stringify({ miFinanzas: 1, ...content }));
  const problemsOf = async (content: object) =>
    (await service.preview(JSON.stringify({ miFinanzas: 1, ...content }))).problems;
  const dump = () => Promise.all(db.tables.map((table) => table.toArray()));
  const balanceOf = async (name: string) => {
    const accounts = await db.accounts.toArray();
    const balances = computeBalances(accounts, await db.transactions.toArray());
    return balances.get(accounts.find((account) => account.name === name)!.id);
  };

  beforeEach(async () => {
    db = TestBed.inject(AppDatabase);
    service = TestBed.inject(AiImportService);
    await TestBed.inject(SettingsService).load();
  });

  afterEach(async () => {
    await db.delete();
  });

  it('crea el estado inicial aunque el bloque venga dentro de un mensaje', async () => {
    const message = `Claro, aquí está:\n\`\`\`json\n${JSON.stringify(START, null, 2)}\n\`\`\`\n¿Algo más?`;
    expect((await service.preview(message)).problems).toEqual([]);
    expect(await db.accounts.count()).toBe(0);

    await service.apply(message);
    // Los saldos indicados ya incluyen los movimientos del mismo bloque.
    expect(await balanceOf('Davivienda')).toBe(150_000_000);
    expect(await balanceOf('RappiCard')).toBe(-32_000_050);
    expect(await balanceOf('OKX')).toBe(12_345_678);
    expect(await db.recurringExpenses.toArray()).toMatchObject([{ name: 'Arriendo', amount: 80_000_000, dueDay: 5 }]);
    expect(await db.budgets.toArray()).toMatchObject([{ amount: 40_000_000, month: toMonthKey(todayIso()) }]);
    const goals = await db.goals.orderBy('sortOrder').toArray();
    expect(goals.map(({ name }) => name)).toEqual(['Fondo de emergencia', 'Hacer ejercicio', 'Inglés']);
    expect(goals[2].indicators).toMatchObject([{ kind: 'percentage', current: 40, target: 100 }]);
  });

  it('repetir el bloque no duplica cuentas, metas ni presupuestos', async () => {
    const { transactions, ...rest } = START;
    await send(rest);
    expect(await db.accounts.count()).toBe(3);
    expect(await problemsOf(rest)).toEqual(['No hay cambios: todo eso ya está en la app.']);
  });

  it('actualiza solo lo indicado y conserva lo demás', async () => {
    await send(START);
    await send({
      accounts: [{ name: 'Davivienda', balance: 2_000_000 }],
      goals: [{ name: 'ingles', newName: 'Inglés B1', indicators: [{ label: 'Nivel B1', kind: 'percentage' }] }],
      recurring: [{ name: 'Arriendo', amount: 850_000 }],
    });
    expect(await balanceOf('Davivienda')).toBe(200_000_000);
    expect(await db.accounts.count()).toBe(3);
    const goal = (await db.goals.toArray()).find(({ name }) => name === 'Inglés B1');
    expect(goal).toMatchObject({ deadline: '2027-06-30', indicators: [{ label: 'Nivel B1', current: 0, target: 100 }] });
    expect(await db.recurringExpenses.toArray()).toMatchObject([{ amount: 85_000_000, dueDay: 5 }]);
  });

  it('registra el pago de un gasto fijo una sola vez por mes', async () => {
    await send(START);
    await send({ transactions: [{ recurring: 'arriendo' }] });
    expect(await balanceOf('Davivienda')).toBe(70_000_000);
    expect((await problemsOf({ transactions: [{ recurring: 'Arriendo' }] }))[0]).toContain('ya está pagado');
  });

  it('avisa de un movimiento que parece repetido', async () => {
    await send(START);
    const { changes } = await service.preview(
      JSON.stringify({ miFinanzas: 1, transactions: [START.transactions[0]] }),
    );
    expect(changes[0].warning).toContain('repetido');
  });

  it('si algo está mal no guarda nada y explica cada problema', async () => {
    const before = await dump();
    const content = {
      accounts: [START.accounts[0], { name: 'Nequi', type: 'wallet' }],
      transactions: [
        { type: 'expense', amount: '25.000', account: 'Davivienda', category: 'Otros' },
        { type: 'expense', amount: 5, account: 'Bancolombia', category: 'Otros' },
        { type: 'expense', amount: 5, account: 'Davivienda', category: 'Otros', date: '2999-01-01' },
        { type: 'expense', monto: 5 },
      ],
    };
    const problems = await problemsOf(content);
    expect(problems).toHaveLength(5);
    expect(problems.join()).toMatch(
      /Nequi.*falta «balance».*sin comillas.*«Bancolombia» no existe.*futura.*«monto» no existe/,
    );
    await expect(send(content)).rejects.toThrow('balance');
    expect(await dump()).toEqual(before);
  });

  it.each([
    ['', 'No encontré datos'],
    ['hola {', 'No encontré datos'],
    ['{"miFinanzas":2}', 'formato'],
    ['{"app":"mi-finanzas","data":{}}', 'es un respaldo'],
    ['{"miFinanzas":1,"cuentas":[]}', '«cuentas» no existe'],
    ['{"miFinanzas":1,"accounts":{}}', 'debe ser una lista'],
    ['{“miFinanzas”:1,“goals”:[null]}', 'no es un objeto'],
  ])('rechaza %s', async (text, message) => {
    expect((await service.preview(text)).problems.join()).toContain(message);
  });

  it('deshace todo lo aplicado', async () => {
    const before = await dump();
    const undo = await service.apply(JSON.stringify(START));
    await undo();
    expect(await dump()).toEqual(before);
  });

  it('las instrucciones no llevan importes salvo que se pidan, y su ejemplo es válido', async () => {
    await send(START);
    const prompt = await service.getPrompt(false);
    expect(prompt).toContain('Davivienda');
    expect(prompt).not.toMatch(/1500000|320000\.5|"current": 40/);
    const detailed = await service.getPrompt(true);
    expect(detailed).toContain('"balance": 1500000');
    expect(detailed).toContain('"debt": 320000.5');

    const example = JSON.parse(/```json\n([^]*?)```/.exec(prompt)![1]);
    expect(await problemsOf(example)).toEqual([]);
  });
});
