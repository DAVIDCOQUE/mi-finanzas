import { Entity } from './entity.model';

/** Gasto que se repite cada mes. No mueve dinero hasta que se marca como pagado. */
export interface RecurringExpense extends Entity {
  name: string;
  /** Importe habitual en unidades mínimas de la moneda de `accountId`. */
  amount: number;
  categoryId: string;
  accountId: string;
  /** Día del mes (1-31). En meses más cortos aplica el último día. */
  dueDay: number;
  isActive: boolean;
}
