import { addMonths, daysBetween, formatDay, formatMonth, formatShortDate, isIsoDate, nextMonthDay, toIsoDate, toMonthKey } from './date';

describe('date', () => {
  it('usa el día local, también a última hora de la noche', () => {
    expect(toIsoDate(new Date(2027, 0, 31, 23, 59))).toBe('2027-01-31');
    expect(toIsoDate(new Date(2027, 0, 31, 0, 0))).toBe('2027-01-31');
  });

  it('valida fechas reales', () => {
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2027-13-01')).toBe(false);
    expect(isIsoDate('27-1-1')).toBe(false);
  });

  it('obtiene el mes', () => {
    expect(toMonthKey('2027-03-15')).toBe('2027-03');
  });

  it('avanza y retrocede meses entre años', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });

  it('describe meses y días en español', () => {
    expect(formatMonth('2027-01')).toBe('Enero de 2027');
    expect(formatDay('2027-01-01', '2027-01-01')).toBe('Hoy');
    expect(formatDay('2026-12-31', '2027-01-01')).toBe('Ayer');
    expect(formatDay('2026-12-25', '2027-01-01')).toMatch(/^Viernes, 25 de diciembre$/);
  });

  it.each([
    [15, '2027-01-10', '2027-01-15'],
    [15, '2027-01-15', '2027-01-15'],
    [15, '2027-01-16', '2027-02-15'],
    [31, '2027-02-10', '2027-02-28'],
    [30, '2028-02-10', '2028-02-29'],
    [5, '2026-12-28', '2027-01-05'],
  ])('próximo día %i desde %s', (day, today, expected) => {
    expect(nextMonthDay(day, today)).toBe(expected);
  });

  it('cuenta días y abrevia fechas', () => {
    expect(daysBetween('2026-12-28', '2027-01-05')).toBe(8);
    expect(formatShortDate('2027-01-05')).toBe('5 ene');
  });
});
