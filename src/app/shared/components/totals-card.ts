import { Component, computed, inject } from '@angular/core';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { MoneyPipe } from '../pipes/money.pipe';

/** Dinero disponible, deuda de tarjetas y ahorros, con cada moneda por separado. */
@Component({
  selector: 'app-totals-card',
  imports: [MoneyPipe],
  host: { class: 'app-card' },
  template: `
    @for (total of totals(); track total.currency; let first = $first) {
      <section>
        @if (first || total.available !== 0) {
          <p class="caption">Disponible{{ first ? '' : ' en ' + total.currency }}</p>
          <p class="amount" [class.main]="first" [class.negative]="total.available < 0">
            {{ total.available | money: total.currency }}
          </p>
        }
        <dl>
          @if (total.debt > 0) {
            <div>
              <dt>Deuda de tarjetas</dt>
              <dd class="negative">{{ total.debt | money: total.currency }}</dd>
            </div>
            <div>
              <dt>Libre tras pagar tarjetas</dt>
              <dd [class.negative]="total.available < total.debt">
                {{ total.available - total.debt | money: total.currency }}
              </dd>
            </div>
          }
          @if (total.reserved !== 0) {
            <div>
              <dt>Ahorros e inversión</dt>
              <dd>{{ total.reserved | money: total.currency }}</dd>
            </div>
          }
        </dl>
      </section>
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
      main ?? { currency, available: 0, reserved: 0, debt: 0 },
      ...totals.filter((total) => total !== main),
    ];
  });
}
