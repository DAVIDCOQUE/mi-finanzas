import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonTitle, IonToolbar, NavController,
} from '@ionic/angular';
import { map } from 'rxjs';
import { Account, AccountType, CURRENCIES, CurrencyCode, EntityData } from '../../core/models';
import { AccountService } from '../../core/services/account.service';
import { LedgerService } from '../../core/services/ledger.service';
import { NotificationService } from '../../core/services/notification.service';
import { parseAmount, toAmountText } from '../../core/utils/money';
import { CreditCardDetails, validateAccount, validateCreditCard } from '../../core/utils/rules';
import { ACCOUNT_TYPES } from '../../shared/account-types';
import { AmountInput } from '../../shared/components/amount-input';
import { ChoiceGroup } from '../../shared/components/choice-group';
import { MoneyPipe } from '../../shared/pipes/money.pipe';
import { injectClosePage } from '../../shared/utils/close-page';

const SUGGESTIONS: readonly { name: string; type: AccountType; currency: CurrencyCode }[] = [
  { name: 'Davivienda', type: 'bank', currency: 'COP' },
  { name: 'Nequi', type: 'wallet', currency: 'COP' },
  { name: 'Efectivo', type: 'cash', currency: 'COP' },
  { name: 'OKX', type: 'investment', currency: 'USDT' },
  { name: 'Tarjeta Davivienda', type: 'credit', currency: 'COP' },
  { name: 'RappiCard', type: 'credit', currency: 'COP' },
];

@Component({
  selector: 'app-account-form-page',
  imports: [
    AmountInput, ChoiceGroup, IonBackButton, IonButton, IonButtons, IonContent, IonFooter,
    IonHeader, IonTitle, IonToolbar, MoneyPipe, ReactiveFormsModule,
  ],
  templateUrl: './account-form.page.html',
})
export class AccountFormPage {
  private readonly ledger = inject(LedgerService);
  private readonly service = inject(AccountService);
  private readonly notifications = inject(NotificationService);
  private readonly navigation = inject(NavController);
  private readonly close = injectClosePage('/tabs/accounts');
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: '',
    type: 'bank' as AccountType,
    currency: 'COP' as CurrencyCode,
    initialBalance: '',
    creditLimit: '',
    statementDay: '',
    paymentDueDay: '',
    installments: '',
  });
  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly current = signal<Account | null>(null);
  protected readonly loaded = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);

  protected readonly isCredit = computed(() => this.value().type === 'credit');
  protected readonly currency = computed(() => this.value().currency);
  protected readonly balance = computed(() => this.ledger.balances().get(this.id ?? '') ?? 0);
  protected readonly hasTransactions = computed(() =>
    this.ledger
      .transactions()
      .some((t) => t.accountId === this.id || (t.type === 'transfer' && t.toAccountId === this.id)),
  );

  protected readonly suggestions = computed(() => {
    const names = new Set(this.ledger.accounts().map((account) => account.name));
    return this.id ? [] : SUGGESTIONS.filter(({ name }) => !names.has(name));
  });
  /** Una tarjeta no cambia de tipo, y las demás cuentas no se convierten en tarjeta. */
  protected readonly typeChoices = computed(() => {
    const current = this.current();
    return (Object.keys(ACCOUNT_TYPES) as AccountType[])
      .filter((type) => !current || (type === 'credit') === (current.type === 'credit'))
      .map((id) => ({ id, ...ACCOUNT_TYPES[id] }));
  });
  protected readonly currencyChoices = Object.values(CURRENCIES).map(({ code }) => ({
    id: code,
    label: code,
  }));

  private readonly data = computed<EntityData<Account>>(() => {
    const { name, type, currency, initialBalance } = this.value();
    const amount = initialBalance ? (parseAmount(initialBalance, currency) ?? NaN) : 0;
    const current = this.current();
    // Un saldo inicial con signo contrario al habitual conserva su signo si no se modifica el importe.
    const keepsStored = current?.currency === currency && Math.abs(current.initialBalance) === amount;
    const signed = type === 'credit' && amount !== 0 ? -amount : amount;
    return {
      name,
      type,
      currency,
      initialBalance: keepsStored ? current.initialBalance : signed,
      isActive: current?.isActive ?? true,
    };
  });
  /** Solo existe en tarjetas de crédito. */
  private readonly details = computed<CreditCardDetails | undefined>(() => {
    const { type, currency, creditLimit, statementDay, paymentDueDay, installments } = this.value();
    if (type !== 'credit') {
      return undefined;
    }
    return {
      creditLimit: parseAmount(creditLimit, currency) ?? 0,
      statementDay: Number(statementDay),
      paymentDueDay: Number(paymentDueDay),
      ...(installments.trim() ? { installments: Number(installments) } : {}),
    };
  });
  protected readonly problem = computed(() => {
    const details = this.details();
    return (
      validateAccount(this.data(), {
        accounts: this.ledger.accounts(),
        current: this.current(),
        hasTransactions: this.hasTransactions(),
      }) ?? (details ? validateCreditCard(details) : null)
    );
  });

  constructor() {
    effect(() => {
      if (this.ledger.ready()) {
        untracked(() => this.initialize());
      }
    });
  }

  protected applySuggestion(suggestion: (typeof SUGGESTIONS)[number]): void {
    this.form.patchValue(suggestion);
  }

  protected async save(): Promise<void> {
    this.submitted.set(true);
    if (this.problem() || this.saving()) {
      return;
    }
    await this.run(
      () => this.service.save(this.data(), this.id ?? undefined, this.details()),
      'Cuenta guardada',
    );
  }

  protected async remove(): Promise<void> {
    const account = this.current();
    if (
      account &&
      (await this.notifications.confirm('Eliminar cuenta', `Se eliminará «${account.name}».`, 'Eliminar'))
    ) {
      // La pantalla anterior puede ser el detalle de esta misma tarjeta.
      const leave = () => void this.navigation.navigateRoot('/tabs/accounts', { replaceUrl: true });
      await this.run(() => this.service.remove(account.id), 'Cuenta eliminada', leave);
    }
  }

  protected async toggleActive(): Promise<void> {
    const account = this.current();
    if (!account) {
      return;
    }
    const isActive = !account.isActive;
    const message = 'Su saldo dejará de contar en los totales. El historial se conserva.';
    if (isActive || (await this.notifications.confirm('Desactivar cuenta', message, 'Desactivar'))) {
      await this.run(
        () => this.service.save({ ...account, isActive }, account.id),
        isActive ? 'Cuenta reactivada' : 'Cuenta desactivada',
      );
    }
  }

  private initialize(): void {
    if (this.loaded()) {
      return;
    }
    if (this.id) {
      const account = this.ledger.accountsById().get(this.id);
      if (!account) {
        this.close();
        return;
      }
      const { name, type, currency, initialBalance } = account;
      this.current.set(account);
      this.form.patchValue({ name, type, currency, initialBalance: toAmountText(initialBalance, currency) });
      const card = this.ledger.creditCardsByAccount().get(account.id);
      if (card) {
        this.form.patchValue({
          creditLimit: toAmountText(card.creditLimit, currency),
          statementDay: String(card.statementDay),
          paymentDueDay: String(card.paymentDueDay),
          installments: card.installments ? String(card.installments) : '',
        });
      }
      if (this.hasTransactions()) {
        this.form.controls.currency.disable();
      }
    }
    this.loaded.set(true);
  }

  private async run(
    action: () => Promise<unknown>,
    message: string,
    leave: () => void = this.close,
  ): Promise<void> {
    this.saving.set(true);
    try {
      await action();
      leave();
      await this.notifications.showSuccess(message);
    } finally {
      this.saving.set(false);
    }
  }
}
