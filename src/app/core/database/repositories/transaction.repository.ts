import { Injectable, inject } from '@angular/core';
import { Transaction } from '../../models';
import { AppDatabase } from '../app-database';
import { BaseRepository } from '../base.repository';

@Injectable({ providedIn: 'root' })
export class TransactionRepository extends BaseRepository<Transaction> {
  protected readonly table = inject(AppDatabase).transactions;

  countByCategory(categoryId: string): Promise<number> {
    return this.table.where('categoryId').equals(categoryId).count();
  }

  /** Movimientos en los que la cuenta es origen o destino. */
  countByAccount(accountId: string): Promise<number> {
    return this.table.where('accountId').equals(accountId).or('toAccountId').equals(accountId).count();
  }
}
