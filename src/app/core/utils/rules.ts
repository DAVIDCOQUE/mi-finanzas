import {
  Account, Budget, Category, CreditCard, EntityData, RecurringExpense, Transaction,
} from '../models';
import { isIsoDate } from './date';

/*
 * Reglas compartidas por los formularios y los servicios.
 * Cada función devuelve el primer problema encontrado, o `null` si los datos son válidos.
 */

export interface TransactionContext {
  accounts: readonly Account[];
  categories: readonly Category[];
  today: string;
}

function isPositiveAmount(amount: number): boolean {
  return Number.isSafeInteger(amount) && amount > 0;
}

/** Alcanza para un préstamo a 30 años, que también se lleva como tarjeta. */
const MAX_INSTALLMENTS = 360;

function validateInstallments(installments = 1): string | null {
  return Number.isInteger(installments) && installments >= 1 && installments <= MAX_INSTALLMENTS
    ? null
    : `El número de cuotas debe estar entre 1 y ${MAX_INSTALLMENTS}.`;
}

export function validateTransaction(
  data: EntityData<Transaction>,
  { accounts, categories, today }: TransactionContext,
): string | null {
  if (!isPositiveAmount(data.amount)) {
    return 'Escribe un importe mayor que cero.';
  }
  const account = accounts.find(({ id }) => id === data.accountId);
  if (!account) {
    return data.type === 'transfer' ? 'Elige la cuenta de origen.' : 'Elige una cuenta.';
  }
  if (data.type === 'transfer') {
    const target = accounts.find(({ id }) => id === data.toAccountId);
    if (!target) {
      return 'Elige la cuenta de destino.';
    }
    if (target.id === account.id) {
      return 'El origen y el destino deben ser cuentas distintas.';
    }
    if (!isPositiveAmount(data.toAmount)) {
      return 'Escribe el importe que llega a la cuenta de destino.';
    }
    if (target.currency === account.currency && data.toAmount !== data.amount) {
      return 'El importe enviado y el recibido deben coincidir.';
    }
  } else {
    if (data.type === 'income' && account.type === 'credit') {
      return 'Para pagar una tarjeta registra una transferencia.';
    }
    if (!categories.some(({ id, kind }) => id === data.categoryId && kind === data.type)) {
      return 'Elige una categoría.';
    }
    const problem = data.type === 'expense' ? validateInstallments(data.installments) : null;
    if (problem) {
      return problem;
    }
  }
  if (!isIsoDate(data.date)) {
    return 'Elige una fecha válida.';
  }
  return data.date > today ? 'La fecha no puede ser futura.' : null;
}

export interface AccountContext {
  accounts: readonly Account[];
  /** Cuenta que se edita, o `null` si es nueva. */
  current: Account | null;
  hasTransactions: boolean;
}

export function validateAccount(
  data: EntityData<Account>,
  { accounts, current, hasTransactions }: AccountContext,
): string | null {
  const name = data.name.trim().toLocaleLowerCase('es');
  if (!name) {
    return 'Escribe un nombre.';
  }
  if (accounts.some((other) => other.id !== current?.id && other.name.toLocaleLowerCase('es') === name)) {
    return 'Ya existe una cuenta con ese nombre.';
  }
  if (!Number.isSafeInteger(data.initialBalance)) {
    return 'Escribe un saldo válido.';
  }
  if (current && (current.type === 'credit') !== (data.type === 'credit')) {
    return 'Una tarjeta de crédito no puede convertirse en otro tipo de cuenta, ni al revés.';
  }
  if (current && hasTransactions && current.currency !== data.currency) {
    return 'No se puede cambiar la moneda de una cuenta con movimientos.';
  }
  return null;
}

export type CreditCardDetails = Omit<EntityData<CreditCard>, 'accountId'>;

function isMonthDay(day: number): boolean {
  return Number.isInteger(day) && day >= 1 && day <= 31;
}

export function validateCreditCard(data: CreditCardDetails): string | null {
  if (!isPositiveAmount(data.creditLimit)) {
    return 'Escribe el cupo total de la tarjeta.';
  }
  if (!isMonthDay(data.statementDay)) {
    return 'El día de corte debe estar entre 1 y 31.';
  }
  if (!isMonthDay(data.paymentDueDay)) {
    return 'El día de pago debe estar entre 1 y 31.';
  }
  return validateInstallments(data.installments);
}

/** `current` es la categoría que se edita, o `null` si es nueva. */
export function validateCategory(
  data: EntityData<Category>,
  categories: readonly Category[],
  current: Category | null,
): string | null {
  const name = data.name.trim().toLocaleLowerCase('es');
  if (!name) {
    return 'Escribe un nombre.';
  }
  const isRepeated = categories.some(
    (other) =>
      other.id !== current?.id && other.kind === data.kind && other.name.toLocaleLowerCase('es') === name,
  );
  if (isRepeated) {
    return 'Ya existe una categoría con ese nombre.';
  }
  if (current && current.kind !== data.kind) {
    return 'Una categoría de gastos no puede pasar a ingresos, ni al revés.';
  }
  if (!data.icon) {
    return 'Elige un icono.';
  }
  return /^#[\da-f]{6}$/i.test(data.color) ? null : 'Elige un color.';
}

export function validateBudgetAmount(amount: number): string | null {
  return isPositiveAmount(amount) ? null : 'Escribe un importe mayor que cero.';
}

export function validateBudget(
  data: EntityData<Budget>,
  budgets: readonly Budget[],
  categories: readonly Category[],
  currentId?: string,
): string | null {
  if (!categories.some(({ id, kind }) => id === data.categoryId && kind === 'expense')) {
    return 'Elige una categoría.';
  }
  const problem = validateBudgetAmount(data.amount);
  if (problem) {
    return problem;
  }
  const isRepeated = budgets.some(
    ({ id, categoryId, month }) =>
      id !== currentId && categoryId === data.categoryId && month === data.month,
  );
  return isRepeated ? 'Esa categoría ya tiene presupuesto este mes.' : null;
}

export interface RecurringContext {
  accounts: readonly Account[];
  categories: readonly Category[];
  recurring: readonly RecurringExpense[];
}

export function validateRecurring(
  data: EntityData<RecurringExpense>,
  { accounts, categories, recurring }: RecurringContext,
  currentId?: string,
): string | null {
  const name = data.name.trim().toLocaleLowerCase('es');
  if (!name) {
    return 'Escribe un nombre.';
  }
  if (recurring.some((other) => other.id !== currentId && other.name.toLocaleLowerCase('es') === name)) {
    return 'Ya existe un gasto fijo con ese nombre.';
  }
  if (!isPositiveAmount(data.amount)) {
    return 'Escribe un importe mayor que cero.';
  }
  if (!accounts.some(({ id }) => id === data.accountId)) {
    return 'Elige una cuenta.';
  }
  if (!categories.some(({ id, kind }) => id === data.categoryId && kind === 'expense')) {
    return 'Elige una categoría.';
  }
  return isMonthDay(data.dueDay) ? null : 'El día de pago debe estar entre 1 y 31.';
}
