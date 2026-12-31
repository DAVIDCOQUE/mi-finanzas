import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon, IonRouterLinkWithHref } from '@ionic/angular';
import { Transaction } from '../../core/models';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { formatDay } from '../../core/utils/date';
import { MoneyPipe } from '../pipes/money.pipe';

/** Movimientos agrupados por día. Espera la lista del más reciente al más antiguo. */
@Component({
  selector: 'app-transaction-list',
  imports: [IonIcon, IonRouterLinkWithHref, MoneyPipe, RouterLink],
  template: `
    @for (day of days(); track day.date) {
      <h2 class="app-section-title">{{ day.title }}</h2>
      <ul class="app-card app-rows">
        @for (row of day.rows; track row.id) {
          <li>
            <a class="app-row" [routerLink]="['/transactions', row.id]" routerDirection="forward">
              <ion-icon class="app-tinted-icon" [name]="row.icon" [style.color]="row.color" aria-hidden="true" />
              <span class="app-row-text">
                <span class="app-row-title">{{ row.title }}</span>
                <span class="app-row-detail">{{ row.detail }}</span>
              </span>
              <span
                class="app-row-amount"
                [class.income]="row.type === 'income'"
                [class.expense]="row.type === 'expense'"
              >
                {{ row.amount | money: row.currency }}
              </span>
              <ion-icon class="open" name="chevron-forward-outline" aria-hidden="true" />
            </a>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .open {
      flex: none;
      margin-inline: -6px;
      font-size: 16px;
      color: var(--app-muted);
    }
  `,
})
export class TransactionList {
  readonly transactions = input.required<readonly Transaction[]>();
  private readonly ledger = inject(LedgerService);
  private readonly clock = inject(ClockService);

  protected readonly days = computed(() => {
    const today = this.clock.today();
    const days = new Map<string, Transaction[]>();
    for (const transaction of this.transactions()) {
      const day = days.get(transaction.date);
      if (day) {
        day.push(transaction);
      } else {
        days.set(transaction.date, [transaction]);
      }
    }
    return [...days].map(([date, transactions]) => ({
      date,
      title: formatDay(date, today),
      rows: transactions.map((transaction) => this.toRow(transaction)),
    }));
  });

  private toRow(transaction: Transaction) {
    const { id, type, amount, description } = transaction;
    const account = this.ledger.accountsById().get(transaction.accountId);
    const common = {
      id,
      type,
      amount: type === 'expense' ? -amount : amount,
      currency: account?.currency ?? 'COP',
    };
    if (transaction.type === 'transfer') {
      const target = this.ledger.accountsById().get(transaction.toAccountId);
      return {
        ...common,
        icon: 'swap-horizontal-outline',
        color: null,
        title: description || (target?.type === 'credit' ? 'Pago de tarjeta' : 'Transferencia'),
        detail: `${account?.name} → ${target?.name}`,
      };
    }
    const category = this.ledger.categoriesById().get(transaction.categoryId);
    return {
      ...common,
      icon: category?.icon ?? 'ellipsis-horizontal-outline',
      color: category?.color ?? null,
      title: description || (category?.name ?? 'Sin categoría'),
      detail: description ? `${category?.name} · ${account?.name}` : (account?.name ?? ''),
    };
  }
}
