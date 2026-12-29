import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton, IonButtons, IonContent, IonFab, IonFabButton, IonHeader, IonIcon, IonRouterLink,
  IonTitle, IonToolbar,
} from '@ionic/angular';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { computeFlow } from '../../core/utils/balances';
import { addMonths, formatMonth, formatShortDate, isIsoDate, toMonthKey } from '../../core/utils/date';
import { DateRange, getCustomRange, getMonthRange, getWeekRange } from '../../core/utils/periods';
import { filterTransactions } from '../../core/utils/reports';
import { EmptyState } from '../../shared/components/empty-state';
import { TransactionList } from '../../shared/components/transaction-list';
import { MoneyPipe } from '../../shared/pipes/money.pipe';

type Period =
  | { kind: 'today' | 'week' }
  /** Meses respecto al actual: 0 es este mes y -1 el anterior. */
  | { kind: 'month'; offset: number }
  | { kind: 'custom'; range: DateRange };

const PAGE_SIZE = 100;

@Component({
  selector: 'app-transactions-page',
  imports: [
    EmptyState, IonButton, IonButtons, IonContent, IonFab, IonFabButton, IonHeader, IonIcon,
    IonRouterLink, IonTitle, IonToolbar, MoneyPipe, RouterLink, TransactionList,
  ],
  templateUrl: './transactions.page.html',
  styleUrl: './transactions.page.scss',
})
export class TransactionsPage {
  protected readonly ledger = inject(LedgerService);
  protected readonly today = inject(ClockService).today;

  protected readonly period = signal<Period>({ kind: 'month', offset: 0 });
  protected readonly categoryId = signal('');
  protected readonly accountId = signal('');

  protected readonly periods: readonly { label: string; value: Period }[] = [
    { label: 'Hoy', value: { kind: 'today' } },
    { label: 'Esta semana', value: { kind: 'week' } },
    { label: 'Este mes', value: { kind: 'month', offset: 0 } },
    { label: 'Mes anterior', value: { kind: 'month', offset: -1 } },
  ];

  protected readonly range = computed<DateRange>(() => {
    const period = this.period();
    const today = this.today();
    switch (period.kind) {
      case 'today':
        return { from: today, to: today };
      case 'week':
        return getWeekRange(today);
      case 'month':
        return getMonthRange(addMonths(toMonthKey(today), period.offset));
      case 'custom':
        return getCustomRange(period.range.from, period.range.to);
    }
  });
  /** Extremos tal como se escribieron: reordenarlos en los campos estorba a quien aún teclea. */
  protected readonly typedRange = computed(() => {
    const period = this.period();
    return period.kind === 'custom' ? period.range : this.range();
  });
  protected readonly title = computed(() => {
    const { from, to } = this.range();
    switch (this.period().kind) {
      case 'today':
        return 'Hoy';
      case 'month':
        return formatMonth(toMonthKey(from));
      default:
        return `${formatShortDate(from)} – ${formatShortDate(to)}`;
    }
  });
  /** Desplazamiento del mes mostrado, o `null` si el periodo no es un mes. */
  protected readonly monthOffset = computed(() => {
    const period = this.period();
    return period.kind === 'month' ? period.offset : null;
  });

  protected readonly categoryGroups = computed(() => {
    const sorted = [...this.ledger.categories()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return [
      { label: 'Gastos', categories: sorted.filter(({ kind }) => kind === 'expense') },
      { label: 'Ingresos', categories: sorted.filter(({ kind }) => kind === 'income') },
    ];
  });
  protected readonly hasFilters = computed(() => !!this.categoryId() || !!this.accountId());

  protected readonly filtered = computed(() =>
    filterTransactions(this.ledger.transactions(), {
      range: this.range(),
      categoryId: this.categoryId(),
      accountId: this.accountId(),
    }),
  );
  protected readonly flows = computed(() => computeFlow(this.ledger.accounts(), this.filtered()));

  private readonly limit = linkedSignal<unknown, number>({
    source: () => [this.range(), this.categoryId(), this.accountId()],
    computation: () => PAGE_SIZE,
  });
  protected readonly visible = computed(() => this.filtered().slice(0, this.limit()));

  protected isSelected(value: Period): boolean {
    const period = this.period();
    return period.kind === 'month' && value.kind === 'month'
      ? period.offset === value.offset
      : period.kind === value.kind;
  }

  protected moveMonth(count: number): void {
    this.period.set({ kind: 'month', offset: (this.monthOffset() ?? 0) + count });
  }

  /** Parte del periodo visible, para ajustarlo en vez de empezar de cero. */
  protected selectCustom(): void {
    const { from, to } = this.range();
    const today = this.today();
    this.period.set({ kind: 'custom', range: { from, to: to < today ? to : today } });
  }

  protected setRange(from: string, to: string): void {
    if (isIsoDate(from) && isIsoDate(to)) {
      this.period.set({ kind: 'custom', range: { from, to } });
    }
  }

  protected clearFilters(): void {
    this.categoryId.set('');
    this.accountId.set('');
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + PAGE_SIZE);
  }
}
