import {
  Component, DestroyRef, ElementRef, afterRenderEffect, computed, inject, input, viewChild,
} from '@angular/core';
import {
  BarController, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip,
} from 'chart.js';
import { CURRENCIES, CurrencyCode } from '../../core/models';
import { SettingsService } from '../../core/services/settings.service';
import { formatMonth, formatMonthName } from '../../core/utils/date';
import { formatMoney } from '../../core/utils/money';
import { MonthlyFlow } from '../../core/utils/reports';

Chart.register(BarController, BarElement, CategoryScale, Legend, LinearScale, Tooltip);

/** Ingresos y gastos por mes. La página muestra los mismos datos en una tabla. */
@Component({
  selector: 'app-flow-chart',
  template: `<canvas #canvas role="img" [attr.aria-label]="label()"></canvas>`,
  styles: `
    :host {
      display: block;
      position: relative;
      height: 220px;
    }
  `,
})
export class FlowChart {
  readonly flows = input.required<readonly MonthlyFlow[]>();
  readonly currency = input.required<CurrencyCode>();
  private readonly settings = inject(SettingsService);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart | null = null;

  protected readonly label = computed(
    () => `Ingresos y gastos de los últimos ${this.flows().length} meses. Detalle en la tabla siguiente.`,
  );

  constructor() {
    afterRenderEffect(() => {
      // Los colores se leen del CSS, así que hay que redibujar al cambiar de tema.
      this.settings.isDark();
      this.draw(this.flows(), this.currency());
    });
    inject(DestroyRef).onDestroy(() => this.chart?.destroy());
  }

  private draw(flows: readonly MonthlyFlow[], currency: CurrencyCode): void {
    const canvas = this.canvas().nativeElement;
    const styles = getComputedStyle(canvas);
    const color = (name: string) => styles.getPropertyValue(name).trim();
    const muted = color('--app-muted');
    const bar = { maxBarThickness: 22, borderRadius: 4, categoryPercentage: 0.7, barPercentage: 0.88 };
    const compact = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });
    const unit = 10 ** CURRENCIES[currency].decimals;

    this.chart?.destroy();
    this.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: flows.map(({ month }) => formatMonthName(month)),
        datasets: [
          {
            ...bar,
            label: 'Ingresos',
            data: flows.map(({ income }) => income / unit),
            backgroundColor: color('--app-chart-income'),
          },
          {
            ...bar,
            label: 'Gastos',
            data: flows.map(({ expense }) => expense / unit),
            backgroundColor: color('--app-chart-expense'),
          },
        ],
      },
      options: {
        animation: false,
        maintainAspectRatio: false,
        font: { family: styles.fontFamily },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: muted, usePointStyle: true, pointStyle: 'rectRounded', boxHeight: 8 },
          },
          tooltip: {
            callbacks: {
              title: ([item]) => formatMonth(flows[item.dataIndex].month),
              label: ({ datasetIndex, dataIndex, dataset }) => {
                const { income, expense } = flows[dataIndex];
                return `${dataset.label}: ${formatMoney(datasetIndex === 0 ? income : expense, currency)}`;
              },
            },
          },
        },
        scales: {
          x: { grid: { display: false }, border: { color: color('--app-border') }, ticks: { color: muted } },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: color('--app-border') },
            ticks: { color: muted, maxTicksLimit: 5, callback: (value) => compact.format(Number(value)) },
          },
        },
      },
    });
  }
}
