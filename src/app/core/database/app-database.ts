import { Injectable } from '@angular/core';
import Dexie, { Table } from 'dexie';
import {
  Account, Budget, Category, CreditCard, Goal, RecurringExpense, Settings, Transaction,
} from '../models';
import { toVividColor } from '../utils/colors';
import { buildAddedCategories, buildDefaultCategories, buildDefaultGoals, buildDefaultSettings } from './seed-data';

export const DATABASE_NAME = 'mi-finanzas';

/**
 * Esquema de IndexedDB. Una versión publicada no se modifica:
 * todo cambio de esquema se añade como una nueva `version(n)`.
 */
@Injectable({ providedIn: 'root' })
export class AppDatabase extends Dexie {
  readonly accounts!: Table<Account, string>;
  readonly creditCards!: Table<CreditCard, string>;
  readonly transactions!: Table<Transaction, string>;
  readonly categories!: Table<Category, string>;
  readonly budgets!: Table<Budget, string>;
  readonly goals!: Table<Goal, string>;
  readonly recurringExpenses!: Table<RecurringExpense, string>;
  readonly settings!: Table<Settings, string>;

  constructor() {
    super(DATABASE_NAME);

    this.version(1).stores({
      accounts: 'id',
      creditCards: 'id, &accountId',
      transactions: 'id, date, accountId, toAccountId, categoryId',
      categories: 'id, kind',
      budgets: 'id, month, &[categoryId+month]',
      goals: 'id, sortOrder',
      settings: 'id',
    });

    this.version(2).stores({ recurringExpenses: 'id' });

    // Pasa a la paleta viva los colores ya guardados.
    this.version(3).stores({}).upgrade(async (tx) => {
      await tx.table<Category>('categories').toCollection().modify((item) => {
        item.color = toVividColor(item.color);
      });
      await tx.table<Goal>('goals').toCollection().modify((item) => {
        if (item.color) {
          item.color = toVividColor(item.color);
        }
      });
    });

    // Añade las categorías nuevas a las bases que ya existían.
    this.version(4).stores({}).upgrade(async (tx) => {
      const table = tx.table<Category>('categories');
      await table.bulkAdd(buildAddedCategories(await table.toArray(), new Date().toISOString()));
    });

    // Se ejecuta una sola vez, al crear la base. No incluye cuentas ni movimientos ficticios.
    this.on('populate', () => this.addDefaults());
  }

  /** Categorías, metas y ajustes iniciales. Debe llamarse dentro de una transacción de escritura. */
  async addDefaults(): Promise<void> {
    const now = new Date().toISOString();
    await this.categories.bulkAdd(buildDefaultCategories(now));
    await this.goals.bulkAdd(buildDefaultGoals(now));
    await this.settings.add(buildDefaultSettings(now));
  }
}
