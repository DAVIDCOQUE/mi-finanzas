import { Entity } from './entity.model';

export interface Budget extends Entity {
  categoryId: string;
  /** Mes local `YYYY-MM`. */
  month: string;
  /** Importe asignado en unidades mínimas de la moneda principal. */
  amount: number;
  /** `false` si solo aplica a su mes. Sin él, se repite en los siguientes. */
  repeats?: boolean;
}
