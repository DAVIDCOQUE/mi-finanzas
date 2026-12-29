import { Injectable, inject } from '@angular/core';
import { Budget } from '../../models';
import { AppDatabase } from '../app-database';
import { BaseRepository } from '../base.repository';

@Injectable({ providedIn: 'root' })
export class BudgetRepository extends BaseRepository<Budget> {
  protected readonly table = inject(AppDatabase).budgets;

  findByMonth(month: string): Promise<Budget[]> {
    return this.table.where('month').equals(month).toArray();
  }

  async removeByCategory(categoryId: string): Promise<void> {
    await this.table.filter((budget) => budget.categoryId === categoryId).delete();
  }
}
