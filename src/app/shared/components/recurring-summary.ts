import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon, IonRouterLinkWithHref } from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { addMonths, toMonthKey } from '../../core/utils/date';
import { computeRecurring, getRecurringTotals } from '../../core/utils/recurring';
import { MoneyPipe } from '../pipes/money.pipe';
import { ProgressBar } from './progress-bar';
import { RecurringRows } from './recurring-rows';

const VISIBLE_COUNT = 3;

/** Gastos fijos por pagar, con los atrasados del mes anterior primero. */
@Component({
  selector: 'app-recurring-summary',
  imports: [IonIcon, IonRouterLinkWithHref, MoneyPipe, ProgressBar, RecurringRows, RouterLink],
  host: { class: 'app-card' },
  template: `
    <a routerLink="/recurring" routerDirection="forward">
      <span class="heading">
        <strong>Gastos fijos del mes</strong>
        <ion-icon name="chevron-forward-outline" aria-hidden="true" />
      </span>
      @if (ledger.recurring().length) {
        <span class="line">
          <span class="amount">{{ (unpaid().length ? totals().unpaid : monthly()) | money: currency() }}</span>
          <span class="note">{{ note() }}</span>
        </span>
        @if (totals().all > 0) {
          <app-progress-bar label="Gastos fijos pagados" [usage]="paidShare()" />
        }
      } @else {
        <span class="note">Agrega arriendo, internet, suscripciones… y márcalos cuando los pagues.</span>
      }
    </a>
    @if (unpaid().length) {
      <app-recurring-rows [statuses]="visible()" [flat]="true" />
    }
  `,
  styles: `
    :host {
      display: block;
      margin-top: 12px;
      padding: 0;
      overflow: hidden;
    }
    a {
      display: block;
      padding: 16px;
      color: inherit;
      text-decoration: none;
      font-variant-numeric: tabular-nums;
    }
    .heading,
    .line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .heading ion-icon {
      color: var(--app-muted);
    }
    .line {
      margin-top: 8px;
      align-items: baseline;
    }
    .amount {
      font-size: 1.35rem;
      font-weight: 700;
    }
    .note {
      font-size: 0.92rem;
      color: var(--app-muted);
    }
    a > .note {
      display: block;
      margin-top: 8px;
    }
    app-progress-bar {
      margin-top: 10px;
    }
    app-recurring-rows {
      display: block;
      border-top: 1px solid var(--app-border);
    }
  `,
})
export class RecurringSummary {
  protected readonly ledger = inject(LedgerService);
  private readonly clock = inject(ClockService);
  protected readonly currency = inject(SettingsService).mainCurrency;

  private readonly statuses = computed(() => this.compute(toMonthKey(this.clock.today())));
  /** Los atrasados del mes anterior van primero. */
  protected readonly unpaid = computed(() => {
    const previous = this.compute(addMonths(toMonthKey(this.clock.today()), -1));
    return [...previous, ...this.statuses()].filter(({ state }) => state === 'overdue' || state === 'pending');
  });
  protected readonly visible = computed(() => this.unpaid().slice(0, VISIBLE_COUNT));
  protected readonly totals = computed(() => {
    const accounts = this.ledger.accountsById();
    const { unpaid } = getRecurringTotals(this.unpaid(), accounts, this.currency());
    // Los que empiezan el próximo mes no son parte de este.
    const current = this.statuses().filter(({ state }) => state !== 'later');
    const { all, unpaid: pending } = getRecurringTotals(current, accounts, this.currency());
    return { unpaid, all: all - pending + unpaid };
  });
  /** Total mensual, incluidos los que empiezan el próximo mes. */
  protected readonly monthly = computed(
    () => getRecurringTotals(this.statuses(), this.ledger.accountsById(), this.currency()).all,
  );
  protected readonly paidShare = computed(() => 1 - this.totals().unpaid / this.totals().all);
  protected readonly note = computed(() => {
    const count = this.unpaid().length;
    if (count === 0) {
      return 'al mes · todo al día';
    }
    return `por pagar · ${count === 1 ? 'falta 1' : `faltan ${count}`}`;
  });

  private compute(month: string) {
    return computeRecurring(
      this.ledger.recurring(), this.ledger.transactions(), month, this.clock.today(),
    );
  }
}
