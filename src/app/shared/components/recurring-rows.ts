import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonIcon, IonRouterLinkWithHref } from '@ionic/angular';
import { LedgerService } from '../../core/services/ledger.service';
import { NotificationService } from '../../core/services/notification.service';
import { RecurringExpenseService } from '../../core/services/recurring-expense.service';
import { formatShortDate } from '../../core/utils/date';
import { formatMoney } from '../../core/utils/money';
import { RecurringStatus } from '../../core/utils/recurring';
import { MoneyPipe } from '../pipes/money.pipe';

/** Gastos fijos de un mes. Al marcar uno como pagado se registra el gasto y baja el saldo. */
@Component({
  selector: 'app-recurring-rows',
  imports: [IonButton, IonIcon, IonRouterLinkWithHref, MoneyPipe, RouterLink],
  template: `
    <ul class="app-rows" [class.app-card]="!flat()">
      @for (row of rows(); track row.key) {
        <li>
          <a class="app-row" [routerLink]="['/recurring', row.id]" routerDirection="forward">
            <ion-icon class="app-tinted-icon" [name]="row.icon" [style.color]="row.color" aria-hidden="true" />
            <span class="app-row-text">
              <span class="app-row-title">{{ row.name }}</span>
              <span class="app-row-detail">
                {{ row.amount | money: row.currency }} ·
                <span [class.overdue]="row.isOverdue">{{ row.note }}</span>
              </span>
            </span>
          </a>
          @if (row.paymentId) {
            <a
              class="paid"
              [routerLink]="['/transactions', row.paymentId]"
              routerDirection="forward"
              [attr.aria-label]="'Pagado: corregir o deshacer el pago de ' + row.name"
            >
              <ion-icon name="checkmark-circle-outline" aria-hidden="true" /> Pagado
              <ion-icon name="chevron-forward-outline" aria-hidden="true" />
            </a>
          } @else {
            <ion-button
              size="small"
              fill="outline"
              [disabled]="saving()"
              [attr.aria-label]="'Marcar ' + row.name + ' como pagado'"
              (click)="pay(row)"
            >
              Ya pagué
            </ion-button>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      padding: 0;
    }
    li {
      display: flex;
      align-items: center;
      padding-inline-end: 12px;
    }
    .app-row {
      flex: 1;
      min-width: 0;
    }
    ion-button {
      flex: none;
      margin: 0;
    }
    .paid {
      display: inline-flex;
      flex: none;
      align-items: center;
      gap: 4px;
      min-height: 44px;
      font-size: 0.88rem;
      text-decoration: none;
      color: var(--app-income);
    }
    .paid ion-icon {
      font-size: 18px;
    }
    .overdue {
      color: var(--app-expense);
    }
  `,
})
export class RecurringRows {
  readonly statuses = input.required<readonly RecurringStatus[]>();
  /** Sin tarjeta propia, para incluirlas dentro de otra. */
  readonly flat = input(false);
  private readonly ledger = inject(LedgerService);
  private readonly service = inject(RecurringExpenseService);
  private readonly notifications = inject(NotificationService);
  protected readonly saving = signal(false);

  protected readonly rows = computed(() =>
    this.statuses().map(({ item, month, dueDate, state, payment }) => {
      const account = this.ledger.accountsById().get(payment?.accountId ?? item.accountId);
      const category = this.ledger.categoriesById().get(item.categoryId);
      const date = formatShortDate(payment?.date ?? dueDate);
      return {
        key: `${item.id} ${month}`,
        id: item.id,
        month,
        name: item.name,
        amount: payment?.amount ?? item.amount,
        currency: account?.currency ?? 'COP',
        accountName: account?.name ?? '',
        icon: category?.icon ?? 'ellipsis-horizontal-outline',
        color: category?.color ?? null,
        // El pago se corrige o se deshace desde su movimiento.
        paymentId: payment?.id,
        isOverdue: state === 'overdue',
        note: {
          paid: `el ${date}`,
          overdue: `venció el ${date}`,
          pending: `vence el ${date}`,
          later: 'desde el próximo mes',
        }[state],
      };
    }),
  );

  protected async pay(row: { id: string; month: string; accountName: string }): Promise<void> {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    try {
      const { amount, accountId } = await this.service.pay(row.id, row.month);
      const currency = this.ledger.accountsById().get(accountId)?.currency ?? 'COP';
      await this.notifications.showSuccess(`Pagado: ${formatMoney(amount, currency)} de ${row.accountName}`);
    } finally {
      this.saving.set(false);
    }
  }
}
