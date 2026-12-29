import { Injectable, inject } from '@angular/core';
import { CreditCard } from '../../models';
import { AppDatabase } from '../app-database';
import { BaseRepository } from '../base.repository';

@Injectable({ providedIn: 'root' })
export class CreditCardRepository extends BaseRepository<CreditCard> {
  protected readonly table = inject(AppDatabase).creditCards;

  findByAccount(accountId: string): Promise<CreditCard | undefined> {
    return this.table.where('accountId').equals(accountId).first();
  }
}
