import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { AccountRepository } from '../database/repositories/account.repository';
import { CreditCardRepository } from '../database/repositories/credit-card.repository';
import { RecurringExpenseRepository } from '../database/repositories/recurring-expense.repository';
import { TransactionRepository } from '../database/repositories/transaction.repository';
import { AppError } from '../errors/app-error';
import { Account, CreditCard, EntityData } from '../models';
import { CreditCardDetails, validateAccount, validateCreditCard } from '../utils/rules';

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly db = inject(AppDatabase);
  private readonly accounts = inject(AccountRepository);
  private readonly transactions = inject(TransactionRepository);
  private readonly creditCards = inject(CreditCardRepository);
  private readonly recurring = inject(RecurringExpenseRepository);

  /**
   * Crea la cuenta, o la reemplaza si se indica `id`.
   * `details` guarda los datos de la tarjeta; sin él se conservan los existentes.
   */
  save(data: EntityData<Account>, id?: string, details?: CreditCardDetails): Promise<Account> {
    const { accounts, transactions, creditCards } = this.db;
    return this.db.transaction('rw', accounts, transactions, creditCards, async () => {
      const accounts = await this.accounts.findAll();
      const current = accounts.find((account) => account.id === id) ?? null;
      const hasTransactions = !!id && (await this.transactions.countByAccount(id)) > 0;
      const problem =
        validateAccount(data, { accounts, current, hasTransactions }) ??
        (details ? validateCreditCard(details) : null);
      if (problem) {
        throw new AppError(problem);
      }
      const clean = { ...data, name: data.name.trim() };
      const account = await (id ? this.accounts.replace(id, clean) : this.accounts.create(clean));
      if (details && account.type === 'credit') {
        await this.saveCreditCard({ ...details, accountId: account.id });
      }
      return account;
    });
  }

  /** Solo se eliminan cuentas sin movimientos; las demás se desactivan para conservar el historial. */
  remove(id: string): Promise<void> {
    const { accounts, transactions, creditCards, recurringExpenses } = this.db;
    return this.db.transaction('rw', accounts, transactions, creditCards, recurringExpenses, async () => {
      if ((await this.transactions.countByAccount(id)) > 0) {
        throw new AppError('La cuenta tiene movimientos. Desactívala para conservar el historial.');
      }
      if ((await this.recurring.countBy('accountId', id)) > 0) {
        throw new AppError('La cuenta tiene gastos fijos. Cámbiales la cuenta antes de eliminarla.');
      }
      const card = await this.creditCards.findByAccount(id);
      if (card) {
        await this.creditCards.remove(card.id);
      }
      await this.accounts.remove(id);
    });
  }

  private async saveCreditCard(data: EntityData<CreditCard>): Promise<void> {
    const current = await this.creditCards.findByAccount(data.accountId);
    await (current ? this.creditCards.replace(current.id, data) : this.creditCards.create(data));
  }
}
