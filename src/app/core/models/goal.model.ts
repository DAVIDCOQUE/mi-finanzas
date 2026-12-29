import { Entity } from './entity.model';

export type GoalStatus = 'active' | 'completed' | 'paused';
export type GoalIndicatorKind = 'percentage' | 'money' | 'count';

export interface GoalIndicator {
  id: string;
  label: string;
  kind: GoalIndicatorKind;
  /** En `money`, unidades mínimas de la moneda principal. */
  current: number;
  /** En `money`, unidades mínimas de la moneda principal. */
  target: number;
}

export interface Goal extends Entity {
  name: string;
  description: string;
  icon: string;
  /** Color `#rrggbb` elegido. Sin él, el aspecto se propone según el nombre. */
  color?: string;
  /** Fecha local `YYYY-MM-DD`. */
  deadline: string;
  status: GoalStatus;
  indicators: GoalIndicator[];
  sortOrder: number;
}
