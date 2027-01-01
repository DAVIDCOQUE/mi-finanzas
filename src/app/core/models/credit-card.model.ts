import { Entity } from './entity.model';

/** Datos propios de una tarjeta. Nombre, moneda y deuda provienen de su `Account`. */
export interface CreditCard extends Entity {
  accountId: string;
  /** Cupo total en unidades mínimas. */
  creditLimit: number;
  /** Día del mes (1-31). En meses más cortos aplica el último día. */
  statementDay: number;
  /** Día del mes (1-31). En meses más cortos aplica el último día. */
  paymentDueDay: number;
  /** Cuotas de la deuda inicial y de las compras que no indican las suyas. */
  installments?: number;
}
