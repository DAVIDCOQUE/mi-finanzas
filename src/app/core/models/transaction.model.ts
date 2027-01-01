import { Entity } from './entity.model';

export type TransactionType = 'income' | 'expense' | 'transfer';

interface TransactionBase extends Entity {
  type: TransactionType;
  /** Importe positivo en unidades mínimas de la moneda de `accountId`. */
  amount: number;
  accountId: string;
  description: string;
  /** Fecha local `YYYY-MM-DD`. */
  date: string;
}

export interface IncomeTransaction extends TransactionBase {
  type: 'income';
  categoryId: string;
}

export interface ExpenseTransaction extends TransactionBase {
  type: 'expense';
  categoryId: string;
  /** Gasto fijo que paga, junto con el mes `YYYY-MM` al que corresponde. */
  recurringId?: string;
  recurringMonth?: string;
  /** Cuotas sin interés de una compra con tarjeta. */
  installments?: number;
}

/** Incluye el pago de tarjeta: una transferencia cuyo destino es una cuenta `credit`. */
export interface TransferTransaction extends TransactionBase {
  type: 'transfer';
  toAccountId: string;
  /** Importe recibido en la moneda de destino. Igual a `amount` si ambas monedas coinciden. */
  toAmount: number;
}

export type Transaction = IncomeTransaction | ExpenseTransaction | TransferTransaction;
