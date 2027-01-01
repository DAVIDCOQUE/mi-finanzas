import { Component, computed, inject, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { computeBudgets } from '../../core/utils/budgets';
import { addMonths, formatMonth, toMonthKey } from '../../core/utils/date';
import { computePlannedSpending } from '../../core/utils/free-money';
import { RecurringState, computeRecurring } from '../../core/utils/recurring';
import { MoneyPipe } from '../pipes/money.pipe';

/** Lo que sobraría tras pagar los gastos fijos y agotar los presupuestos del mes. Se despliega al tocarlo. */
@Component({
  selector: 'app-free-money',
  imports: [IonIcon, MoneyPipe],
  template: `
    @if (hasPlan()) {
      <details>
        <summary>
          <span>
            {{ label() }}
            <small>tras gastos fijos y presupuestos</small>
          </span>
          <strong [class.negative]="free() < 0">{{ shown() | money: currency() }}</strong>
          <ion-icon name="chevron-forward-outline" aria-hidden="true" />
        </summary>
        <dl>
          <div class="total">
            <dt>Disponible hoy</dt>
            <dd>{{ available() | money: currency() }}</dd>
          </div>
          <div class="total">
            <dt>Gastos fijos del mes</dt>
            <dd>{{ plan().recurringTotal | money: currency() }}</dd>
          </div>
          @for (item of plan().recurring; track item.id) {
            <div class="item">
              <dt>{{ item.name }} · {{ stateLabels()[item.state] }}</dt>
              <dd>{{ item.amount | money: currency() }}</dd>
            </div>
          }
          <div class="total">
            <dt>De esos, falta por pagar</dt>
            <dd [class.negative]="plan().recurringUnpaid > 0">{{ 0 - plan().recurringUnpaid | money: currency() }}</dd>
          </div>
          <div class="total">
            <dt>Lo que queda en presupuestos</dt>
            <dd class="negative">{{ -plan().budgetsTotal | money: currency() }}</dd>
          </div>
          @for (item of plan().budgets; track item.id) {
            <div class="item">
              <dt>{{ ledger.categoriesById().get(item.categoryId)?.name }}</dt>
              <dd>{{ item.amount | money: currency() }}</dd>
            </div>
          }
          <div class="total result">
            <dt>{{ label() }}</dt>
            <dd [class.negative]="free() < 0">{{ shown() | money: currency() }}</dd>
          </div>
        </dl>
        @if (hasPaid()) {
          <p>Los gastos pagados ya salieron de tu cuenta, por eso no se restan otra vez.</p>
        }
      </details>
    }
  `,
  styles: `
    details {
      margin-top: 12px;
      border-radius: 12px;
      background: rgba(var(--ion-color-primary-rgb), 0.1);
      font-variant-numeric: tabular-nums;
    }
    summary {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 52px;
      padding: 8px 12px;
      border-radius: inherit;
      list-style: none;
      cursor: pointer;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    summary:focus-visible {
      outline: 2px solid var(--ion-color-primary);
      outline-offset: 2px;
    }
    summary span {
      flex: 1;
      min-width: 0;
      font-weight: 600;
    }
    small {
      display: block;
      font-size: 0.82rem;
      font-weight: 400;
      color: var(--app-muted);
    }
    summary strong {
      font-size: 1.1rem;
    }
    ion-icon {
      flex: none;
      transition: transform 200ms ease-out;
    }
    details[open] ion-icon {
      transform: rotate(90deg);
    }
    dl,
    dd {
      margin: 0;
    }
    dl {
      padding: 0 12px 12px;
      font-size: 0.92rem;
    }
    dl div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
    .total {
      margin-top: 10px;
      font-weight: 600;
    }
    .item {
      margin-top: 4px;
      padding-inline-start: 12px;
      color: var(--app-muted);
    }
    .result {
      padding-top: 10px;
      border-top: 1px solid var(--app-border);
    }
    p {
      margin: 0;
      padding: 0 12px 12px;
      font-size: 0.85rem;
      color: var(--app-muted);
    }
    dd {
      white-space: nowrap;
    }
    .negative {
      color: var(--app-expense);
    }
  `,
})
export class FreeMoney {
  /** Dinero disponible en la moneda principal. */
  readonly available = input.required<number>();
  protected readonly ledger = inject(LedgerService);
  private readonly clock = inject(ClockService);
  protected readonly currency = inject(SettingsService).mainCurrency;

  protected readonly plan = computed(() => {
    const today = this.clock.today();
    const month = toMonthKey(today);
    const transactions = this.ledger.transactions();
    const accounts = this.ledger.accounts();
    return computePlannedSpending(
      // Incluye los atrasados del mes anterior.
      [addMonths(month, -1), month].flatMap((key) =>
        computeRecurring(this.ledger.recurring(), transactions, key, today),
      ),
      computeBudgets(this.ledger.budgets(), accounts, transactions, month, this.currency()),
      accounts,
      this.currency(),
      month,
    );
  });
  protected readonly stateLabels = computed<Record<RecurringState, string>>(() => {
    const nextMonth = formatMonth(addMonths(toMonthKey(this.clock.today()), 1));
    return {
      paid: 'pagado',
      overdue: 'vencido',
      pending: 'por pagar',
      later: `en ${nextMonth.split(' ')[0].toLowerCase()}`,
    };
  });
  protected readonly hasPaid = computed(() => this.plan().recurring.some(({ state }) => state === 'paid'));
  protected readonly free = computed(
    () => this.available() - this.plan().recurringUnpaid - this.plan().budgetsTotal,
  );
  protected readonly label = computed(() => (this.free() < 0 ? 'Te faltaría' : 'Te quedaría libre'));
  protected readonly shown = computed(() => Math.abs(this.free()));
  protected readonly hasPlan = computed(() => {
    const month = toMonthKey(this.clock.today());
    return (
      this.ledger.recurring().some(({ isActive }) => isActive) ||
      this.ledger.budgets().some((budget) => budget.month === month)
    );
  });
}
