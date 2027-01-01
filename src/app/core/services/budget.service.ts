import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { BudgetRepository } from '../database/repositories/budget.repository';
import { CategoryRepository } from '../database/repositories/category.repository';
import { SettingsRepository } from '../database/repositories/settings.repository';
import { AppError } from '../errors/app-error';
import { Budget, EntityData } from '../models';
import { buildBudgetCategory } from '../utils/budgets';
import { validateBudget, validateCategory } from '../utils/rules';

@Injectable({ providedIn: 'root' })
export class BudgetService {
  private readonly db = inject(AppDatabase);
  private readonly budgets = inject(BudgetRepository);
  private readonly categories = inject(CategoryRepository);
  private readonly settings = inject(SettingsRepository);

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

  /** Crea el presupuesto y una categoría propia con ese nombre. */
  saveNamed(name: string, data: Omit<EntityData<Budget>, 'categoryId'>): Promise<Budget> {
    return this.db.transaction('rw', this.db.budgets, this.db.categories, async () => {
      const category = buildBudgetCategory(name);
      const problem = validateCategory(category, await this.categories.findAll(), null);
      if (problem) {
        throw new AppError(problem);
      }
      const { id } = await this.categories.create(category);
      return this.save({ ...data, categoryId: id });
    });
  }

  /**
   * Repite en `month` los presupuestos del último mes que los tenga.
   * Se hace una sola vez por mes, para no devolver los que se eliminen después.
   */
  startMonth(month: string): Promise<void> {
    const { budgets, categories, settings } = this.db;
    return this.db.transaction('rw', budgets, categories, settings, async () => {
      const { budgetsMonth: last } = await this.settings.get();
      if (last && last >= month) {
        return;
      }
      const months = (await this.budgets.findAll()).map((budget) => budget.month);
      const source = months.filter((m) => m < month && (!last || m >= last)).sort().at(-1);
      if (source && (last || !months.includes(month))) {
        await this.copyMonth(source, month);
      }
      await this.settings.update({ budgetsMonth: month });
    });
  }

  remove(id: string): Promise<void> {
    return this.budgets.remove(id);
  }

  /** Copia los presupuestos que se repiten, salvo los ya definidos y los de categorías inactivas. */
  copyMonth(from: string, to: string): Promise<void> {
    return this.db.transaction('rw', this.db.budgets, this.db.categories, async () => {
      const defined = new Set((await this.budgets.findByMonth(to)).map((budget) => budget.categoryId));
      const active = new Set(
        (await this.categories.findAll()).filter((c) => c.isActive).map((c) => c.id),
      );
      for (const { categoryId, amount, repeats } of await this.budgets.findByMonth(from)) {
        if (repeats !== false && active.has(categoryId) && !defined.has(categoryId)) {
          await this.budgets.create({ categoryId, amount, month: to });
        }
      }
    });
  }
}
