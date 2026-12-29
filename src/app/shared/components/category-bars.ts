import { Component, computed, inject, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { CurrencyCode } from '../../core/models';
import { LedgerService } from '../../core/services/ledger.service';
import { toPercent } from '../../core/utils/budgets';
import { CategorySpending } from '../../core/utils/reports';
import { MoneyPipe } from '../pipes/money.pipe';

/** Barras ordenadas del gasto por categoría, con su importe y porcentaje escritos. */
@Component({
  selector: 'app-category-bars',
  imports: [IonIcon, MoneyPipe],
  template: `
    <ul>
      @for (row of rows(); track row.id) {
        <li>
          <span class="line">
            <span class="name">
              <ion-icon class="app-tinted-icon" [name]="row.icon" [style.color]="row.color" aria-hidden="true" />
              {{ row.name }}
            </span>
            <span class="amount">
              {{ row.amount | money: currency() }} <small>{{ row.percent }}</small>
            </span>
          </span>
          <span class="bar" [style.width.%]="row.width" aria-hidden="true"></span>
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      gap: 14px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 0.92rem;
    }
    .name {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    ion-icon {
      flex: none;
      font-size: 18px;
    }
    .amount {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    small {
      display: inline-block;
      min-width: 4ch;
      font-size: 0.85em;
      font-weight: 400;
      text-align: right;
      color: var(--app-muted);
    }
    .bar {
      display: block;
      height: 8px;
      min-width: 2px;
      margin-top: 6px;
      border-radius: 0 4px 4px 0;
      background: var(--app-chart-expense);
    }
  `,
})
export class CategoryBars {
  readonly spending = input.required<readonly CategorySpending[]>();
  readonly currency = input.required<CurrencyCode>();
  /** Máximo de filas; el resto se agrupa en la última. */
  readonly limit = input(Infinity);
  private readonly ledger = inject(LedgerService);

  protected readonly rows = computed(() => {
    const spending = this.spending();
    const max = spending[0]?.amount ?? 0;
    // Agrupar una sola categoría no ahorra espacio.
    const isGrouped = spending.length > this.limit();
    const visible = isGrouped ? spending.slice(0, this.limit() - 1) : spending;
    const rows = visible.map(({ categoryId, amount, share }) => {
      const category = this.ledger.categoriesById().get(categoryId);
      return {
        id: categoryId,
        name: category?.name ?? 'Sin categoría',
        icon: category?.icon ?? 'ellipsis-horizontal-outline',
        color: category?.color ?? null,
        amount,
        share,
      };
    });
    if (isGrouped) {
      const rest = spending.slice(this.limit() - 1);
      rows.push({
        id: 'rest',
        name: `Otras ${rest.length} categorías`,
        icon: 'ellipsis-horizontal-outline',
        color: null,
        amount: rest.reduce((sum, { amount }) => sum + amount, 0),
        share: rest.reduce((sum, { share }) => sum + share, 0),
      });
    }
    const widest = Math.max(max, ...rows.map(({ amount }) => amount));
    return rows.map((row) => ({
      ...row,
      width: (row.amount / widest) * 100,
      percent: row.share < 0.01 ? '<1 %' : `${toPercent(row.share)} %`,
    }));
  });
}
