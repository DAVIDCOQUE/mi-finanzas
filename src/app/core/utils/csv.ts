import { Account, Category, Transaction } from '../models';
import { toAmountText } from './money';

const TYPE_LABELS = { income: 'Ingreso', expense: 'Gasto', transfer: 'Transferencia' } as const;
const HEADER = [
  'Fecha', 'Tipo', 'Importe', 'Moneda', 'Cuenta', 'Categoría', 'Cuenta destino', 'Importe destino',
  'Moneda destino', 'Descripción',
];

function toCell(value: string): string {
  // Una hoja de cálculo ejecutaría como fórmula un texto que empiece así.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** CSV con `;`, coma decimal y BOM, el formato que Excel abre directamente en español. */
export function toCsv(
  transactions: readonly Transaction[],
  accounts: ReadonlyMap<string, Account>,
  categories: ReadonlyMap<string, Category>,
): string {
  const rows = transactions.map((transaction) => {
    const { date, type, amount, description } = transaction;
    const account = accounts.get(transaction.accountId);
    const target = type === 'transfer' ? accounts.get(transaction.toAccountId) : undefined;
    return [
      date,
      TYPE_LABELS[type],
      toAmountText(amount, account?.currency ?? 'COP'),
      account?.currency ?? '',
      account?.name ?? '',
      type === 'transfer' ? '' : (categories.get(transaction.categoryId)?.name ?? ''),
      target?.name ?? '',
      type === 'transfer' && target ? toAmountText(transaction.toAmount, target.currency) : '',
      target?.currency ?? '',
      description,
    ];
  });
  return `\uFEFF${[HEADER, ...rows].map((row) => row.map(toCell).join(';')).join('\r\n')}\r\n`;
}
