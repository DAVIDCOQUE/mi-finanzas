import { formatMoney, groupAmountText, normalizeAmountText, parseAmount, toAmountText } from './money';

describe('parseAmount', () => {
  it.each([
    ['25000', 2_500_000],
    ['1.234.567,89', 123_456_789],
    ['0,1', 10],
    ['12,', 1200],
  ])('convierte %s a unidades mínimas', (text, expected) => {
    expect(parseAmount(text, 'COP')).toBe(expected);
  });

  it('respeta los decimales de cada moneda', () => {
    expect(parseAmount('1,000001', 'USDT')).toBe(1_000_001);
    expect(parseAmount('1,001', 'COP')).toBeNull();
  });

  it.each(['', 'abc', '-5', '1.23', '1,2,3', '1e5', '99999999999999999'])(
    'rechaza "%s"',
    (text) => {
      expect(parseAmount(text, 'COP')).toBeNull();
    },
  );
});

describe('formatMoney', () => {
  it('omite los decimales cuando son cero', () => {
    expect(formatMoney(123_000_000, 'COP')).toBe('$ 1.230.000');
    expect(formatMoney(0, 'COP')).toBe('$ 0');
  });

  it('muestra decimales y signo', () => {
    expect(formatMoney(-123_450, 'COP')).toBe('-$ 1.234,50');
    expect(formatMoney(5, 'USD')).toBe('US$ 0,05');
    expect(formatMoney(1_000_001, 'USDT')).toBe('USDT 1,000001');
  });
});

describe('texto de importes', () => {
  it.each([
    ['0025000', '25000'],
    ['1.234,567', '1234,56'],
    [',5', '0,5'],
    ['$ 12a3', '123'],
    ['12,', '12,'],
    ['99999999999999999', '9999999999999'],
  ])('normaliza "%s"', (text, expected) => {
    expect(normalizeAmountText(text, 'COP')).toBe(expected);
  });

  it('agrupa los miles sin tocar los decimales', () => {
    expect(groupAmountText('1234567,5')).toBe('1.234.567,5');
    expect(groupAmountText('')).toBe('');
  });

  it.each([0, 5, 1250, 2_500_000, 123_456_789])('recupera %s al editarlo', (minor) => {
    expect(parseAmount(toAmountText(minor, 'COP'), 'COP')).toBe(minor);
  });
});
