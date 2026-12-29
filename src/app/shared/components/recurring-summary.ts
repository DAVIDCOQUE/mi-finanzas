import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon, IonRouterLinkWithHref } from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { addMonths, toMonthKey } from '../../core/utils/date';
import { computeRecurring } from '../../core/utils/recurring';
import { RecurringRows } from './recurring-rows';

const VISIBLE_COUNT = 3;

/** Gastos fijos por pagar, con los atrasados del mes anterior primero. */
@Component({
  selector: 'app-recurring-summary',
  imports: [IonIcon, IonRouterLinkWithHref, RecurringRows, RouterLink],
  template: `
    <a class="heading" routerLink="/recurring" routerDirection="forward">
      <strong>Gastos fijos</strong>
      <span class="note">{{ note() }}</span>
      <ion-icon name="chevron-forward-outline" aria-hidden="true" />
    </a>
    @if (unpaid().length) {
      <app-recurring-rows [statuses]="visible()" />
    }
  `,
  styles: `
    :host {
      display: block;
      margin-top: 26px;
    }
    .heading {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      margin: 0 4px;
      color: inherit;
      text-decoration: none;
    }
    .note {
      flex: 1;
      font-size: 0.88rem;
      text-align: end;
      color: var(--app-muted);
    }
    ion-icon {
      color: var(--app-muted);
    }
  `,
})
export class RecurringSummary {
  private readonly ledger = inject(LedgerService);
  private readonly clock = inject(ClockService);

  protected readonly unpaid = computed(() => {
    const today = this.clock.today();
    const month = toMonthKey(today);
    return [addMonths(month, -1), month]
      .flatMap((key) => computeRecurring(this.ledger.recurring(), this.ledger.transactions(), key, today))
      .filter(({ state }) => state === 'overdue' || state === 'pending');
  });
  protected readonly visible = computed(() => this.unpaid().slice(0, VISIBLE_COUNT));
  protected readonly note = computed(() => {
    const count = this.unpaid().length;
    if (count > 0) {
      return count === 1 ? '1 por pagar' : `${count} por pagar`;
    }
    return this.ledger.recurring().length ? 'Todo al día' : 'Arriendo, internet, suscripciones…';
  });
}
