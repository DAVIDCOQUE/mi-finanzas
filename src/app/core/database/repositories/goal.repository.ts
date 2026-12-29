import { Injectable, inject } from '@angular/core';
import { Goal } from '../../models';
import { AppDatabase } from '../app-database';
import { BaseRepository } from '../base.repository';

@Injectable({ providedIn: 'root' })
export class GoalRepository extends BaseRepository<Goal> {
  protected readonly table = inject(AppDatabase).goals;

  override findAll(): Promise<Goal[]> {
    return this.table.orderBy('sortOrder').toArray();
  }
}
