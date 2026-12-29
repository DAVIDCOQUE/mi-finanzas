import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon, IonRouterLinkWithHref } from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { computeBudgets } from '../../core/utils/budgets';
import { toMonthKey } from '../../core/utils/date';
import { describeBudget } from '../budget-labels';
import { ProgressBar } from './progress-bar';

/** Acceso a los presupuestos con los que ya alcanzaron el 70 % este mes. */
@Component({
  selector: 'app-budget-summary',
  imports: [IonIcon, IonRouterLinkWithHref, ProgressBar, RouterLink],
  template: `
    <a class="app-card" routerLink="/budgets" routerDirection="forward">
      <span class="heading">
        <strong>Presupuestos</strong>
        <ion-icon name="chevron-forward-outline" aria-hidden="true" />
      </span>
      @for (alert of alerts(); track alert.id) {
        <span class="alert">
          <span class="alert-text">
            <span>{{ alert.name }}</span>
            <span [class]="alert.level">{{ alert.note }}</span>
          </span>
          <app-progress-bar [label]="alert.name" [usage]="alert.usage" [level]="alert.level" />
        </span>
      } @empty {
        <span class="note">
          {{ statuses().length ? 'Todos por debajo del 70 % este mes.' : 'Define un límite mensual por categoría.' }}
        </span>
      }
    </a>
  `,
  styles: `
    a {
      display: block;
      margin-top: 12px;
      color: inherit;
      text-decoration: none;
    }
    .heading,
    .alert-text {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .alert {
      display: block;
      margin-top: 12px;
    }
    .alert-text {
      margin-bottom: 6px;
      font-size: 0.92rem;
    }
    .note {
      display: block;
      margin-top: 4px;
      font-size: 0.92rem;
      color: var(--app-muted);
    }
    ion-icon {
      color: var(--app-muted);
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
export class BudgetSummary {
  private readonly ledger = inject(LedgerService);
  private readonly clock = inject(ClockService);
  private readonly settings = inject(SettingsService);

  protected readonly statuses = computed(() =>
    computeBudgets(
      this.ledger.budgets(),
      this.ledger.accounts(),
      this.ledger.transactions(),
      toMonthKey(this.clock.today()),
      this.settings.mainCurrency(),
    ),
  );
  protected readonly alerts = computed(() =>
    this.statuses()
      .filter(({ level }) => level !== 'ok')
      .map((status) => ({
        id: status.budget.id,
        name: this.ledger.categoriesById().get(status.budget.categoryId)?.name ?? '',
        usage: status.usage,
        level: status.level,
        note: describeBudget(status, this.settings.mainCurrency()),
      })),
  );
}
