import { AppError } from '../errors/app-error';
import {
  ACCENT_COLORS, Account, Budget, Category, CreditCard, CURRENCIES, CurrencyCode, Entity, Goal, GoalIndicator,
  RecurringExpense, Settings, SETTINGS_ID, Transaction,
} from '../models';
import { toVividColor } from './colors';
import { validateGoal } from './goals';
import { validateBudget, validateCreditCard, validateRecurring, validateTransaction } from './rules';

const BACKUP_APP = 'mi-finanzas';
/** Aumenta solo si cambia el formato; en ese caso hay que convertir los respaldos anteriores. */
const BACKUP_VERSION = 2;

export interface BackupData {
  accounts: Account[];
  creditCards: CreditCard[];
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  goals: Goal[];
  recurringExpenses: RecurringExpense[];
  settings: Settings;
}

export interface Backup {
  exportedAt: string;
  data: BackupData;
}

export function serializeBackup({ exportedAt, data }: Backup): string {
  return JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, data }, null, 2);
}

type Fields = Record<string, unknown>;

function fail(detail: string): never {
  throw new AppError(`El respaldo está dañado: ${detail}. No se cambió ningún dato.`);
}

/** Lee los campos de un registro y comprueba su tipo. Los desconocidos se descartan. */
class RecordReader {
  constructor(
    private readonly fields: Fields,
    private readonly name: string,
  ) {}

  private invalid(key: string): never {
    return fail(`${this.name}, campo «${key}»`);
  }

  text(key: string): string {
    const value = this.fields[key];
    return typeof value === 'string' ? value : this.invalid(key);
  }

  optionalText(key: string): string | null {
    return this.fields[key] == null ? null : this.text(key);
  }

  integer(key: string): number {
    const value = this.fields[key];
    return Number.isSafeInteger(value) ? (value as number) : this.invalid(key);
  }

  has(key: string): boolean {
    return this.fields[key] != null;
  }

  flag(key: string): boolean {
    const value = this.fields[key];
    return typeof value === 'boolean' ? value : this.invalid(key);
  }

  oneOf<T extends string>(key: string, options: readonly T[]): T {
    const value = this.text(key) as T;
    return options.includes(value) ? value : this.invalid(key);
  }

  matching(key: string, pattern: RegExp): string {
    const value = this.text(key);
    return pattern.test(value) ? value : this.invalid(key);
  }

  timestamp(key: string): string {
    const value = this.text(key);
    return Number.isNaN(Date.parse(value)) ? this.invalid(key) : value;
  }

  entity(): Entity {
    const id = this.text('id') || this.invalid('id');
    return { id, createdAt: this.timestamp('createdAt'), updatedAt: this.timestamp('updatedAt') };
  }

  list<T>(key: string, name: string, read: (reader: RecordReader) => T): T[] {
    const value = this.fields[key];
    if (!Array.isArray(value)) {
      return this.invalid(key);
    }
    return value.map((item, index) => read(toReader(item, `${name} ${index + 1}`)));
  }

  child(key: string): RecordReader {
    return toReader(this.fields[key], key);
  }
}

function toReader(value: unknown, name: string): RecordReader {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? new RecordReader(value as Fields, name)
    : fail(name);
}

const COLOR = /^#[\da-f]{6}$/i;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

function readAccount(reader: RecordReader): Account {
  return {
    ...reader.entity(),
    name: reader.text('name'),
    type: reader.oneOf('type', ['bank', 'wallet', 'cash', 'savings', 'investment', 'credit']),
    currency: reader.oneOf('currency', CURRENCY_CODES),
    initialBalance: reader.integer('initialBalance'),
    isActive: reader.flag('isActive'),
  };
}

function readCreditCard(reader: RecordReader): CreditCard {
  return {
    ...reader.entity(),
    accountId: reader.text('accountId'),
    creditLimit: reader.integer('creditLimit'),
    statementDay: reader.integer('statementDay'),
    paymentDueDay: reader.integer('paymentDueDay'),
    ...(reader.has('installments') ? { installments: reader.integer('installments') } : {}),
  };
}

function readTransaction(reader: RecordReader): Transaction {
  const base = {
    ...reader.entity(),
    amount: reader.integer('amount'),
    accountId: reader.text('accountId'),
    description: reader.text('description'),
    date: reader.text('date'),
  };
  const type = reader.oneOf('type', ['income', 'expense', 'transfer']);
  return type === 'transfer'
    ? { ...base, type, toAccountId: reader.text('toAccountId'), toAmount: reader.integer('toAmount') }
    : { ...base, type, categoryId: reader.text('categoryId'), ...readExpenseDetails(reader, type) };
}

function readExpenseDetails(reader: RecordReader, type: 'income' | 'expense') {
  if (type === 'income') {
    return {};
  }
  const recurringId = reader.optionalText('recurringId');
  return {
    ...(recurringId ? { recurringId, recurringMonth: reader.matching('recurringMonth', MONTH) } : {}),
    ...(reader.has('installments') ? { installments: reader.integer('installments') } : {}),
  };
}

function readRecurring(reader: RecordReader): RecurringExpense {
  return {
    ...reader.entity(),
    name: reader.text('name'),
    amount: reader.integer('amount'),
    categoryId: reader.text('categoryId'),
    accountId: reader.text('accountId'),
    dueDay: reader.integer('dueDay'),
    isActive: reader.flag('isActive'),
  };
}

function readCategory(reader: RecordReader): Category {
  return {
    ...reader.entity(),
    name: reader.text('name'),
    kind: reader.oneOf('kind', ['income', 'expense']),
    icon: reader.matching('icon', /^[a-z-]+$/),
    color: toVividColor(reader.matching('color', COLOR)),
    isActive: reader.flag('isActive'),
  };
}

function readBudget(reader: RecordReader): Budget {
  return {
    ...reader.entity(),
    categoryId: reader.text('categoryId'),
    month: reader.matching('month', MONTH),
    amount: reader.integer('amount'),
    ...(reader.has('repeats') ? { repeats: reader.flag('repeats') } : {}),
  };
}

function readIndicator(reader: RecordReader): GoalIndicator {
  return {
    id: reader.text('id'),
    label: reader.text('label'),
    kind: reader.oneOf('kind', ['percentage', 'money', 'count']),
    current: reader.integer('current'),
    target: reader.integer('target'),
  };
}

function readGoal(reader: RecordReader): Goal {
  const color = reader.has('color') ? { color: toVividColor(reader.matching('color', COLOR)) } : {};
  return {
    ...reader.entity(),
    ...color,
    name: reader.text('name'),
    description: reader.text('description'),
    icon: reader.matching('icon', /^[a-z-]+$/),
    deadline: reader.text('deadline'),
    status: reader.oneOf('status', ['active', 'completed', 'paused']),
    indicators: reader.list('indicators', 'indicador', readIndicator),
    sortOrder: reader.integer('sortOrder'),
  };
}

function readSettings(reader: RecordReader): Settings {
  return {
    ...reader.entity(),
    id: SETTINGS_ID,
    theme: reader.oneOf('theme', ['light', 'dark', 'system']),
    ...(reader.has('accent') ? { accent: reader.oneOf('accent', ACCENT_COLORS) } : {}),
    ...(reader.has('feedbackEnabled') ? { feedbackEnabled: reader.flag('feedbackEnabled') } : {}),
    mainCurrency: reader.oneOf('mainCurrency', CURRENCY_CODES),
    lastAccountId: reader.optionalText('lastAccountId'),
    ...(reader.has('budgetsMonth') ? { budgetsMonth: reader.matching('budgetsMonth', MONTH) } : {}),
    lastBackupAt: reader.optionalText('lastBackupAt') === null ? null : reader.timestamp('lastBackupAt'),
  };
}

function checkUnique(values: readonly string[], name: string): void {
  if (new Set(values).size !== values.length) {
    fail(`hay ${name} repetidos`);
  }
}

/** Comprueba referencias y reglas contables entre los registros. */
function checkConsistency(data: BackupData): void {
  const { accounts, creditCards, transactions, categories, budgets, goals, recurringExpenses } = data;
  for (const list of [accounts, creditCards, transactions, categories, budgets, goals, recurringExpenses]) {
    checkUnique(list.map(({ id }) => id), 'identificadores');
  }
  checkUnique(creditCards.map(({ accountId }) => accountId), 'datos de tarjeta');
  checkUnique(budgets.map(({ categoryId, month }) => `${month} ${categoryId}`), 'presupuestos');

  const report = (name: string, index: number, problem: string | null) => {
    if (problem) {
      fail(`${name} ${index + 1}, ${problem.charAt(0).toLowerCase()}${problem.slice(1).replace(/\.$/, '')}`);
    }
  };
  creditCards.forEach((card, index) => {
    const isLinked = accounts.some(({ id, type }) => id === card.accountId && type === 'credit');
    report('tarjeta', index, isLinked ? validateCreditCard(card) : 'su cuenta no existe');
  });
  // La fecha futura no se rechaza: el respaldo puede venir de otra zona horaria.
  const context = { accounts, categories, today: '9999-12-31' };
  transactions.forEach((item, index) => report('movimiento', index, validateTransaction(item, context)));
  // Los duplicados ya se comprobaron para toda la lista.
  budgets.forEach((item, index) => report('presupuesto', index, validateBudget(item, [], categories)));
  goals.forEach((item, index) => report('meta', index, validateGoal(item)));
  recurringExpenses.forEach((item, index) =>
    report('gasto fijo', index, validateRecurring(item, { accounts, categories, recurring: [] })),
  );
}

/** Interpreta y valida un respaldo completo. Lanza `AppError` ante cualquier problema. */
export function parseBackup(text: string): Backup {
  let content: unknown;
  try {
    content = JSON.parse(text);
  } catch {
    throw new AppError('El archivo no es un respaldo de Mi Finanzas.');
  }
  const header = content as { app?: unknown; version?: unknown } | null;
  if (header?.app !== BACKUP_APP) {
    throw new AppError('El archivo no es un respaldo de Mi Finanzas.');
  }
  if (header.version !== 1 && header.version !== BACKUP_VERSION) {
    throw new AppError('El respaldo es de otra versión de la app. Actualízala e inténtalo de nuevo.');
  }
  const root = toReader(content, 'encabezado');
  const reader = root.child('data');
  const data: BackupData = {
    accounts: reader.list('accounts', 'cuenta', readAccount),
    creditCards: reader.list('creditCards', 'tarjeta', readCreditCard),
    transactions: reader.list('transactions', 'movimiento', readTransaction),
    categories: reader.list('categories', 'categoría', readCategory),
    budgets: reader.list('budgets', 'presupuesto', readBudget),
    goals: reader.list('goals', 'meta', readGoal),
    // La versión 1 es anterior a los gastos fijos.
    recurringExpenses:
      header.version === 1 ? [] : reader.list('recurringExpenses', 'gasto fijo', readRecurring),
    settings: readSettings(reader.child('settings')),
  };
  checkConsistency(data);
  return { exportedAt: root.timestamp('exportedAt'), data };
}

/** Días sin respaldo a partir de los cuales se recuerda hacerlo. */
const REMINDER_DAYS = 14;

/** Indica si hay movimientos sin respaldar desde hace dos semanas o más. */
export function needsBackup(
  transactions: readonly Transaction[],
  lastBackupAt: string | null,
  now: Date,
): boolean {
  const pending = transactions
    .map(({ updatedAt }) => updatedAt)
    .filter((updatedAt) => !lastBackupAt || updatedAt > lastBackupAt);
  if (pending.length === 0) {
    return false;
  }
  const since = pending.reduce((oldest, updatedAt) => (updatedAt < oldest ? updatedAt : oldest));
  return now.getTime() - Date.parse(since) >= REMINDER_DAYS * 86_400_000;
}

