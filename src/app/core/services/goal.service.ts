import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { GoalRepository } from '../database/repositories/goal.repository';
import { AppError } from '../errors/app-error';
import { EntityData, Goal } from '../models';
import { advanceIndicator, validateGoal } from '../utils/goals';

@Injectable({ providedIn: 'root' })
export class GoalService {
  private readonly db = inject(AppDatabase);
  private readonly goals = inject(GoalRepository);

  /** Crea la meta al final de la lista, o la reemplaza en su sitio si se indica `id`. */
  save(data: Omit<EntityData<Goal>, 'sortOrder'>, id?: string): Promise<Goal> {
    return this.db.transaction('rw', this.db.goals, async () => {
      const goals = await this.goals.findAll();
      const sortOrder =
        goals.find((goal) => goal.id === id)?.sortOrder ??
        Math.max(-1, ...goals.map((goal) => goal.sortOrder)) + 1;
      const clean = {
        ...data,
        sortOrder,
        name: data.name.trim(),
        description: data.description.trim(),
        indicators: data.indicators.map((item) => ({ ...item, label: item.label.trim() })),
      };
      const problem = validateGoal(clean);
      if (problem) {
        throw new AppError(problem);
      }
      return id ? this.goals.replace(id, clean) : this.goals.create(clean);
    });
  }

  /** Suma `delta` al avance de un indicador, o lo resta si es negativo. Devuelve la meta guardada. */
  advance(id: string, indicatorId: string, delta: number): Promise<Goal> {
    return this.db.transaction('rw', this.db.goals, async () => {
      const goal = await this.goals.findById(id);
      if (!goal) {
        throw new AppError('La meta ya no existe.');
      }
      const indicators = goal.indicators.map((item) =>
        item.id === indicatorId ? advanceIndicator(item, delta) : item,
      );
      const problem = validateGoal({ ...goal, indicators });
      if (problem) {
        throw new AppError(problem);
      }
      return this.goals.replace(id, { ...goal, indicators });
    });
  }

  remove(id: string): Promise<void> {
    return this.goals.remove(id);
  }
}
