import { Component, computed, inject, signal } from '@angular/core';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar,
} from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { computeFlow } from '../../core/utils/balances';
import { toPercent } from '../../core/utils/budgets';
import { addMonths, formatMonth, formatMonthName, formatShortDate, toMonthKey } from '../../core/utils/date';
import { getComparisonRange, getMonthRange } from '../../core/utils/periods';
import {
  computeCategorySpending, computeMonthlyFlows, filterTransactions, getFlow,
} from '../../core/utils/reports';
import { CategoryBars } from '../../shared/components/category-bars';
import { FlowSummary } from '../../shared/components/flow-summary';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { FlowChart } from './flow-chart';

const CHART_MONTHS = 6;

@Component({
  selector: 'app-reports-page',
  imports: [
    CategoryBars, FlowChart, FlowSummary, IonBackButton, IonButton, IonButtons, IonContent,
    IonHeader, IonIcon, IonTitle, IonToolbar, MoneyPipe,
  ],
  templateUrl: './reports.page.html',
  styleUrl: './reports.page.scss',
})
export class ReportsPage {
  protected readonly ledger = inject(LedgerService);
  private readonly today = inject(ClockService).today;
  protected readonly currency = inject(SettingsService).mainCurrency;

  protected readonly month = signal(toMonthKey(this.today()));
  protected readonly monthTitle = computed(() => formatMonth(this.month()));
  protected readonly isCurrentMonth = computed(() => this.month() === toMonthKey(this.today()));

  private readonly monthTransactions = computed(() =>
    filterTransactions(this.ledger.transactions(), { range: getMonthRange(this.month()) }),
  );
  protected readonly flow = computed(() =>
    getFlow(this.ledger.accounts(), this.monthTransactions(), this.currency()),
  );
  protected readonly spending = computed(() =>
    computeCategorySpending(this.ledger.accounts(), this.monthTransactions(), this.currency()),
  );
  /** Monedas con ingresos o gastos que las cifras de esta pantalla no incluyen. */
  protected readonly otherCurrencies = computed(() =>
    computeFlow(this.ledger.accounts(), this.monthTransactions())
      .map(({ currency }) => currency)
      .filter((currency) => currency !== this.currency())
      .join(', '),
  );

  protected readonly comparisons = computed(() => {
    const range = getComparisonRange(this.month(), this.today());
    const previous = getFlow(
      this.ledger.accounts(),
      filterTransactions(this.ledger.transactions(), { range }),
      this.currency(),
    );
    const flow = this.flow();
    return {
      title: `Frente al ${Number(range.from.slice(8))} – ${formatShortDate(range.to)}`,
      rows: [
        { label: 'Ingresos', ...compare(flow.income, previous.income, true) },
        { label: 'Gastos', ...compare(flow.expense, previous.expense, false) },
      ],
    };
  });

  /** Del más antiguo al más reciente, hasta el mes elegido. */
  protected readonly monthlyFlows = computed(() =>
    computeMonthlyFlows(
      this.ledger.accounts(),
      this.ledger.transactions(),
      Array.from({ length: CHART_MONTHS }, (_, index) =>
        addMonths(this.month(), index - CHART_MONTHS + 1),
      ),
      this.currency(),
    ),
  );
  protected readonly hasHistory = computed(() =>
    this.monthlyFlows().some(({ income, expense }) => income > 0 || expense > 0),
  );
  protected readonly table = computed(() =>
    [...this.monthlyFlows()]
      .reverse()
      .map((flow) => ({ ...flow, name: `${formatMonthName(flow.month)} ${flow.month.slice(0, 4)}` })),
  );

  protected moveMonth(count: number): void {
    this.month.update((month) => addMonths(month, count));
  }
}

function compare(current: number, previous: number, increaseIsGood: boolean) {
  const change = current - previous;
  // Sin importe previo no hay porcentaje posible.
  const percent = previous > 0 && change !== 0 ? toPercent(Math.abs(change) / previous) : null;
  return {
    change: Math.abs(change),
    direction: change === 0 ? 'Igual' : change > 0 ? 'más' : 'menos',
    percent,
    isGood: change !== 0 && change > 0 === increaseIsGood,
    isBad: change !== 0 && change > 0 !== increaseIsGood,
  };
}
