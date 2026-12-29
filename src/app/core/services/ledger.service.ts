import { Injectable, computed, inject } from '@angular/core';
import { liveSignal } from '../database/live-signal';
import { AccountRepository } from '../database/repositories/account.repository';
import { BudgetRepository } from '../database/repositories/budget.repository';
import { CategoryRepository } from '../database/repositories/category.repository';
import { CreditCardRepository } from '../database/repositories/credit-card.repository';
import { RecurringExpenseRepository } from '../database/repositories/recurring-expense.repository';
import { TransactionRepository } from '../database/repositories/transaction.repository';
import { computeBalances, computeTotals } from '../utils/balances';

/** Vista reactiva de cuentas, categorías, movimientos y los saldos que se derivan de ellos. */
@Injectable({ providedIn: 'root' })
export class LedgerService {
  private readonly accountRepository = inject(AccountRepository);
  private readonly categoryRepository = inject(CategoryRepository);
  private readonly transactionRepository = inject(TransactionRepository);
  private readonly creditCardRepository = inject(CreditCardRepository);
  private readonly budgetRepository = inject(BudgetRepository);
  private readonly recurringRepository = inject(RecurringExpenseRepository);

  private readonly loadedAccounts = liveSignal(() => this.accountRepository.findAll());
  private readonly loadedCategories = liveSignal(() => this.categoryRepository.findAll());
  private readonly loadedTransactions = liveSignal(() => this.transactionRepository.findAll());
  private readonly loadedCreditCards = liveSignal(() => this.creditCardRepository.findAll());
  private readonly loadedBudgets = liveSignal(() => this.budgetRepository.findAll());
  private readonly loadedRecurring = liveSignal(() => this.recurringRepository.findAll());

  readonly ready = computed(() =>
    [
      this.loadedAccounts(),
      this.loadedCategories(),
      this.loadedTransactions(),
      this.loadedCreditCards(),
      this.loadedBudgets(),
      this.loadedRecurring(),
    ].every((loaded) => loaded !== undefined),
  );
  readonly accounts = computed(() =>
    [...(this.loadedAccounts() ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  );
  readonly categories = computed(() => this.loadedCategories() ?? []);
  readonly budgets = computed(() => this.loadedBudgets() ?? []);
  readonly recurring = computed(() => this.loadedRecurring() ?? []);
  readonly creditCardsByAccount = computed(
    () => new Map((this.loadedCreditCards() ?? []).map((card) => [card.accountId, card])),
  );
  /** Del más reciente al más antiguo. */
  readonly transactions = computed(() =>
    [...(this.loadedTransactions() ?? [])].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    ),
  );

  readonly accountsById = computed(() => new Map(this.accounts().map((a) => [a.id, a])));
  readonly categoriesById = computed(() => new Map(this.categories().map((c) => [c.id, c])));
  readonly balances = computed(() => computeBalances(this.accounts(), this.transactions()));
  readonly totals = computed(() => computeTotals(this.accounts(), this.balances()));
}
