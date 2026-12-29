export type CurrencyCode = 'COP' | 'USD' | 'EUR' | 'USDT';

export interface CurrencyInfo {
  code: CurrencyCode;
  name: string;
  symbol: string;
  /** Decimales de la unidad mínima en la que se guardan los importes. */
  decimals: number;
}

export const CURRENCIES: Readonly<Record<CurrencyCode, CurrencyInfo>> = {
  COP: { code: 'COP', name: 'Peso colombiano', symbol: '$', decimals: 2 },
  USD: { code: 'USD', name: 'Dólar estadounidense', symbol: 'US$', decimals: 2 },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2 },
  USDT: { code: 'USDT', name: 'Tether', symbol: 'USDT', decimals: 6 },
};
