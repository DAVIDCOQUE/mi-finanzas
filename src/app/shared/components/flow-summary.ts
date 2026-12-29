import { Component, input } from '@angular/core';
import { CurrencyCode } from '../../core/models';
import { Flow } from '../../core/utils/reports';
import { MoneyPipe } from '../pipes/money.pipe';

/** Ingresos, gastos y su diferencia. */
@Component({
  selector: 'app-flow-summary',
  imports: [MoneyPipe],
  template: `
    <dl>
      <div>
        <dt>Ingresos</dt>
        <dd class="income">{{ flow().income | money: currency() }}</dd>
      </div>
      <div>
        <dt>Gastos</dt>
        <dd class="expense">{{ flow().expense | money: currency() }}</dd>
      </div>
      <div class="difference">
        <dt>Diferencia</dt>
        <dd
          [class.income]="flow().income > flow().expense"
          [class.expense]="flow().income < flow().expense"
        >
          {{ flow().income - flow().expense | money: currency() }}
        </dd>
      </div>
    </dl>
  `,
  styles: `
    dl {
      display: grid;
      gap: 8px;
      margin: 0;
      font-variant-numeric: tabular-nums;
    }
    div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
    .difference {
      padding-top: 8px;
      border-top: 1px solid var(--app-border);
    }
    dt {
      color: var(--app-muted);
    }
    dd {
      margin: 0;
      font-weight: 600;
    }
    .income {
      color: var(--app-income);
    }
    .expense {
      color: var(--app-expense);
    }
  `,
})
export class FlowSummary {
  readonly flow = input.required<Flow>();
  readonly currency = input.required<CurrencyCode>();
}
