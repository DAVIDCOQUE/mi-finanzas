import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon, IonRouterLinkWithHref } from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { SettingsService } from '../../core/services/settings.service';
import { computeBudgets } from '../../core/utils/budgets';
import { toMonthKey } from '../../core/utils/date';
import { BudgetMeter } from './budget-meter';

const VISIBLE_COUNT = 5;

/** Presupuestos de este mes, del más al menos consumido. */
@Component({
  selector: 'app-budget-summary',
  imports: [BudgetMeter, IonIcon, IonRouterLinkWithHref, RouterLink],
  template: `
    <a class="app-card" routerLink="/budgets" routerDirection="forward">
      <span class="heading">
        <strong>Presupuestos del mes</strong>
        <ion-icon name="chevron-forward-outline" aria-hidden="true" />
      </span>
      @for (status of visible(); track status.budget.id) {
        <app-budget-meter [status]="status" />
      } @empty {
        <span class="note">Separa cuánto quieres gastar al mes en pareja, salidas, lo personal…</span>
      }
      @if (statuses().length > visible().length) {
        <span class="note">Ver {{ statuses().length - visible().length }} más</span>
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
    .heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .heading ion-icon {
      color: var(--app-muted);
    }
    app-budget-meter {
      margin-top: 16px;
    }
    .note {
      display: block;
      margin-top: 8px;
      font-size: 0.92rem;
      color: var(--app-muted);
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
  protected readonly visible = computed(() => this.statuses().slice(0, VISIBLE_COUNT));
}
