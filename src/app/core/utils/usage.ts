import { Transaction } from '../models';

/** Los usos recientes bastan para ordenar y reflejan los hábitos actuales. */
const RECENT_COUNT = 200;

/** Usos por categoría en los movimientos más recientes. Espera la lista del más nuevo al más antiguo. */
export function countCategoryUse(transactions: readonly Transaction[]): Map<string, number> {
  const uses = new Map<string, number>();
  for (const transaction of transactions.slice(0, RECENT_COUNT)) {
    if (transaction.type !== 'transfer') {
      uses.set(transaction.categoryId, (uses.get(transaction.categoryId) ?? 0) + 1);
    }
  }
  return uses;
}
