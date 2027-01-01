import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon, IonRouterLinkWithHref } from '@ionic/angular';
import { Account } from '../../core/models';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { formatShortDate, nextMonthDay } from '../../core/utils/date';
import { formatMoney } from '../../core/utils/money';
import { ACCOUNT_TYPES } from '../account-types';
import { MoneyPipe } from '../pipes/money.pipe';

/** Cuentas con su saldo actual. En las tarjetas muestra la deuda y su fecha de pago. */
@Component({
  selector: 'app-account-rows',
  imports: [IonIcon, IonRouterLinkWithHref, MoneyPipe, RouterLink],
  template: `
    <ul class="app-card app-rows">
      @for (row of rows(); track row.id) {
        <li>
          <a class="app-row" [routerLink]="[row.path, row.id]" routerDirection="forward">
            <ion-icon [name]="row.icon" aria-hidden="true" />
            <span class="app-row-text">
              <span class="app-row-title">{{ row.name }}</span>
              <span class="app-row-detail">{{ row.detail }}</span>
            </span>
            <span class="app-row-amount" [class.expense]="row.balance < 0">
              {{ (row.owes ? -row.balance : row.balance) | money: row.currency }}
            </span>
          </a>
        </li>
      }
    </ul>
  `,
})
export class AccountRows {
  readonly accounts = input.required<readonly Account[]>();
  private readonly ledger = inject(LedgerService);
  private readonly clock = inject(ClockService);

  protected readonly rows = computed(() => this.accounts().map((account) => this.toRow(account)));

  private toRow({ id, name, type, currency }: Account) {
    const balance = this.ledger.balances().get(id) ?? 0;
    const owes = type === 'credit' && balance < 0;
    let detail = ACCOUNT_TYPES[type].label;
    if (type === 'credit') {
      const card = this.ledger.creditCardsByAccount().get(id);
      const due = card && formatShortDate(nextMonthDay(card.paymentDueDay, this.clock.today()));
      const pending = this.ledger.cardPayments().get(id)?.pending;
      detail = owes
        ? pending
          ? `Paga ${formatMoney(pending, currency)} hasta el ${due}`
          : 'Deuda total'
        : balance > 0
          ? 'Saldo a favor'
          : 'Sin deuda';
    }
    const path = type === 'credit' ? '/credit-cards' : '/accounts';
    return { path, id, name, currency, balance, owes, detail, icon: ACCOUNT_TYPES[type].icon };
  }
}
