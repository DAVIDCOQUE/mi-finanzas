import { Injectable, inject } from '@angular/core';
import { Category } from '../../models';
import { AppDatabase } from '../app-database';
import { BaseRepository } from '../base.repository';

@Injectable({ providedIn: 'root' })
export class CategoryRepository extends BaseRepository<Category> {
  protected readonly table = inject(AppDatabase).categories;
}
