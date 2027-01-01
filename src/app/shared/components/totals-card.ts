import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon, IonRouterLinkWithHref } from '@ionic/angular';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { createTotals } from '../../core/utils/balances';
import { FreeMoney } from './free-money';
import { MoneyPipe } from '../pipes/money.pipe';

/** Dinero disponible tras la cuota de las tarjetas. Ahorros, inversión y deuda van aparte. */
@Component({
  selector: 'app-totals-card',
  imports: [FreeMoney, IonIcon, IonRouterLinkWithHref, MoneyPipe, RouterLink],
  host: { class: 'app-card' },
  template: `
    @for (total of totals(); track total.currency; let first = $first) {
      <section>
        @if (first || total.available !== 0 || total.cardPayments > 0) {
          <p class="caption">Disponible{{ first ? '' : ' en ' + total.currency }}</p>
          <p class="amount" [class.main]="first" [class.negative]="total.available < total.cardPayments">
            {{ total.available - total.cardPayments | money: total.currency }}
          </p>
        }
        @if (total.cardPayments > 0) {
          <dl>
            <div>
              <dt>Banco, billetera y efectivo</dt>
              <dd>{{ total.available | money: total.currency }}</dd>
            </div>
            <div>
              <dt>Próximo pago de tarjetas</dt>
              <dd class="negative">{{ -total.cardPayments | money: total.currency }}</dd>
            </div>
          </dl>
        }
        @if (first) {
          <app-free-money [available]="total.available - total.cardPayments" />
        }
        @if (total.savings !== 0 || total.investment !== 0 || total.debt > 0) {
          <dl class="apart">
            @if (total.savings !== 0) {
              <div>
                <dt>Ahorros</dt>
                <dd>{{ total.savings | money: total.currency }}</dd>
              </div>
            }
            @if (total.investment !== 0) {
              <div>
                <dt>Inversión</dt>
                <dd>{{ total.investment | money: total.currency }}</dd>
              </div>
            }
            @if (total.debt > 0) {
              <div>
                <dt>Deuda total de tarjetas</dt>
                <dd>{{ total.debt | money: total.currency }}</dd>
              </div>
            }
          </dl>
        }
      </section>
    }
    @for (card of cardsToComplete(); track card.id) {
      <a [routerLink]="['/accounts', card.id]" routerDirection="forward">
        Pon a cuántas cuotas es la deuda de {{ card.name }}
        <ion-icon name="chevron-forward-outline" aria-hidden="true" />
      </a>
    }
  `,
  styles: `
    :host {
      display: block;
      font-variant-numeric: tabular-nums;
    }
    section + section {
      margin-top: 14px;
      padding-top: 14px;
      border-top: 1px solid var(--app-border);
    }
    p,
    dl,
    dd {
      margin: 0;
    }
    .caption,
    dt {
      color: var(--app-muted);
    }
    .amount {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--app-balance, var(--ion-color-primary));
    }
    .amount.main {
      font-size: 2.1rem;
      letter-spacing: -0.02em;
      overflow-wrap: anywhere;
    }
    dl div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin-top: 8px;
      font-size: 0.92rem;
    }
    dd {
      font-weight: 600;
      white-space: nowrap;
    }
    .apart {
      margin-top: 12px;
      padding-top: 4px;
      border-top: 1px solid var(--app-border);
    }
    a {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 44px;
      margin-top: 6px;
      font-size: 0.92rem;
      text-decoration: none;
      color: var(--ion-color-primary);
    }
    a ion-icon {
      flex: none;
    }
    .negative,
    .amount.negative {
      color: var(--app-expense);
    }
  `,
})
export class TotalsCard {
  private readonly ledger = inject(LedgerService);
  private readonly settings = inject(SettingsService);

  /** La moneda principal va primero y siempre se muestra. */
  protected readonly totals = computed(() => {
    const currency = this.settings.mainCurrency();
    const totals = this.ledger.totals();
    const main = totals.find((total) => total.currency === currency);
    return [
      main ?? createTotals(currency),
      ...totals.filter((total) => total !== main),
    ];
  });
  /** Tarjetas con deuda cuya cuota aún no se puede calcular. */
  protected readonly cardsToComplete = computed(() =>
    this.ledger.accounts().filter(
      ({ id, type, isActive }) =>
        type === 'credit' &&
        isActive &&
        (this.ledger.balances().get(id) ?? 0) < 0 &&
        (this.ledger.cardPayments().get(id)?.isIncomplete ?? true),
    ),
  );
}
