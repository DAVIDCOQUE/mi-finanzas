import { Injectable, inject } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { RecurringExpenseRepository } from '../database/repositories/recurring-expense.repository';
import { TransactionRepository } from '../database/repositories/transaction.repository';
import { AppError } from '../errors/app-error';
import { EntityData, ExpenseTransaction, RecurringExpense, Transaction } from '../models';
import { todayIso } from '../utils/date';
import { findPayment } from '../utils/recurring';
import { validateRecurring, validateTransaction } from '../utils/rules';

@Injectable({ providedIn: 'root' })
export class RecurringExpenseService {
  private readonly db = inject(AppDatabase);
  private readonly recurring = inject(RecurringExpenseRepository);
  private readonly transactions = inject(TransactionRepository);

  /** Crea el gasto fijo, o lo reemplaza si se indica `id`. */
  save(data: EntityData<RecurringExpense>, id?: string): Promise<RecurringExpense> {
    const { accounts, categories, recurringExpenses } = this.db;
    return this.db.transaction('rw', accounts, categories, recurringExpenses, async () => {
      const problem = validateRecurring(
        data,
        {
          accounts: await accounts.toArray(),
          categories: await categories.toArray(),
          recurring: await this.recurring.findAll(),
        },
        id,
      );
      if (problem) {
        throw new AppError(problem);
      }
      const clean = { ...data, name: data.name.trim() };
      return id ? this.recurring.replace(id, clean) : this.recurring.create(clean);
    });
  }

  /** Los pagos ya registrados se conservan como movimientos. */
  remove(id: string): Promise<void> {
    return this.recurring.remove(id);
  }

  /** Registra el gasto con fecha de hoy. Un doble toque no lo paga dos veces. */
  pay(id: string, month: string): Promise<Transaction> {
    const { accounts, categories, recurringExpenses, transactions } = this.db;
    return this.db.transaction('rw', accounts, categories, recurringExpenses, transactions, async () => {
      const item = await this.recurring.findById(id);
      if (!item) {
        throw new AppError('El gasto fijo ya no existe.');
      }
      const paid = findPayment(await this.transactions.findAll(), id, month);
      if (paid) {
        return paid;
      }
      const data: EntityData<ExpenseTransaction> = {
        type: 'expense',
        amount: item.amount,
        accountId: item.accountId,
        categoryId: item.categoryId,
        description: item.name,
        date: todayIso(),
        recurringId: id,
        recurringMonth: month,
      };
      const problem = validateTransaction(data, {
        accounts: await accounts.toArray(),
        categories: await categories.toArray(),
        today: todayIso(),
      });
      if (problem) {
        throw new AppError(problem);
      }
      return this.transactions.create(data);
    });
  }
}
