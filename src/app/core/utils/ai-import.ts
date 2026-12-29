import {
  Account, AccountType, Budget, Category, CategoryKind, CreditCard, CURRENCIES, CurrencyCode, Entity,
  EntityData, Goal, GoalIndicator, GoalIndicatorKind, GoalStatus, RecurringExpense, Transaction,
  TransactionType,
} from '../models';
import { computeBalances } from './balances';
import { formatMonth, formatShortDate, isIsoDate, toMonthKey } from './date';
import { validateGoal } from './goals';
import { createId } from './id';
import { formatMoney } from './money';
import { findPayment } from './recurring';
import {
  validateAccount, validateBudget, validateCategory, validateCreditCard, validateRecurring,
  validateTransaction,
} from './rules';

/*
 * Interpreta el JSON que genera un asistente de IA. Usa nombres en vez de identificadores e
 * importes en unidades corrientes. No escribe nada: devuelve qué cambiaría y qué está mal.
 */

export interface AiData {
  accounts: Account[];
  creditCards: CreditCard[];
  categories: Category[];
  recurringExpenses: RecurringExpense[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: Goal[];
}

export interface AiState extends AiData {
  currency: CurrencyCode;
  today: string;
}

export interface AiChange {
  section: string;
  action: 'create' | 'update' | 'remove';
  title: string;
  detail: string;
  warning?: string;
}

export interface AiPlan {
  changes: AiChange[];
  problems: string[];
  /** Registros nuevos o modificados, completos. */
  put: AiData;
  removed: { recurringExpenses: string[]; budgets: string[]; goals: string[] };
}

export const ACCOUNT_TYPE_KEYS: readonly AccountType[] = [
  'bank', 'wallet', 'cash', 'savings', 'investment', 'credit',
];
export const AI_FORMAT_VERSION = 1;
const MAX_LENGTH = 500_000;
const SECTIONS = [
  'miFinanzas', 'remove', 'categories', 'accounts', 'recurring', 'transactions', 'budgets', 'goals',
];

type Fields = Record<string, unknown>;

/** Problema de un elemento. No impide revisar los demás. */
class ItemProblem extends Error {}

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Compara nombres sin distinguir mayúsculas, tildes ni espacios sobrantes. */
function toKey(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function findByName<T extends { name: string }>(items: readonly T[], name: string): T | undefined {
  return items.find((item) => toKey(item.name) === toKey(name));
}

/** Lee campos opcionales; `null` equivale a no indicarlo. */
class ItemReader {
  constructor(
    private readonly fields: Fields,
    allowed: readonly string[],
  ) {
    const unknown = Object.keys(fields).find((key) => !allowed.includes(key));
    if (unknown) {
      throw new ItemProblem(`el campo «${unknown}» no existe`);
    }
  }

  has(key: string): boolean {
    return this.fields[key] != null;
  }

  text(key: string): string | undefined {
    const value = this.fields[key];
    if (value == null) {
      return undefined;
    }
    if (typeof value !== 'string') {
      throw new ItemProblem(`«${key}» debe ser un texto`);
    }
    return value.trim();
  }

  number(key: string): number | undefined {
    const value = this.fields[key];
    if (value == null) {
      return undefined;
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new ItemProblem(`«${key}» debe ser un número sin comillas ni puntos de miles`);
    }
    return value;
  }

  money(key: string, currency: CurrencyCode): number | undefined {
    const value = this.number(key);
    if (value === undefined) {
      return undefined;
    }
    const { decimals } = CURRENCIES[currency];
    const text = Math.abs(value).toFixed(decimals);
    const minor = Number(text.replace('.', ''));
    if (Number(text) !== Math.abs(value) || !Number.isSafeInteger(minor)) {
      throw new ItemProblem(`«${key}» no es un importe válido en ${currency}`);
    }
    return value < 0 ? -minor : minor;
  }

  oneOf<T extends string>(key: string, options: readonly T[]): T | undefined {
    const value = this.text(key);
    if (value !== undefined && !options.includes(value as T)) {
      throw new ItemProblem(`«${key}» debe ser uno de: ${options.join(', ')}`);
    }
    return value as T | undefined;
  }

  flag(key: string): boolean | undefined {
    const value = this.fields[key];
    if (value != null && typeof value !== 'boolean') {
      throw new ItemProblem(`«${key}» debe ser true o false`);
    }
    return value ?? undefined;
  }

  month(key: string): string | undefined {
    const value = this.text(key);
    if (value !== undefined && !isIsoDate(`${value}-01`)) {
      throw new ItemProblem(`«${key}» debe tener la forma AAAA-MM`);
    }
    return value;
  }
}

function required<T>(value: T | undefined, key: string): T {
  if (value === undefined || value === '') {
    throw new ItemProblem(`falta «${key}»`);
  }
  return value;
}

function check(problem: string | null): void {
  if (problem) {
    throw new ItemProblem(problem.charAt(0).toLowerCase() + problem.slice(1).replace(/\.$/, ''));
  }
}

/** Extrae el JSON aunque venga dentro de un mensaje. Devuelve `null` si no lo hay. */
function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) {
    return null;
  }
  const json = text.slice(start, end + 1);
  // Algunos teclados y apps cambian las comillas al copiar.
  for (const candidate of [json, json.replace(/[“”]/g, '"')]) {
    try {
      return JSON.parse(candidate);
    } catch {
      // Se prueba la siguiente variante.
    }
  }
  return null;
}

export function planAiImport(text: string, state: AiState, now: string): AiPlan {
  return new Planner(state, now).run(text);
}

class Planner {
  private readonly changes: AiChange[] = [];
  private readonly problems: string[] = [];
  private readonly removed = {
    recurringExpenses: [] as string[], budgets: [] as string[], goals: [] as string[],
  };
  private readonly changed = new Set<string>();
  /** Copia de trabajo: cada elemento ve los cambios de los anteriores. */
  private readonly data: AiData;
  private readonly currency: CurrencyCode;
  private readonly today: string;
  /** Saldo final pedido por cuenta. Se resuelve al final, con los movimientos ya añadidos. */
  private readonly targets = new Map<string, number>();

  constructor(
    private readonly state: AiState,
    private readonly now: string,
  ) {
    const { currency, today, ...data } = state;
    this.currency = currency;
    this.today = today;
    this.data = {
      accounts: [...data.accounts],
      creditCards: [...data.creditCards],
      categories: [...data.categories],
      recurringExpenses: [...data.recurringExpenses],
      transactions: [...data.transactions],
      budgets: [...data.budgets],
      goals: [...data.goals],
    };
  }

  run(text: string): AiPlan {
    const content = text.length <= MAX_LENGTH ? extractJson(text) : null;
    if (!isFields(content)) {
      return this.finish('No encontré datos válidos en el texto. Copia completo el bloque que generó la IA.');
    }
    if (content['app'] === 'mi-finanzas') {
      return this.finish('Esto es un respaldo. Restáuralo desde Configuración → Respaldo y datos.');
    }
    if (content['miFinanzas'] !== AI_FORMAT_VERSION) {
      return this.finish('El bloque no tiene el formato de la app. Copia de nuevo las instrucciones y pásalas a la IA.');
    }
    const unknown = Object.keys(content).filter((key) => !SECTIONS.includes(key));
    for (const key of unknown) {
      this.problems.push(`La sección «${key}» no existe.`);
    }

    this.remove(content['remove']);
    this.each(content, 'categories', 'Categoría', (item) => this.category(item));
    this.each(content, 'accounts', 'Cuenta', (item) => this.account(item));
    this.each(content, 'recurring', 'Gasto fijo', (item) => this.recurring(item));
    this.each(content, 'transactions', 'Movimiento', (item) => this.transaction(item));
    this.settleBalances();
    this.each(content, 'budgets', 'Presupuesto', (item) => this.budget(item));
    this.each(content, 'goals', 'Meta', (item) => this.goal(item));

    return this.finish(
      this.changes.length || this.problems.length ? null : 'No hay cambios: todo eso ya está en la app.',
    );
  }

  private finish(problem: string | null): AiPlan {
    if (problem) {
      this.problems.push(problem);
    }
    const pick = <T extends Entity>(items: readonly T[]) => items.filter(({ id }) => this.changed.has(id));
    return {
      changes: this.changes,
      problems: this.problems,
      removed: this.removed,
      put: {
        accounts: pick(this.data.accounts),
        creditCards: pick(this.data.creditCards),
        categories: pick(this.data.categories),
        recurringExpenses: pick(this.data.recurringExpenses),
        transactions: pick(this.data.transactions),
        budgets: pick(this.data.budgets),
        goals: pick(this.data.goals),
      },
    };
  }

  private each(content: Fields, key: string, label: string, read: (item: Fields) => void): void {
    const items = content[key] ?? [];
    if (!Array.isArray(items)) {
      this.problems.push(`«${key}» debe ser una lista.`);
      return;
    }
    items.forEach((item: unknown, index) => {
      const name = isFields(item) ? (item['name'] ?? item['category'] ?? item['description']) : null;
      const title = `${label} ${typeof name === 'string' && name ? `«${name}»` : index + 1}`;
      try {
        if (!isFields(item)) {
          throw new ItemProblem('no es un objeto');
        }
        read(item);
      } catch (error) {
        if (!(error instanceof ItemProblem)) {
          throw error;
        }
        this.problems.push(`${title}: ${error.message}.`);
      }
    });
  }

  /** Crea el registro o reemplaza `current`. Devuelve `null` si no cambia nada. */
  private put<T extends Entity>(items: T[], data: EntityData<T>, current?: T): T | null {
    const isSame =
      current && Object.entries(data).every(([key, value]) =>
        JSON.stringify(value) === JSON.stringify(current[key as keyof T]));
    if (isSame) {
      return null;
    }
    const entity = {
      ...current,
      ...data,
      id: current?.id ?? createId(),
      // Un milisegundo entre altas conserva el orden en que venían.
      createdAt: current?.createdAt ?? new Date(Date.parse(this.now) + this.changed.size).toISOString(),
      updatedAt: this.now,
    } as unknown as T;
    if (current) {
      items[items.indexOf(current)] = entity;
    } else {
      items.push(entity);
    }
    this.changed.add(entity.id);
    return entity;
  }

  private report(section: string, isNew: boolean, title: string, detail: string, warning?: string): void {
    this.changes.push({ section, action: isNew ? 'create' : 'update', title, detail, warning });
  }

  private remove(value: unknown): void {
    if (value == null) {
      return;
    }
    const drop = <T extends Entity>(
      key: string,
      section: string,
      items: T[],
      removed: string[],
      nameOf: (item: T) => string,
    ) => {
      const names = (value as Fields)[key] ?? [];
      if (!Array.isArray(names) || names.some((name) => typeof name !== 'string')) {
        this.problems.push(`«remove.${key}» debe ser una lista de nombres.`);
        return;
      }
      for (const name of names as string[]) {
        const index = items.findIndex((item) => toKey(nameOf(item)) === toKey(name));
        if (index >= 0) {
          const [item] = items.splice(index, 1);
          removed.push(item.id);
          this.changes.push({ section, action: 'remove', title: nameOf(item), detail: '' });
        }
      }
    };
    if (!isFields(value) || Object.keys(value).some((key) => !['goals', 'recurring', 'budgets'].includes(key))) {
      this.problems.push('«remove» solo admite goals, recurring y budgets.');
      return;
    }
    drop('goals', 'Metas', this.data.goals, this.removed.goals, ({ name }) => name);
    drop('recurring', 'Gastos fijos', this.data.recurringExpenses, this.removed.recurringExpenses, ({ name }) => name);
    const month = toMonthKey(this.today);
    const categoryName = (item: Budget) =>
      item.month === month ? (this.data.categories.find(({ id }) => id === item.categoryId)?.name ?? '') : '';
    drop('budgets', 'Presupuestos', this.data.budgets, this.removed.budgets, categoryName);
  }

  private findAccount(name: string): Account {
    const account = findByName(this.data.accounts, name);
    if (!account) {
      throw new ItemProblem(`la cuenta «${name}» no existe`);
    }
    if (!account.isActive) {
      throw new ItemProblem(`la cuenta «${name}» está desactivada`);
    }
    return account;
  }

  private findCategory(name: string, kind: CategoryKind): Category {
    const category = findByName(this.data.categories.filter((item) => item.kind === kind), name);
    if (!category) {
      const label = kind === 'expense' ? 'gastos' : 'ingresos';
      throw new ItemProblem(`la categoría de ${label} «${name}» no existe`);
    }
    return category;
  }

  private category(item: Fields): void {
    const reader = new ItemReader(item, ['name', 'kind']);
    const name = required(reader.text('name'), 'name');
    const kind = required(reader.oneOf<CategoryKind>('kind', ['income', 'expense']), 'kind');
    if (findByName(this.data.categories.filter((category) => category.kind === kind), name)) {
      return;
    }
    const data: EntityData<Category> = {
      name, kind, icon: 'ellipsis-horizontal-outline', color: '#64748b', isActive: true,
    };
    check(validateCategory(data, this.data.categories, null));
    this.put(this.data.categories, data);
    this.report('Categorías', true, name, kind === 'expense' ? 'Categoría de gastos' : 'Categoría de ingresos');
  }

  private account(item: Fields): void {
    const reader = new ItemReader(item, [
      'name', 'newName', 'type', 'currency', 'balance', 'debt', 'creditLimit', 'statementDay',
      'paymentDay', 'active',
    ]);
    const name = required(reader.text('name'), 'name');
    const current = findByName(this.data.accounts, name);
    const type = required(reader.oneOf('type', ACCOUNT_TYPE_KEYS) ?? current?.type, 'type');
    const currency =
      reader.oneOf('currency', Object.keys(CURRENCIES) as CurrencyCode[]) ?? current?.currency ?? this.currency;
    const isCredit = type === 'credit';
    if (reader.has(isCredit ? 'balance' : 'debt')) {
      throw new ItemProblem(
        isCredit ? 'en una tarjeta se usa «debt», no «balance»' : '«debt» solo aplica a cuentas de tipo credit',
      );
    }
    const debt = reader.money('debt', currency);
    if (debt !== undefined && debt < 0) {
      throw new ItemProblem('«debt» se escribe en positivo');
    }
    const target = isCredit && debt !== undefined ? 0 - debt : reader.money('balance', currency);
    if (!current) {
      required(target, isCredit ? 'debt' : 'balance');
    }

    const data: EntityData<Account> = {
      name: reader.text('newName') || (current?.name ?? name),
      type,
      currency,
      initialBalance: current?.initialBalance ?? 0,
      isActive: reader.flag('active') ?? current?.isActive ?? true,
    };
    const hasTransactions = this.state.transactions.some(
      (move) => move.accountId === current?.id || (move.type === 'transfer' && move.toAccountId === current?.id),
    );
    check(validateAccount(data, { accounts: this.data.accounts, current: current ?? null, hasTransactions }));

    const card = this.data.creditCards.find(({ accountId }) => accountId === current?.id);
    const details = isCredit
      ? {
          creditLimit: required(reader.money('creditLimit', currency) ?? card?.creditLimit, 'creditLimit'),
          statementDay: required(reader.number('statementDay') ?? card?.statementDay, 'statementDay'),
          paymentDueDay: required(reader.number('paymentDay') ?? card?.paymentDueDay, 'paymentDay'),
        }
      : null;
    if (details) {
      check(validateCreditCard(details));
    }

    const saved = this.put(this.data.accounts, data, current);
    const accountId = (saved ?? current!).id;
    const savedCard = details && this.put(this.data.creditCards, { ...details, accountId }, card);
    if (target !== undefined) {
      this.targets.set(accountId, target);
    }
    if (saved || savedCard) {
      const parts = [
        current && data.name !== current.name ? `Antes «${current.name}»` : '',
        current && data.isActive !== current.isActive ? (data.isActive ? 'Se activa' : 'Se desactiva') : '',
        !current && target !== undefined
          ? `${isCredit ? 'Debes' : 'Saldo'} ${formatMoney(Math.abs(target), currency)}`
          : '',
        savedCard
          ? `Cupo ${formatMoney(savedCard.creditLimit, currency)} · corte ${savedCard.statementDay} · pago ${savedCard.paymentDueDay}`
          : '',
      ];
      this.report('Cuentas', !current, data.name, parts.filter(Boolean).join(' · ') || 'Se actualiza');
    }
  }

  /** Ajusta el saldo inicial para que el actual coincida con el que indicó el usuario. */
  private settleBalances(): void {
    const balances = computeBalances(this.data.accounts, this.data.transactions);
    for (const [accountId, target] of this.targets) {
      const account = this.data.accounts.find(({ id }) => id === accountId)!;
      const balance = balances.get(accountId)!;
      if (balance === target) {
        continue;
      }
      const { id, createdAt, updatedAt, ...data } = account;
      this.put<Account>(
        this.data.accounts,
        { ...data, initialBalance: account.initialBalance + target - balance },
        account,
      );
      if (this.state.accounts.some((item) => item.id === accountId)) {
        const isCredit = account.type === 'credit';
        const show = (value: number) => formatMoney(isCredit ? 0 - value : value, account.currency);
        this.report('Cuentas', false, account.name, `${isCredit ? 'Deuda' : 'Saldo'}: ${show(balance)} → ${show(target)}`);
      }
    }
  }

  private recurring(item: Fields): void {
    const reader = new ItemReader(item, ['name', 'newName', 'amount', 'category', 'account', 'day', 'active']);
    const name = required(reader.text('name'), 'name');
    const current = findByName(this.data.recurringExpenses, name);
    const categoryName = reader.text('category');
    const accountName = reader.text('account');
    const accountId = accountName ? this.findAccount(accountName).id : current?.accountId;
    const account = this.data.accounts.find(({ id }) => id === required(accountId, 'account'))!;
    const data: EntityData<RecurringExpense> = {
      name: reader.text('newName') || (current?.name ?? name),
      amount: required(reader.money('amount', account.currency) ?? current?.amount, 'amount'),
      categoryId: required(
        categoryName ? this.findCategory(categoryName, 'expense').id : current?.categoryId,
        'category',
      ),
      accountId: account.id,
      dueDay: required(reader.number('day') ?? current?.dueDay, 'day'),
      isActive: reader.flag('active') ?? current?.isActive ?? true,
    };
    const { accounts, categories, recurringExpenses } = this.data;
    check(validateRecurring(data, { accounts, categories, recurring: recurringExpenses }, current?.id));
    if (this.put(recurringExpenses, data, current)) {
      const amount = formatMoney(data.amount, account.currency);
      const detail = `${amount} el día ${data.dueDay} · ${account.name}${data.isActive ? '' : ' · desactivado'}`;
      this.report('Gastos fijos', !current, data.name, detail);
    }
  }

  private transaction(item: Fields): void {
    const reader = new ItemReader(item, [
      'type', 'amount', 'account', 'category', 'toAccount', 'toAmount', 'date', 'description',
      'recurring', 'month',
    ]);
    const recurringName = reader.text('recurring');
    const fixed = recurringName ? findByName(this.data.recurringExpenses, recurringName) : undefined;
    if (recurringName && !fixed) {
      throw new ItemProblem(`el gasto fijo «${recurringName}» no existe`);
    }
    const type = required(
      reader.oneOf<TransactionType>('type', ['expense', 'income', 'transfer']) ?? (fixed ? 'expense' : undefined),
      'type',
    );
    if (fixed && type !== 'expense') {
      throw new ItemProblem('el pago de un gasto fijo debe ser de tipo expense');
    }
    const accountName = reader.text('account');
    const account = accountName
      ? this.findAccount(accountName)
      : this.data.accounts.find(({ id }) => id === required(fixed?.accountId, 'account'))!;
    const base = {
      amount: required(reader.money('amount', account.currency) ?? fixed?.amount, 'amount'),
      accountId: account.id,
      description: reader.text('description') ?? fixed?.name ?? '',
      date: reader.text('date') ?? this.today,
    };

    let data: EntityData<Transaction>;
    let title: string;
    let detail = account.name;
    if (type === 'transfer') {
      const target = this.findAccount(required(reader.text('toAccount'), 'toAccount'));
      const toAmount = reader.money('toAmount', target.currency);
      data = {
        ...base,
        type,
        toAccountId: target.id,
        toAmount: target.currency === account.currency ? (toAmount ?? base.amount) : required(toAmount, 'toAmount'),
      };
      title = target.type === 'credit' ? 'Pago de tarjeta' : 'Transferencia';
      detail = `${account.name} → ${target.name}`;
    } else {
      const categoryName = reader.text('category');
      const categoryId = categoryName ? this.findCategory(categoryName, type).id : fixed?.categoryId;
      data = { ...base, type, categoryId: required(categoryId, 'category') };
      title = this.data.categories.find(({ id }) => id === categoryId)!.name;
      if (fixed && data.type === 'expense') {
        const month = reader.month('month') ?? toMonthKey(base.date);
        if (findPayment(this.data.transactions, fixed.id, month)) {
          throw new ItemProblem(`«${fixed.name}» ya está pagado en ${formatMonth(month).toLowerCase()}`);
        }
        data = { ...data, recurringId: fixed.id, recurringMonth: month };
      }
    }
    const { accounts, categories, transactions } = this.data;
    check(validateTransaction(data, { accounts, categories, today: this.today }));

    const isRepeated = transactions.some(
      (other) =>
        other.type === data.type && other.date === data.date && other.amount === data.amount &&
        other.accountId === data.accountId &&
        (other.type === 'transfer' || data.type === 'transfer' || other.categoryId === data.categoryId),
    );
    this.put(transactions, data);
    const sign = type === 'expense' ? '-' : type === 'income' ? '+' : '';
    this.report(
      'Movimientos',
      true,
      `${data.description || title}: ${sign}${formatMoney(data.amount, account.currency)}`,
      `${formatShortDate(data.date)} · ${data.description ? `${title} · ` : ''}${detail}`,
      isRepeated ? 'Ya hay un movimiento igual ese día. Podría estar repetido.' : undefined,
    );
  }

  private budget(item: Fields): void {
    const reader = new ItemReader(item, ['category', 'amount', 'month']);
    const category = this.findCategory(required(reader.text('category'), 'category'), 'expense');
    const month = reader.month('month') ?? toMonthKey(this.today);
    const amount = required(reader.money('amount', this.currency), 'amount');
    const current = this.data.budgets.find(
      (budget) => budget.categoryId === category.id && budget.month === month,
    );
    const data = { categoryId: category.id, month, amount };
    check(validateBudget(data, this.data.budgets, this.data.categories, current?.id));
    if (this.put(this.data.budgets, data, current)) {
      const before = current ? `${formatMoney(current.amount, this.currency)} → ` : '';
      this.report(
        'Presupuestos', !current, category.name,
        `${before}${formatMoney(amount, this.currency)} · ${formatMonth(month).toLowerCase()}`,
      );
    }
  }

  private goal(item: Fields): void {
    const reader = new ItemReader(item, ['name', 'newName', 'description', 'deadline', 'status', 'indicators']);
    const name = required(reader.text('name'), 'name');
    const current = findByName(this.data.goals, name);
    const indicators = item['indicators'] ?? undefined;
    if (indicators !== undefined && !Array.isArray(indicators)) {
      throw new ItemProblem('«indicators» debe ser una lista');
    }
    const data: EntityData<Goal> = {
      name: reader.text('newName') || (current?.name ?? name),
      description: reader.text('description') ?? current?.description ?? '',
      icon: current?.icon ?? 'flag-outline',
      deadline: required(reader.text('deadline') ?? current?.deadline, 'deadline'),
      status: reader.oneOf<GoalStatus>('status', ['active', 'paused', 'completed']) ?? current?.status ?? 'active',
      indicators: required(
        indicators?.map((value: unknown) => this.indicator(value, current)) ?? current?.indicators,
        'indicators',
      ),
      sortOrder: current?.sortOrder ?? Math.max(-1, ...this.data.goals.map((goal) => goal.sortOrder)) + 1,
    };
    check(validateGoal(data));
    if (!this.put(this.data.goals, data, current)) {
      return;
    }
    const show = ({ kind, current: value, target }: GoalIndicator) =>
      kind === 'money'
        ? `${formatMoney(value, this.currency)} de ${formatMoney(target, this.currency)}`
        : `${value} de ${target}${kind === 'percentage' ? ' %' : ''}`;
    const parts = data.indicators.map((indicator) => `${indicator.label}: ${show(indicator)}`);
    if (current && data.name !== current.name) {
      parts.unshift(`Antes «${current.name}»`);
    }
    if (data.status !== (current?.status ?? 'active')) {
      parts.unshift({ active: 'Se reactiva', paused: 'En pausa', completed: 'Completada' }[data.status]);
    }
    parts.push(`hasta el ${formatShortDate(data.deadline)} ${data.deadline.slice(0, 4)}`);
    this.report('Metas', !current, data.name, parts.join(' · '));
  }

  private indicator(value: unknown, goal?: Goal): GoalIndicator {
    if (!isFields(value)) {
      throw new ItemProblem('hay un indicador que no es un objeto');
    }
    const reader = new ItemReader(value, ['label', 'kind', 'current', 'target']);
    const label = required(reader.text('label'), 'label');
    const known = goal?.indicators.find((item) => toKey(item.label) === toKey(label));
    const kind = required(
      reader.oneOf<GoalIndicatorKind>('kind', ['percentage', 'money', 'count']) ?? known?.kind,
      'kind',
    );
    const previous = known?.kind === kind ? known : undefined;
    const read = (key: string) => (kind === 'money' ? reader.money(key, this.currency) : reader.number(key));
    return {
      id: known?.id ?? createId(),
      label,
      kind,
      current: read('current') ?? previous?.current ?? 0,
      target: required(read('target') ?? previous?.target ?? (kind === 'percentage' ? 100 : undefined), 'target'),
    };
  }
}
