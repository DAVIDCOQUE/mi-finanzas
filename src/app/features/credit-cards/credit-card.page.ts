import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink, IonTitle,
  IonToolbar,
} from '@ionic/angular';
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
    IonTitle, IonToolbar, MoneyPipe, ProgressBar, RouterLink, TransactionList,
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
}

function describeDays(days: number): string {
  if (days === 0) {
    return 'hoy';
  }
  return days === 1 ? 'mañana' : `en ${days} días`;
}
