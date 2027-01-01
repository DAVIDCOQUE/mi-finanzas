import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonLabel,
  IonRouterLink, IonSegment, IonSegmentButton, IonTitle, IonToolbar, ViewDidEnter,
} from '@ionic/angular';
import { map } from 'rxjs';
import { Account, EntityData, Transaction, TransactionType } from '../../core/models';
import { ClockService } from '../../core/services/clock.service';
import { LedgerService } from '../../core/services/ledger.service';
import { NotificationService } from '../../core/services/notification.service';
import { SettingsService } from '../../core/services/settings.service';
import { TransactionService } from '../../core/services/transaction.service';
import { computeBudgets } from '../../core/utils/budgets';
import { getInstallmentAmount } from '../../core/utils/credit-cards';
import { toMonthKey } from '../../core/utils/date';
import { parseAmount, toAmountText } from '../../core/utils/money';
import { validateTransaction } from '../../core/utils/rules';
import { countCategoryUse } from '../../core/utils/usage';
import { ACCOUNT_TYPES } from '../../shared/account-types';
import { AmountInput } from '../../shared/components/amount-input';
import { BudgetMeter } from '../../shared/components/budget-meter';
import { Choice, ChoiceGroup } from '../../shared/components/choice-group';
import { EmptyState } from '../../shared/components/empty-state';
import { Keypad } from '../../shared/components/keypad';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { injectClosePage } from '../../shared/utils/close-page';

const KEYPAD_RETURN_MS = 250;

const SAVED_MESSAGES: Readonly<Record<TransactionType, string>> = {
  expense: 'Gasto guardado',
  income: 'Ingreso guardado',
  transfer: 'Transferencia guardada',
};

@Component({
  selector: 'app-transaction-form-page',
  imports: [
    AmountInput, BudgetMeter, ChoiceGroup, EmptyState, IonBackButton, IonButton, IonButtons, IonContent,
    IonFooter, IonHeader, IonLabel, IonRouterLink, IonSegment, IonSegmentButton, IonTitle,
    IonToolbar, Keypad, MoneyPipe, ReactiveFormsModule, RouterLink,
  ],
  templateUrl: './transaction-form.page.html',
  styles: `
    .budget {
      margin-bottom: 8px;
    }
  `,
})
export class TransactionFormPage implements ViewDidEnter {
  protected readonly ledger = inject(LedgerService);
  private readonly service = inject(TransactionService);
  private readonly settings = inject(SettingsService);
  private readonly notifications = inject(NotificationService);
  private readonly close = injectClosePage('/tabs/transactions');
  private readonly route = inject(ActivatedRoute).snapshot;
  protected readonly id = this.route.paramMap.get('id');

  protected readonly types: readonly { value: TransactionType; label: string }[] = [
    { value: 'expense', label: 'Gasto' },
    { value: 'income', label: 'Ingreso' },
    { value: 'transfer', label: 'Transferencia' },
  ];
  protected readonly today = inject(ClockService).today;

  protected readonly form = inject(NonNullableFormBuilder).group({
    type: 'expense' as TransactionType,
    amount: '',
    toAmount: '',
    installments: '1',
    accountId: '',
    toAccountId: '',
    categoryId: '',
    description: '',
    date: this.today(),
  });
  protected readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  /** Cuenta que va primero en la lista, para que siempre quede a la vista. */
  private readonly preferredAccountId = signal<string | null>(null);
  private readonly original = signal<Transaction | null>(null);
  protected readonly loaded = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  /** Al escribir texto se abre el teclado del sistema y el propio estorba. */
  protected readonly editingText = signal(false);
  private editingTimer?: ReturnType<typeof setTimeout>;

  private readonly amountInput = viewChild<AmountInput>('amountInput');
  private readonly toAmountInput = viewChild<AmountInput>('toAmountInput');
  protected readonly activeAmount = signal<'amount' | 'toAmount'>('amount');

  private readonly account = computed(() => this.ledger.accountsById().get(this.value().accountId));
  private readonly target = computed(() => this.ledger.accountsById().get(this.value().toAccountId));
  protected readonly currency = computed(() => this.account()?.currency ?? this.settings.mainCurrency());
  protected readonly targetCurrency = computed(() => this.target()?.currency ?? this.currency());
  protected readonly isCrossCurrency = computed(
    () => this.value().type === 'transfer' && this.targetCurrency() !== this.currency(),
  );

  protected readonly title = computed(() => {
    if (this.id) {
      return 'Editar movimiento';
    }
    return this.isCardPayment() ? 'Pagar tarjeta' : 'Registrar';
  });
  private readonly isCardPayment = computed(
    () => this.value().type === 'transfer' && this.target()?.type === 'credit',
  );
  /** Deuda completa de la tarjeta de destino, para pagarla con un toque. */
  protected readonly payoffAmount = computed(() => {
    const target = this.target();
    if (this.id || !target || !this.isCardPayment() || this.isCrossCurrency()) {
      return 0;
    }
    return Math.max(0, -(this.ledger.balances().get(target.id) ?? 0));
  });

  protected readonly isCardPurchase = computed(
    () => this.value().type === 'expense' && this.account()?.type === 'credit',
  );
  protected readonly monthlyAmount = computed(() => {
    const data = this.data();
    const installments = data.type === 'expense' ? (data.installments ?? 0) : 0;
    return installments > 1 ? getInstallmentAmount(data.amount, installments, this.currency()) : 0;
  });
  /** Próximo pago pendiente, si es menor que la deuda completa. */
  protected readonly installmentAmount = computed(() => {
    const pending = this.ledger.cardPayments().get(this.value().toAccountId)?.pending ?? 0;
    return pending < this.payoffAmount() ? pending : 0;
  });

  protected readonly accountChoices = computed(() =>
    this.selectableAccounts()
      .filter((account) => this.value().type !== 'income' || account.type !== 'credit')
      .map(toAccountChoice),
  );
  protected readonly targetChoices = computed(() =>
    this.selectableAccounts()
      .filter((account) => account.id !== this.value().accountId)
      .map(toAccountChoice),
  );
  /** Primero las que tienen presupuesto ese mes, y después las más usadas. */
  protected readonly categoryChoices = computed<Choice[]>(() => {
    const { type, date } = this.value();
    const month = toMonthKey(date);
    const budgeted = new Set(
      this.ledger.budgets().filter((budget) => budget.month === month).map(({ categoryId }) => categoryId),
    );
    const uses = countCategoryUse(this.ledger.transactions());
    return this.ledger
      .categories()
      .filter((c) => c.kind === type && (c.isActive || c.id === this.originalCategoryId()))
      .sort(
        (a, b) =>
          Number(budgeted.has(b.id)) - Number(budgeted.has(a.id)) ||
          (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'es'),
      )
      .map(({ id, name, icon, color }) => ({ id, label: name, icon, color }));
  });

  private readonly data = computed<EntityData<Transaction>>(() => {
    const value = this.value();
    const base = {
      amount: parseAmount(value.amount, this.currency()) ?? 0,
      accountId: value.accountId,
      description: value.description,
      date: value.date,
    };
    if (value.type !== 'transfer') {
      const original = this.original();
      // Al corregir el pago de un gasto fijo, el mes sigue figurando como pagado.
      const paid =
        value.type === 'expense' && original?.type === 'expense' && original.recurringId
          ? { recurringId: original.recurringId, recurringMonth: original.recurringMonth }
          : {};
      const installments = value.installments.trim();
      const plan = this.isCardPurchase() && installments ? { installments: Number(installments) } : {};
      return { ...base, type: value.type, categoryId: value.categoryId, ...paid, ...plan };
    }
    const toAmount = this.isCrossCurrency()
      ? (parseAmount(value.toAmount, this.targetCurrency()) ?? 0)
      : base.amount;
    return { ...base, type: 'transfer', toAccountId: value.toAccountId, toAmount };
  });
  protected readonly problem = computed(() =>
    validateTransaction(this.data(), {
      accounts: this.ledger.accounts(),
      categories: this.ledger.categories(),
      today: this.today(),
    }),
  );

  /** Presupuesto elegido, contando ya el gasto que se está escribiendo. */
  protected readonly budgetStatus = computed(() => {
    const data = this.data();
    const currency = this.settings.mainCurrency();
    if (data.type !== 'expense' || this.currency() !== currency) {
      return null;
    }
    const { categoryId } = data;
    const others = this.ledger.transactions().filter(({ id }) => id !== this.id);
    const [status] = computeBudgets(
      this.ledger.budgets().filter((budget) => budget.categoryId === categoryId),
      this.ledger.accounts(),
      [...others, { ...data, id: '', createdAt: '', updatedAt: '' }],
      toMonthKey(data.date),
      currency,
    );
    return status ?? null;
  });

  constructor() {
    effect(() => {
      if (this.ledger.ready()) {
        untracked(() => this.initialize());
      }
    });
    // Si el formulario quedó abierto desde ayer, la fecha propuesta avanza con el día.
    effect(() => {
      const today = this.today();
      const { date } = this.form.controls;
      if (!this.id && date.pristine) {
        untracked(() => date.setValue(today));
      }
    });
  }

  ionViewDidEnter(): void {
    if (!this.id) {
      this.amountInput()?.focus();
    }
  }

  protected startEditing(): void {
    clearTimeout(this.editingTimer);
    this.editingText.set(true);
  }

  /** Espera a que termine el toque: si el teclado vuelve antes, tapa lo que se está tocando. */
  protected endEditing(): void {
    clearTimeout(this.editingTimer);
    this.editingTimer = setTimeout(() => this.editingText.set(false), KEYPAD_RETURN_MS);
  }

  protected setType(value: unknown): void {
    const type = this.types.find((option) => option.value === value)?.value;
    if (!type || type === this.form.controls.type.value) {
      return;
    }
    // La categoría depende del tipo, y un ingreso no puede ir a una tarjeta.
    const keepsAccount = type !== 'income' || this.account()?.type !== 'credit';
    this.form.patchValue({
      type,
      categoryId: '',
      toAccountId: '',
      accountId: keepsAccount ? this.form.controls.accountId.value : '',
    });
    this.activeAmount.set('amount');
  }

  protected onAccountChange(): void {
    const { accountId, toAccountId } = this.form.getRawValue();
    if (accountId === toAccountId) {
      this.form.controls.toAccountId.setValue('');
    }
  }

  protected payInFull(): void {
    this.form.controls.amount.setValue(toAmountText(this.payoffAmount(), this.currency()));
  }

  protected payInstallment(): void {
    this.form.controls.amount.setValue(toAmountText(this.installmentAmount(), this.currency()));
  }

  protected pressKey(key: string): void {
    const useTarget = this.activeAmount() === 'toAmount' && this.isCrossCurrency();
    (useTarget ? this.toAmountInput() : this.amountInput())?.press(key);
  }

  protected async save(): Promise<void> {
    this.submitted.set(true);
    if (this.problem() || this.saving()) {
      return;
    }
    const data = this.data();
    await this.run(async () => {
      await this.service.save(data, this.id ?? undefined);
      if (!this.id) {
        await this.settings.setLastAccount(data.accountId);
      }
    }, SAVED_MESSAGES[data.type]);
  }

  protected async remove(): Promise<void> {
    const { id } = this;
    if (
      id &&
      (await this.notifications.confirm(
        'Eliminar movimiento',
        'Los saldos se recalcularán sin él. No se puede deshacer.',
        'Eliminar',
      ))
    ) {
      await this.run(() => this.service.remove(id), 'Movimiento eliminado');
    }
  }

  private initialize(): void {
    if (this.loaded()) {
      return;
    }
    if (this.id) {
      const transaction = this.ledger.transactions().find(({ id }) => id === this.id);
      if (!transaction) {
        this.close();
        return;
      }
      this.original.set(transaction);
      this.preferredAccountId.set(transaction.accountId);
      this.form.patchValue(this.toFormValue(transaction));
    } else {
      this.applyDefaults();
    }
    this.loaded.set(true);
  }

  /** Parte de la última cuenta usada, o de la compra o el pago que se pidió desde una tarjeta. */
  private applyDefaults(): void {
    const params = this.route.queryParamMap;
    const accounts = this.selectableAccounts();
    const target = accounts.find(({ id }) => id === params.get('payTo'));
    const sources = target
      ? accounts.filter(({ type, currency }) => type !== 'credit' && currency === target.currency)
      : accounts;
    const source =
      sources.find(({ id }) => id === params.get('account')) ??
      sources.find(({ id }) => id === this.settings.lastAccountId()) ??
      sources[0];
    this.preferredAccountId.set(source?.id ?? null);
    this.form.patchValue({
      type: target ? 'transfer' : 'expense',
      accountId: source?.id ?? '',
      toAccountId: target?.id ?? '',
      categoryId: target ? '' : (params.get('category') ?? ''),
    });
  }

  private toFormValue(transaction: Transaction) {
    const { type, accountId, amount, description, date } = transaction;
    const currencyOf = (id: string) =>
      this.ledger.accountsById().get(id)?.currency ?? this.settings.mainCurrency();
    const common = { type, accountId, description, date, amount: toAmountText(amount, currencyOf(accountId)) };
    if (transaction.type !== 'transfer') {
      const installments =
        transaction.type === 'expense' && this.ledger.accountsById().get(accountId)?.type === 'credit'
          ? String(transaction.installments ?? '')
          : '1';
      return { ...common, categoryId: transaction.categoryId, installments };
    }
    const { toAccountId, toAmount } = transaction;
    return { ...common, toAccountId, toAmount: toAmountText(toAmount, currencyOf(toAccountId)) };
  }

  /** Cuentas activas, más las del movimiento que se edita. La preseleccionada va primero. */
  private selectableAccounts(): Account[] {
    const original = this.original();
    const used = original
      ? [original.accountId, original.type === 'transfer' ? original.toAccountId : '']
      : [];
    const first = this.preferredAccountId();
    return this.ledger
      .accounts()
      .filter(({ id, isActive }) => isActive || used.includes(id))
      .sort((a, b) => Number(b.id === first) - Number(a.id === first));
  }

  private originalCategoryId(): string | null {
    const original = this.original();
    return original && original.type !== 'transfer' ? original.categoryId : null;
  }

  private async run(action: () => Promise<unknown>, message: string): Promise<void> {
    this.saving.set(true);
    try {
      await action();
      this.close();
      await this.notifications.showSuccess(message);
    } finally {
      this.saving.set(false);
    }
  }
}

function toAccountChoice({ id, name, type }: Account): Choice {
  return { id, label: name, icon: ACCOUNT_TYPES[type].icon };
}
