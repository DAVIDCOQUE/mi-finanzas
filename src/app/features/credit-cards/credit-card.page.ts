import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink,
  IonRouterLinkWithHref, IonTitle, IonToolbar,
} from '@ionic/angular';
import { Transaction } from '../../core/models';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { getBudgetLevel } from '../../core/utils/budgets';
import { computeCardStatus } from '../../core/utils/credit-cards';
import { formatShortDate } from '../../core/utils/date';
import { EmptyState } from '../../shared/components/empty-state';
import { ProgressBar } from '../../shared/components/progress-bar';
import { TransactionList } from '../../shared/components/transaction-list';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

const RECENT_COUNT = 30;

@Component({
  selector: 'app-credit-card-page',
  imports: [
    EmptyState, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink,
    IonRouterLinkWithHref, IonTitle, IonToolbar, MoneyPipe, ProgressBar, RouterLink, TransactionList,
  ],
  templateUrl: './credit-card.page.html',
  styles: `
    p,
    dl,
    dd {
      margin: 0;
    }
    .app-card {
      font-variant-numeric: tabular-nums;
    }
    .caption,
    dt {
      color: var(--app-muted);
    }
    .debt {
      margin-bottom: 14px;
      font-size: 2.1rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      overflow-wrap: anywhere;
    }
    .negative {
      color: var(--app-expense);
    }
    dl div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin-top: 10px;
      font-size: 0.92rem;
    }
    dd {
      font-weight: 600;
      text-align: right;
    }
    .due {
      font-size: 1.5rem;
      font-weight: 700;
    }
    .app-row app-progress-bar {
      height: 6px;
      margin-top: 6px;
    }
    .monthly {
      flex: none;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .complete {
      display: flex;
      align-items: center;
      min-height: 44px;
      margin-top: 6px;
      font-size: 0.92rem;
      text-decoration: none;
      color: var(--ion-color-primary);
    }
    .actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-top: 12px;
    }
    .actions ion-button {
      --border-radius: 14px;
      min-height: 48px;
      margin: 0;
      text-transform: none;
      letter-spacing: 0;
    }
  `,
})
export class CreditCardPage {
  protected readonly ledger = inject(LedgerService);
  private readonly clock = inject(ClockService);
  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly account = computed(() => {
    const account = this.ledger.accountsById().get(this.id);
    return account?.type === 'credit' ? account : null;
  });
  protected readonly balance = computed(() => this.ledger.balances().get(this.id) ?? 0);
  protected readonly details = computed(() => this.ledger.creditCardsByAccount().get(this.id));
  protected readonly payment = computed(() => {
    const payment = this.ledger.cardPayments().get(this.id);
    return payment && {
      ...payment,
      date: formatShortDate(payment.dueDate),
      plans: payment.plans
        .filter(({ current, installments }) => current >= 1 && current <= installments)
        .map(({ transaction, ...plan }) => ({
          ...plan,
          id: transaction?.id ?? 'initial',
          title: transaction ? this.getTitle(transaction) : 'Deuda inicial',
          total: transaction?.amount ?? -(this.account()?.initialBalance ?? 0),
          link: transaction ? ['/transactions', transaction.id] : ['/accounts', this.id],
        })),
    };
  });
  protected readonly status = computed(() => {
    const card = this.details();
    if (!card) {
      return null;
    }
    const status = computeCardStatus(card, this.balance(), this.clock.today());
    return {
      ...status,
      level: getBudgetLevel(status.usage),
      statement: formatShortDate(status.statementDate),
      payment: `${formatShortDate(status.paymentDueDate)} (${describeDays(status.daysToPayment)})`,
    };
  });
  protected readonly recent = computed(() =>
    this.ledger
      .transactions()
      .filter((t) => t.accountId === this.id || (t.type === 'transfer' && t.toAccountId === this.id))
      .slice(0, RECENT_COUNT),
  );

  private getTitle(transaction: Transaction): string {
    const category =
      transaction.type === 'transfer' ? null : this.ledger.categoriesById().get(transaction.categoryId);
    return transaction.description || (category?.name ?? 'Avance');
  }
}

function describeDays(days: number): string {
  if (days === 0) {
    return 'hoy';
  }
  return days === 1 ? 'mañana' : `en ${days} días`;
}
