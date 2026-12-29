import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { BudgetRepository } from '../database/repositories/budget.repository';
import { CategoryRepository } from '../database/repositories/category.repository';
import { RecurringExpenseRepository } from '../database/repositories/recurring-expense.repository';
import { TransactionRepository } from '../database/repositories/transaction.repository';
import { AppError } from '../errors/app-error';
import { Category, EntityData } from '../models';
import { validateCategory } from '../utils/rules';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly db = inject(AppDatabase);
  private readonly categories = inject(CategoryRepository);
  private readonly transactions = inject(TransactionRepository);
  private readonly budgets = inject(BudgetRepository);
  private readonly recurring = inject(RecurringExpenseRepository);

  /** Crea la categoría, o la reemplaza si se indica `id`. */
  save(data: EntityData<Category>, id?: string): Promise<Category> {
    return this.db.transaction('rw', this.db.categories, async () => {
      const categories = await this.categories.findAll();
      const current = categories.find((category) => category.id === id) ?? null;
      const problem = validateCategory(data, categories, current);
      if (problem) {
        throw new AppError(problem);
      }
      const clean = { ...data, name: data.name.trim() };
      return id ? this.categories.replace(id, clean) : this.categories.create(clean);
    });
  }

  /** Solo se eliminan categorías sin movimientos. Sus presupuestos se eliminan con ellas. */
  remove(id: string): Promise<void> {
    const { categories, transactions, budgets, recurringExpenses } = this.db;
    return this.db.transaction('rw', categories, transactions, budgets, recurringExpenses, async () => {
      if ((await this.transactions.countByCategory(id)) > 0) {
        throw new AppError('La categoría tiene movimientos. Desactívala para conservar el historial.');
      }
      if ((await this.recurring.countBy('categoryId', id)) > 0) {
        throw new AppError('La categoría tiene gastos fijos. Cámbiales la categoría antes de eliminarla.');
      }
      await this.budgets.removeByCategory(id);
      await this.categories.remove(id);
    });
  }
}
