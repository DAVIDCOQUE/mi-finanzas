import { Injectable, inject } from '@angular/core';
import { Account } from '../../models';
import { AppDatabase } from '../app-database';
import { BaseRepository } from '../base.repository';

@Injectable({ providedIn: 'root' })
export class AccountRepository extends BaseRepository<Account> {
  protected readonly table = inject(AppDatabase).accounts;
}
