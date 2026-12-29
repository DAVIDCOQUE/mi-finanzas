import { Injectable, inject } from '@angular/core';
import { RecurringExpense } from '../../models';
import { AppDatabase } from '../app-database';
import { BaseRepository } from '../base.repository';

@Injectable({ providedIn: 'root' })
export class RecurringExpenseRepository extends BaseRepository<RecurringExpense> {
  protected readonly table = inject(AppDatabase).recurringExpenses;

  countBy(field: 'accountId' | 'categoryId', id: string): Promise<number> {
    return this.table.filter((item) => item[field] === id).count();
  }
}
