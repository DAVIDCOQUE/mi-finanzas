import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { AppError } from '../errors/app-error';
import { AiPlan, AiState, planAiImport } from '../utils/ai-import';
import { buildAiPrompt } from '../utils/ai-prompt';
import { todayIso } from '../utils/date';
import { SettingsService } from './settings.service';

@Injectable({ providedIn: 'root' })
export class AiImportService {
  private readonly db = inject(AppDatabase);
  private readonly settings = inject(SettingsService);

  async getPrompt(includeAmounts: boolean): Promise<string> {
    return buildAiPrompt(await this.readState(), includeAmounts);
  }

  /** Calcula los cambios sin guardar nada. */
  async preview(text: string): Promise<AiPlan> {
    return planAiImport(text, await this.readState(), new Date().toISOString());
  }

  /** Guarda todo o nada. Devuelve una función que deja los datos como estaban. */
  apply(text: string): Promise<() => Promise<void>> {
    const {
      accounts, creditCards, categories, recurringExpenses, transactions, budgets, goals,
    } = this.db;
    const tables = [accounts, creditCards, categories, recurringExpenses, transactions, budgets, goals];
    return this.db.transaction('rw', tables, async () => {
      const before = await Promise.all(tables.map((table) => table.toArray()));
      // Se recalcula aquí por si los datos cambiaron desde la vista previa.
      const { problems, put, removed } = await this.preview(text);
      if (problems.length > 0) {
        throw new AppError(problems[0]);
      }
      await recurringExpenses.bulkDelete(removed.recurringExpenses);
      await budgets.bulkDelete(removed.budgets);
      await goals.bulkDelete(removed.goals);
      await accounts.bulkPut(put.accounts);
      await creditCards.bulkPut(put.creditCards);
      await categories.bulkPut(put.categories);
      await recurringExpenses.bulkPut(put.recurringExpenses);
      await transactions.bulkPut(put.transactions);
      await budgets.bulkPut(put.budgets);
      await goals.bulkPut(put.goals);

      return () =>
        this.db.transaction('rw', tables, async () => {
          for (const [index, table] of tables.entries()) {
            await table.clear();
            await (table.bulkAdd as (items: unknown[]) => Promise<unknown>).call(table, before[index]);
          }
        });
    });
  }

  private async readState(): Promise<AiState> {
    const { db } = this;
    const [accounts, creditCards, categories, recurringExpenses, transactions, budgets, goals] =
      await Promise.all([
        db.accounts.toArray(), db.creditCards.toArray(), db.categories.toArray(),
        db.recurringExpenses.toArray(), db.transactions.toArray(), db.budgets.toArray(),
        db.goals.orderBy('sortOrder').toArray(),
      ]);
    return {
      accounts, creditCards, categories, recurringExpenses, transactions, budgets, goals,
      currency: this.settings.mainCurrency(),
      today: todayIso(),
    };
  }
}
