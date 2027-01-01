import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { SETTINGS_ID } from '../models';
import { BackupData, serializeBackup } from '../utils/backup';
import { toCsv } from '../utils/csv';
import { SettingsService } from './settings.service';

@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly db = inject(AppDatabase);
  private readonly settings = inject(SettingsService);

  /** Copia completa de la base en JSON, leída en una sola transacción. */
  async exportJson(): Promise<string> {
    const exportedAt = new Date().toISOString();
    const data = await this.db.transaction('r', this.db.tables, async (): Promise<BackupData> => {
      const settings = await this.db.settings.get(SETTINGS_ID);
      return {
        accounts: await this.db.accounts.toArray(),
        creditCards: await this.db.creditCards.toArray(),
        transactions: await this.db.transactions.toArray(),
        categories: await this.db.categories.toArray(),
        budgets: await this.db.budgets.toArray(),
        goals: await this.db.goals.toArray(),
        recurringExpenses: await this.db.recurringExpenses.toArray(),
        settings: { ...(settings ?? this.settings.current()), lastBackupAt: exportedAt },
      };
    });
    return serializeBackup({ exportedAt, data });
  }

  async exportCsv(): Promise<string> {
    const [transactions, accounts, categories] = await Promise.all([
      this.db.transactions.orderBy('date').toArray(),
      this.db.accounts.toArray(),
      this.db.categories.toArray(),
    ]);
    return toCsv(
      transactions,
      new Map(accounts.map((account) => [account.id, account])),
      new Map(categories.map((category) => [category.id, category])),
    );
  }

  /** Sustituye toda la base por un respaldo ya validado. Si algo falla, no cambia nada. */
  async restore(data: BackupData): Promise<void> {
    const { accounts, creditCards, transactions, categories, budgets, goals, recurringExpenses, settings } =
      this.db;
    await this.db.transaction('rw', this.db.tables, async () => {
      await this.clearTables();
      await accounts.bulkAdd(data.accounts);
      await creditCards.bulkAdd(data.creditCards);
      await transactions.bulkAdd(data.transactions);
      await categories.bulkAdd(data.categories);
      await budgets.bulkAdd(data.budgets);
      await goals.bulkAdd(data.goals);
      await recurringExpenses.bulkAdd(data.recurringExpenses);
      await settings.add(data.settings);
    });
    await this.settings.load();
  }

  /**
   * Borra los movimientos y deja las cuentas en cero, como recién creadas.
   * Conserva cuentas, tarjetas, categorías, gastos fijos, presupuestos y metas.
   */
  async startOver(): Promise<void> {
    const { accounts, transactions } = this.db;
    await this.db.transaction('rw', accounts, transactions, async () => {
      await transactions.clear();
      const now = Date.now();
      const sorted = (await accounts.toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      await accounts.bulkPut(
        sorted.map((account, index) => {
          // Las cuotas de la deuda inicial cuentan desde la creación. Un milisegundo conserva el orden.
          const createdAt = new Date(now + index).toISOString();
          return { ...account, initialBalance: 0, createdAt, updatedAt: createdAt };
        }),
      );
    });
  }

  /** Borra todo y deja la app como recién instalada. */
  async reset(): Promise<void> {
    await this.db.transaction('rw', this.db.tables, async () => {
      await this.clearTables();
      await this.db.addDefaults();
    });
    await this.settings.load();
  }

  private async clearTables(): Promise<void> {
    for (const table of this.db.tables) {
      await table.clear();
    }
  }
}
