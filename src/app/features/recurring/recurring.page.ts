import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink,
  IonRouterLinkWithHref, IonTitle, IonToolbar,
} from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { addMonths, formatMonth, toMonthKey } from '../../core/utils/date';
import { computeRecurring } from '../../core/utils/recurring';
import { EmptyState } from '../../shared/components/empty-state';
import { RecurringRows } from '../../shared/components/recurring-rows';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

@Component({
  selector: 'app-recurring-page',
  imports: [
    EmptyState, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink,
    IonRouterLinkWithHref, IonTitle, IonToolbar, MoneyPipe, RecurringRows, RouterLink,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/tabs/dashboard" text="" aria-label="Volver" />
        </ion-buttons>
        <ion-title>Gastos fijos</ion-title>
        <ion-buttons slot="end">
          <ion-button routerLink="/recurring/new" aria-label="Crear gasto fijo">
            <ion-icon slot="icon-only" name="add-outline" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      @if (ledger.ready()) {
        @if (ledger.recurring().length) {
          @if (statuses().length) {
            <section class="app-card total">
              <span>Por pagar en {{ monthName() }}</span>
              <strong>{{ totals().unpaid | money: currency() }}</strong>
              <span>de {{ totals().all | money: currency() }} al mes</span>
            </section>
          }
          @if (previous().length) {
            <h2 class="app-section-title">Atrasados de {{ previousName() }}</h2>
            <app-recurring-rows [statuses]="previous()" />
          }
          @if (statuses().length) {
            <h2 class="app-section-title">{{ monthTitle() }}</h2>
            <app-recurring-rows [statuses]="statuses()" />
          }
          @if (inactive().length) {
            <h2 class="app-section-title">Desactivados</h2>
            <ul class="app-card app-rows">
              @for (item of inactive(); track item.id) {
                <li>
                  <a class="app-row" [routerLink]="['/recurring', item.id]" routerDirection="forward">
                    <span class="app-row-text app-row-title">{{ item.name }}</span>
                    <ion-icon name="chevron-forward-outline" aria-hidden="true" />
                  </a>
                </li>
              }
            </ul>
          }
        } @else {
          <app-empty-state
            icon="calendar-outline"
            heading="Sin gastos fijos"
            message="Agrega lo que pagas cada mes. Cuando lo pagues, tocas «Ya pagué» y se descuenta solo."
          >
            <ion-button routerLink="/recurring/new">Crear gasto fijo</ion-button>
          </app-empty-state>
        }
      }
    </ion-content>
  `,
  styles: `
    .total span {
      display: block;
      font-size: 0.92rem;
      color: var(--app-muted);
    }
    .total strong {
      display: block;
      margin: 2px 0;
      font-size: 1.7rem;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class RecurringPage {
  protected readonly ledger = inject(LedgerService);
  private readonly today = inject(ClockService).today;
  protected readonly currency = inject(SettingsService).mainCurrency;

  private readonly month = computed(() => toMonthKey(this.today()));
  protected readonly monthTitle = computed(() => formatMonth(this.month()));
  protected readonly monthName = computed(() => this.monthTitle().split(' ')[0].toLowerCase());
  protected readonly previousName = computed(() =>
    formatMonth(addMonths(this.month(), -1)).split(' ')[0].toLowerCase(),
  );

  protected readonly statuses = computed(() => this.compute(this.month()));
  protected readonly previous = computed(() =>
    this.compute(addMonths(this.month(), -1)).filter(({ state }) => state === 'overdue'),
  );
  protected readonly inactive = computed(() => this.ledger.recurring().filter(({ isActive }) => !isActive));

  /** Solo suma los que se pagan en la moneda principal. */
  protected readonly totals = computed(() => {
    const total = { all: 0, unpaid: 0 };
    for (const { item, state, payment } of this.statuses()) {
      const accountId = payment?.accountId ?? item.accountId;
      if (this.ledger.accountsById().get(accountId)?.currency !== this.currency()) {
        continue;
      }
      total.all += payment?.amount ?? item.amount;
      total.unpaid += state === 'overdue' || state === 'pending' ? item.amount : 0;
    }
    return total;
  });

  private compute(month: string) {
    return computeRecurring(this.ledger.recurring(), this.ledger.transactions(), month, this.today());
  }
}
