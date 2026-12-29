import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton, IonButtons, IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonRouterLink,
  IonRouterLinkWithHref, IonTitle, IonToolbar,
} from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { needsBackup } from '../../core/utils/backup';
import { formatMonth, toMonthKey } from '../../core/utils/date';
import { getMonthRange } from '../../core/utils/periods';
import { computeCategorySpending, filterTransactions, getFlow } from '../../core/utils/reports';
import { AccountRows } from '../../shared/components/account-rows';
import { BudgetSummary } from '../../shared/components/budget-summary';
import { CategoryBars } from '../../shared/components/category-bars';
import { EmptyState } from '../../shared/components/empty-state';
import { FlowSummary } from '../../shared/components/flow-summary';
import { RecurringSummary } from '../../shared/components/recurring-summary';
import { TotalsCard } from '../../shared/components/totals-card';
import { TransactionList } from '../../shared/components/transaction-list';

const RECENT_COUNT = 5;

@Component({
  selector: 'app-dashboard-page',
  imports: [
    AccountRows, BudgetSummary, CategoryBars, EmptyState, FlowSummary, IonButton, IonButtons,
    IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonRouterLink, IonRouterLinkWithHref,
    IonTitle, IonToolbar, RecurringSummary, RouterLink, TotalsCard, TransactionList,
  ],
  templateUrl: './dashboard.page.html',
  styles: `
    .month {
      display: block;
      margin-top: 12px;
      color: inherit;
      text-decoration: none;
    }
    .reminder {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
      padding: 12px 16px;
      color: inherit;
      font-size: 0.92rem;
      text-decoration: none;
    }
    .reminder ion-icon {
      flex: none;
      font-size: 20px;
      color: var(--app-notice-text);
    }
    .heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }
    .heading ion-icon {
      color: var(--app-muted);
    }
    .title {
      margin: 26px 4px 8px;
      font-size: 1rem;
      font-weight: 700;
    }
  `,
})
export class DashboardPage {
  protected readonly ledger = inject(LedgerService);
  private readonly clock = inject(ClockService);
  private readonly settings = inject(SettingsService);
  protected readonly currency = this.settings.mainCurrency;

  private readonly month = computed(() => toMonthKey(this.clock.today()));
  protected readonly monthTitle = computed(() => formatMonth(this.month()));
  private readonly monthTransactions = computed(() =>
    filterTransactions(this.ledger.transactions(), { range: getMonthRange(this.month()) }),
  );
  protected readonly flow = computed(() =>
    getFlow(this.ledger.accounts(), this.monthTransactions(), this.currency()),
  );
  protected readonly spending = computed(() =>
    computeCategorySpending(this.ledger.accounts(), this.monthTransactions(), this.currency()),
  );
  protected readonly activeAccounts = computed(() =>
    this.ledger.accounts().filter(({ isActive }) => isActive),
  );
  protected readonly needsBackup = computed(() => {
    // Se reevalúa al cambiar el día.
    this.clock.today();
    return needsBackup(this.ledger.transactions(), this.settings.lastBackupAt(), new Date());
  });
  protected readonly recent = computed(() => this.ledger.transactions().slice(0, RECENT_COUNT));
}
