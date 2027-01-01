import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink, IonRouterLinkWithHref, IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { BudgetService } from '../../core/services/budget.service';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { computeBudgets, getBudgetLevel } from '../../core/utils/budgets';
import { addMonths, formatMonth, todayIso, toMonthKey } from '../../core/utils/date';
import { BudgetMeter } from '../../shared/components/budget-meter';
import { EmptyState } from '../../shared/components/empty-state';
import { ProgressBar } from '../../shared/components/progress-bar';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

@Component({
  selector: 'app-budgets-page',
  imports: [
    BudgetMeter, EmptyState, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink, IonRouterLinkWithHref,
    IonTitle, IonToolbar, MoneyPipe, ProgressBar, RouterLink,
  ],
  templateUrl: './budgets.page.html',
  styleUrl: './budgets.page.scss',
})
export class BudgetsPage {
  protected readonly ledger = inject(LedgerService);
  private readonly service = inject(BudgetService);
  protected readonly currency = inject(SettingsService).mainCurrency;

  protected readonly month = signal(toMonthKey(todayIso()));
  private readonly today = inject(ClockService).today;
  protected readonly isCurrentMonth = computed(() => this.month() === toMonthKey(this.today()));
  protected readonly isFutureMonth = computed(() => this.month() > toMonthKey(this.today()));
  protected readonly monthTitle = computed(() => formatMonth(this.month()));
  private readonly previousMonth = computed(() => addMonths(this.month(), -1));
  protected readonly copying = signal(false);

  private readonly statuses = computed(() =>
    computeBudgets(
      this.ledger.budgets(),
      this.ledger.accounts(),
      this.ledger.transactions(),
      this.month(),
      this.currency(),
    ),
  );
  protected readonly rows = computed(() =>
    this.statuses().map((status) => {
      const category = this.ledger.categoriesById().get(status.budget.categoryId);
      return { ...status, name: category?.name ?? 'Sin categoría' };
    }),
  );
  protected readonly total = computed(() => {
    const amount = this.statuses().reduce((sum, { budget }) => sum + budget.amount, 0);
    const spent = this.statuses().reduce((sum, status) => sum + status.spent, 0);
    const usage = amount ? spent / amount : 0;
    return { amount, spent, remaining: amount - spent, usage, level: getBudgetLevel(usage) };
  });
  /** Mes anterior si hay algo que copiar. */
  protected readonly copySource = computed(() => {
    const month = this.previousMonth();
    return this.ledger.budgets().some((budget) => budget.month === month && budget.repeats !== false) ? formatMonth(month) : null;
  });

  protected moveMonth(count: number): void {
    this.month.update((month) => addMonths(month, count));
  }

  protected async copyPrevious(): Promise<void> {
    if (this.copying()) {
      return;
    }
    this.copying.set(true);
    try {
      await this.service.copyMonth(this.previousMonth(), this.month());
    } finally {
      this.copying.set(false);
    }
  }
}
