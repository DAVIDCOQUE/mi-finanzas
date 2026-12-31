import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonTitle, IonToolbar,
} from '@ionic/angular';
import { map } from 'rxjs';
import { EntityData, RecurringExpense } from '../../core/models';
import { LedgerService } from '../../core/services/ledger.service';
import { NotificationService } from '../../core/services/notification.service';
import { RecurringExpenseService } from '../../core/services/recurring-expense.service';
import { SettingsService } from '../../core/services/settings.service';
import { parseAmount, toAmountText } from '../../core/utils/money';
import { validateRecurring } from '../../core/utils/rules';
import { ACCOUNT_TYPES } from '../../shared/account-types';
import { AmountInput } from '../../shared/components/amount-input';
import { Choice, ChoiceGroup } from '../../shared/components/choice-group';
import { injectClosePage } from '../../shared/utils/close-page';

@Component({
  selector: 'app-recurring-form-page',
  imports: [
    AmountInput, ChoiceGroup, IonBackButton, IonButton, IonButtons, IonContent, IonFooter,
    IonHeader, IonTitle, IonToolbar, ReactiveFormsModule,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/recurring" text="" aria-label="Volver" />
        </ion-buttons>
        <ion-title>{{ current() ? 'Editar gasto fijo' : 'Nuevo gasto fijo' }}</ion-title>
        @if (current(); as item) {
          <ion-buttons slot="end">
            <ion-button color="danger" [disabled]="saving()" (click)="remove(item)">Eliminar</ion-button>
          </ion-buttons>
        }
      </ion-toolbar>
    </ion-header>

    <ion-content class="app-page">
      @if (loaded()) {
        <form class="app-form" [formGroup]="form" (ngSubmit)="save()">
          <label class="app-field">
            <span>Nombre</span>
            <input
              type="text"
              formControlName="name"
              maxlength="60"
              placeholder="Por ejemplo, arriendo"
              autocomplete="off"
            />
          </label>
          <app-amount-input label="Importe habitual" formControlName="amount" [currency]="currency()" />
          <label class="app-field">
            <span>Día de pago (1 a 31)</span>
            <input type="text" inputmode="numeric" formControlName="dueDay" maxlength="2" autocomplete="off" />
          </label>
          <app-choice-group
            label="Se paga con"
            formControlName="accountId"
            [choices]="accountChoices()"
            [singleRow]="true"
          />
          <app-choice-group label="Categoría" formControlName="categoryId" [choices]="categoryChoices()" />
          @if (current(); as item) {
            <div class="app-secondary-actions">
              <ion-button fill="clear" [disabled]="saving()" (click)="toggle(item)">
                {{ item.isActive ? 'Desactivar' : 'Activar' }}
              </ion-button>
            </div>
          }
        </form>
      }
    </ion-content>

    <ion-footer class="ion-no-border app-form-footer">
      @if (submitted() && problem(); as message) {
        <p role="alert">{{ message }}</p>
      }
      <ion-button expand="block" [disabled]="!loaded() || saving()" (click)="save()">Guardar</ion-button>
    </ion-footer>
  `,
})
export class RecurringFormPage {
  private readonly ledger = inject(LedgerService);
  private readonly service = inject(RecurringExpenseService);
  private readonly settings = inject(SettingsService);
  private readonly notifications = inject(NotificationService);
  private readonly close = injectClosePage('/recurring');
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: '', amount: '', dueDay: '', accountId: '', categoryId: '',
  });
  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly current = signal<RecurringExpense | null>(null);
  protected readonly loaded = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);

  protected readonly currency = computed(
    () => this.ledger.accountsById().get(this.value().accountId)?.currency ?? this.settings.mainCurrency(),
  );
  protected readonly accountChoices = computed<Choice[]>(() =>
    this.ledger
      .accounts()
      .filter(({ id, isActive }) => isActive || id === this.current()?.accountId)
      .map(({ id, name, type }) => ({ id, label: name, icon: ACCOUNT_TYPES[type].icon })),
  );
  protected readonly categoryChoices = computed<Choice[]>(() =>
    this.ledger
      .categories()
      .filter(({ id, kind, isActive }) => kind === 'expense' && (isActive || id === this.current()?.categoryId))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
      .map(({ id, name, icon, color }) => ({ id, label: name, icon, color })),
  );

  private readonly data = computed<EntityData<RecurringExpense>>(() => {
    const { name, amount, dueDay, accountId, categoryId } = this.value();
    return {
      name,
      accountId,
      categoryId,
      amount: parseAmount(amount, this.currency()) ?? 0,
      dueDay: /^\d+$/.test(dueDay.trim()) ? Number(dueDay) : 0,
      isActive: this.current()?.isActive ?? true,
    };
  });
  protected readonly problem = computed(() =>
    validateRecurring(
      this.data(),
      {
        accounts: this.ledger.accounts(),
        categories: this.ledger.categories(),
        recurring: this.ledger.recurring(),
      },
      this.id ?? undefined,
    ),
  );

  constructor() {
    effect(() => {
      if (this.ledger.ready()) {
        untracked(() => this.initialize());
      }
    });
  }

  protected async save(): Promise<void> {
    this.submitted.set(true);
    if (this.problem() || this.saving()) {
      return;
    }
    await this.run(() => this.service.save(this.data(), this.id ?? undefined), 'Gasto fijo guardado');
  }

  protected async toggle({ id, createdAt, updatedAt, ...data }: RecurringExpense): Promise<void> {
    const isActive = !data.isActive;
    await this.run(
      () => this.service.save({ ...data, isActive }, id),
      isActive ? 'Gasto fijo activado' : 'Gasto fijo desactivado',
    );
  }

  protected async remove({ id }: RecurringExpense): Promise<void> {
    const message = 'Los pagos que ya registraste se conservan.';
    if (await this.notifications.confirm('Eliminar gasto fijo', message, 'Eliminar')) {
      await this.run(() => this.service.remove(id), 'Gasto fijo eliminado');
    }
  }

  private initialize(): void {
    if (this.loaded()) {
      return;
    }
    if (this.id) {
      const item = this.ledger.recurring().find(({ id }) => id === this.id);
      if (!item) {
        this.close();
        return;
      }
      this.current.set(item);
      const currency = this.ledger.accountsById().get(item.accountId)?.currency ?? this.settings.mainCurrency();
      this.form.setValue({
        name: item.name,
        amount: toAmountText(item.amount, currency),
        dueDay: String(item.dueDay),
        accountId: item.accountId,
        categoryId: item.categoryId,
      });
    }
    this.loaded.set(true);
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
