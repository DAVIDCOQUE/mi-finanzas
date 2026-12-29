import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { BudgetRepository } from '../database/repositories/budget.repository';
import { CategoryRepository } from '../database/repositories/category.repository';
import { AppError } from '../errors/app-error';
import { Budget, EntityData } from '../models';
import { validateBudget } from '../utils/rules';

@Injectable({ providedIn: 'root' })
export class BudgetService {
  private readonly db = inject(AppDatabase);
  private readonly budgets = inject(BudgetRepository);
  private readonly categories = inject(CategoryRepository);

  /** Crea el presupuesto, o lo reemplaza si se indica `id`. */
  save(data: EntityData<Budget>, id?: string): Promise<Budget> {
    return this.db.transaction('rw', this.db.budgets, this.db.categories, async () => {
      const problem = validateBudget(
        data,
        await this.budgets.findByMonth(data.month),
        await this.categories.findAll(),
        id,
      );
      if (problem) {
        throw new AppError(problem);
      }
      return id ? this.budgets.replace(id, data) : this.budgets.create(data);
    });
  }

  remove(id: string): Promise<void> {
    return this.budgets.remove(id);
  }

  /** Copia los presupuestos de otro mes, salvo los ya definidos y los de categorías inactivas. */
  copyMonth(from: string, to: string): Promise<void> {
    return this.db.transaction('rw', this.db.budgets, this.db.categories, async () => {
      const defined = new Set((await this.budgets.findByMonth(to)).map((budget) => budget.categoryId));
      const active = new Set(
        (await this.categories.findAll()).filter((c) => c.isActive).map((c) => c.id),
      );
      for (const { categoryId, amount } of await this.budgets.findByMonth(from)) {
        if (active.has(categoryId) && !defined.has(categoryId)) {
          await this.budgets.create({ categoryId, amount, month: to });
        }
      }
    });
  }
}
