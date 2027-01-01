import { Component, computed, inject, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { BudgetStatus } from '../../core/utils/budgets';
import { describeBudget } from '../budget-labels';
import { MoneyPipe } from '../pipes/money.pipe';
import { ProgressBar } from './progress-bar';

/** Un presupuesto con su barra: cuánto se ha gastado y cuánto queda. */
@Component({
  selector: 'app-budget-meter',
  imports: [IonIcon, MoneyPipe, ProgressBar],
  template: `
    <span class="line">
      <span class="name">
        @if (!compact()) {
          <ion-icon
            class="app-tinted-icon"
            [name]="category()?.icon ?? 'ellipsis-horizontal-outline'"
            [style.color]="category()?.color"
            aria-hidden="true"
          />
        }
        <span>{{ name() }}</span>
      </span>
      @if (compact() && status().remaining >= 0) {
        <span class="detail">
          <span class="left">Quedan {{ status().remaining | money: currency() }}</span>
          de {{ status().budget.amount | money: currency() }}
        </span>
      } @else {
        <span class="detail" [class]="status().level">{{ note() }}</span>
      }
    </span>
    <app-progress-bar
      [style.--app-progress-color]="category()?.color"
      [label]="name()"
      [usage]="status().usage"
      [level]="status().level"
    />
    @if (!compact()) {
      <span class="line detail">
        <span>Gastaste {{ status().spent | money: currency() }} de {{ status().budget.amount | money: currency() }}</span>
        @if (status().remaining >= 0) {
          <span class="left">Quedan {{ status().remaining | money: currency() }}</span>
        }
      </span>
    }
  `,
  styles: `
    :host {
      display: block;
      font-variant-numeric: tabular-nums;
    }
    .line {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 2px 12px;
    }
    .name {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      font-weight: 600;
    }
    .name ion-icon {
      flex: none;
      font-size: 20px;
    }
    app-progress-bar {
      margin: 8px 0 6px;
    }
    .detail {
      font-size: 0.85rem;
      color: var(--app-muted);
    }
    .left {
      font-weight: 600;
      color: var(--ion-text-color);
    }
    .notice {
      color: var(--app-notice-text);
    }
    .warning {
      color: var(--app-warning);
    }
    .exceeded {
      color: var(--app-expense);
    }
  `,
})
export class BudgetMeter {
  readonly status = input.required<BudgetStatus>();
  /** Solo el nombre, lo que queda y la barra. */
  readonly compact = input(false);
  private readonly ledger = inject(LedgerService);
  protected readonly currency = inject(SettingsService).mainCurrency;

  protected readonly category = computed(() =>
    this.ledger.categoriesById().get(this.status().budget.categoryId),
  );
  protected readonly name = computed(() => this.category()?.name ?? 'Sin categoría');
  protected readonly note = computed(() => describeBudget(this.status(), this.currency()));
}
