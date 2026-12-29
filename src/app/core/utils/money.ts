import { CURRENCIES, CurrencyCode } from '../models';

/**
 * Convierte texto en formato colombiano (`1.234.567,89`) a unidades mínimas.
 * Opera sobre el texto para no introducir errores de coma flotante.
 * Devuelve `null` si no es un importe válido o excede los decimales de la moneda.
 */
export function parseAmount(text: string, currency: CurrencyCode): number | null {
  const match = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d*))?$/.exec(text.trim());
  if (!match) {
    return null;
  }
  const { decimals } = CURRENCIES[currency];
  const fraction = match[2] ?? '';
  if (fraction.length > decimals) {
    return null;
  }
  const minor = Number(match[1].replaceAll('.', '') + fraction.padEnd(decimals, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}

/** Formatea unidades mínimas. Los decimales solo aparecen cuando los hay. */
export function formatMoney(minor: number, currency: CurrencyCode): string {
  const { symbol, decimals } = CURRENCIES[currency];
  const digits = String(Math.abs(minor)).padStart(decimals + 1, '0');
  const integer = digits.slice(0, -decimals).replace(/\B(?=(\d{3})+$)/g, '.');
  const fraction = digits.slice(-decimals).replace(/0+$/, '');
  const decimalPart = fraction ? `,${fraction.padEnd(2, '0')}` : '';
  return `${minor < 0 ? '-' : ''}${symbol} ${integer}${decimalPart}`;
}

/** Límite de dígitos que mantiene cualquier importe dentro de los enteros seguros. */
const MAX_DIGITS = 15;

/** Limpia lo que escribe el usuario: solo dígitos y una coma, con los decimales de la moneda. */
export function normalizeAmountText(text: string, currency: CurrencyCode): string {
  const { decimals } = CURRENCIES[currency];
  const [integer, ...fractions] = text.replace(/[^\d,]/g, '').split(',');
  const whole = integer.replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITS - decimals);
  if (fractions.length === 0) {
    return whole;
  }
  return `${whole || '0'},${fractions.join('').slice(0, decimals)}`;
}

/** Añade separadores de miles a un texto normalizado. */
export function groupAmountText(text: string): string {
  const [integer, fraction] = text.split(',');
  const grouped = integer.replace(/\B(?=(\d{3})+$)/g, '.');
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
}

/** Inverso de `parseAmount`: texto normalizado para editar un importe guardado. */
export function toAmountText(minor: number, currency: CurrencyCode): string {
  const { decimals } = CURRENCIES[currency];
  const digits = String(Math.abs(minor)).padStart(decimals + 1, '0');
  const fraction = digits.slice(-decimals).replace(/0+$/, '');
  return digits.slice(0, -decimals) + (fraction ? `,${fraction.padEnd(2, '0')}` : '');
}
