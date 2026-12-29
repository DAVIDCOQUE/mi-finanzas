import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { AccountRepository } from '../database/repositories/account.repository';
import { CategoryRepository } from '../database/repositories/category.repository';
import { TransactionRepository } from '../database/repositories/transaction.repository';
import { AppError } from '../errors/app-error';
import { EntityData, Transaction } from '../models';
import { todayIso } from '../utils/date';
import { validateTransaction } from '../utils/rules';

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private readonly db = inject(AppDatabase);
  private readonly accounts = inject(AccountRepository);
  private readonly categories = inject(CategoryRepository);
  private readonly transactions = inject(TransactionRepository);

  /** Registra el movimiento, o lo reemplaza si se indica `id`. */
  save(data: EntityData<Transaction>, id?: string): Promise<Transaction> {
    const { accounts, categories, transactions } = this.db;
    return this.db.transaction('rw', accounts, categories, transactions, async () => {
      const problem = validateTransaction(data, {
        accounts: await this.accounts.findAll(),
        categories: await this.categories.findAll(),
        today: todayIso(),
      });
      if (problem) {
        throw new AppError(problem);
      }
      const clean = { ...data, description: data.description.trim() };
      return id ? this.transactions.replace(id, clean) : this.transactions.create(clean);
    });
  }

  remove(id: string): Promise<void> {
    return this.transactions.remove(id);
  }
}
