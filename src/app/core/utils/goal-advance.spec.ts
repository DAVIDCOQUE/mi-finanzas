import { GoalIndicator, GoalIndicatorKind } from '../models';
import { advanceIndicator } from './goals';

describe('avance de un indicador', () => {
  it.each<[GoalIndicatorKind, number, number, number]>([
    ['count', 12, 1, 13],
    ['count', 0, -1, 0],
    ['percentage', 45, 5, 50],
    ['percentage', 98, 5, 100],
    ['percentage', 3, -5, 0],
    ['money', 50_000_00, 20_000_00, 70_000_00],
    ['money', 50_000_00, -80_000_00, 0],
  ])('%s: %i con %i queda en %i', (kind, current, delta, expected) => {
    const indicator: GoalIndicator = { id: 'i', label: 'Avance', kind, current, target: 100 };
    expect(advanceIndicator(indicator, delta).current).toBe(expected);
  });
});
