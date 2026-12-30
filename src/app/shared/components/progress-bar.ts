import { Component, computed, input } from '@angular/core';
import { BudgetLevel, toPercent } from '../../core/utils/budgets';

@Component({
  selector: 'app-progress-bar',
  host: {
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    '[attr.aria-valuenow]': 'width()',
    '[attr.aria-valuetext]': 'percent() + " %"',
    '[attr.aria-label]': 'label()',
    '[class]': 'level()',
  },
  template: `<div [style.transform]="'translateX(' + (width() - 100) + '%)'"></div>`,
  styles: `
    :host {
      display: block;
      height: 8px;
      overflow: hidden;
      border-radius: 4px;
      background: var(--app-border);
    }
    div {
      height: 100%;
      border-radius: inherit;
      background: var(--app-progress-color, var(--app-income));
      transition: transform 500ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    :host(.notice) div {
      background: var(--app-notice);
    }
    :host(.warning) div {
      background: var(--app-warning);
    }
    :host(.exceeded) div {
      background: var(--app-expense);
    }
  `,
})
export class ProgressBar {
  readonly label = input.required<string>();
  /** 1 equivale al 100 %. */
  readonly usage = input.required<number>();
  readonly level = input<BudgetLevel>('ok');

  protected readonly percent = computed(() => toPercent(this.usage()));
  protected readonly width = computed(() => Math.min(100, Math.max(0, this.percent())));
}
