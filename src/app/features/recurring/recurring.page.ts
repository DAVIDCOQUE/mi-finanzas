import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink,
  IonRouterLinkWithHref, IonTitle, IonToolbar,
} from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { formatMonth, toMonthKey } from '../../core/utils/date';
import { computeRecurring, getRecurringTotals } from '../../core/utils/recurring';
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
  protected readonly statuses = computed(() =>
    computeRecurring(this.ledger.recurring(), this.ledger.transactions(), this.month(), this.today()),
  );
  protected readonly inactive = computed(() => this.ledger.recurring().filter(({ isActive }) => !isActive));

  /** Solo suma los que se pagan en la moneda principal. */
  protected readonly totals = computed(() =>
    getRecurringTotals(this.statuses(), this.ledger.accountsById(), this.currency()),
  );
}
