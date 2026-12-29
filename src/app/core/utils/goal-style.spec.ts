import { CATEGORY_ICONS } from '../icons';
import { getGoalStyle, suggestGoalStyle } from './goal-style';

describe('aspecto de las metas', () => {
  it.each([
    ['Curso de idiomas', 'language-outline'],
    ['Ahorrar más', 'cash-outline'],
    ['Hacer ejercicio', 'barbell-outline'],
    ['Aprender a invertir', 'stats-chart-outline'],
    ['Fondo de emergencia', 'shield-checkmark-outline'],
    ['Algo distinto', 'flag-outline'],
  ])('%s usa %s', (name, icon) => {
    expect(suggestGoalStyle(name).icon).toBe(icon);
    expect(CATEGORY_ICONS).toContain(icon);
  });

  it('respeta lo que eligió el usuario', () => {
    const chosen = { name: 'Leer más', icon: 'flag-outline', color: '#e5303f' };
    expect(getGoalStyle(chosen)).toEqual({ icon: 'flag-outline', color: '#e5303f' });
  });
});
