import { Goal, GoalIndicator } from '../models';
import { getGoalProgress, validateGoal } from './goals';

const indicator = (data: Partial<GoalIndicator>): GoalIndicator => ({
  id: 'i', label: 'Semanas', kind: 'count', current: 0, target: 40, ...data,
});
const goal = (indicators: GoalIndicator[], data: object = {}) =>
  ({ name: 'Meta', description: '', deadline: '2027-12-31', indicators, ...data }) as Goal;

describe('metas', () => {
  it('promedia los indicadores sin que uno compense a otro', () => {
    expect(getGoalProgress(goal([indicator({ current: 10 })]))).toBe(0.25);
    expect(getGoalProgress(goal([indicator({ current: 80 }), indicator({})]))).toBe(0.5);
  });

  it.each([
    ['sin nombre', goal([indicator({})], { name: ' ' }), 'nombre'],
    ['fecha imposible', goal([indicator({})], { deadline: '2027-02-30' }), 'fecha'],
    ['sin indicadores', goal([]), 'al menos un indicador'],
    ['indicador sin nombre', goal([indicator({ label: ' ' })]), 'cada indicador'],
    ['objetivo cero', goal([indicator({ target: 0 })]), 'mayor que cero'],
    ['avance negativo', goal([indicator({ current: -1 })]), 'avance'],
    ['porcentaje excesivo', goal([indicator({ kind: 'percentage', target: 100, current: 101 })]), '100 %'],
  ])('rechaza una meta %s', (_name, data, message) => {
    expect(validateGoal(data)).toContain(message);
  });

  it('acepta una meta válida', () => {
    expect(validateGoal(goal([indicator({ current: 41 })]))).toBeNull();
  });
});
