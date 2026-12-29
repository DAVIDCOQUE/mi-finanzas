import { Entity } from './entity.model';

export type CategoryKind = 'income' | 'expense';

export interface Category extends Entity {
  name: string;
  kind: CategoryKind;
  /** Nombre de Ionicon registrado en `core/icons.ts`. */
  icon: string;
  /** Color hexadecimal `#rrggbb`. */
  color: string;
  isActive: boolean;
}
