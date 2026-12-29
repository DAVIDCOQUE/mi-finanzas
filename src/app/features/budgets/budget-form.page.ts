import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonTitle, IonToolbar,
} from '@ionic/angular';
import { map } from 'rxjs';
import { Budget } from '../../core/models';
import { BudgetService } from '../../core/services/budget.service';
import { LedgerService } from '../../core/services/ledger.service';
import { NotificationService } from '../../core/services/notification.service';
import { SettingsService } from '../../core/services/settings.service';
import { formatMonth, isIsoDate, todayIso, toMonthKey } from '../../core/utils/date';
import { parseAmount, toAmountText } from '../../core/utils/money';
import { validateBudget } from '../../core/utils/rules';
import { AmountInput } from '../../shared/components/amount-input';
import { Choice, ChoiceGroup } from '../../shared/components/choice-group';
import { injectClosePage } from '../../shared/utils/close-page';

@Component({
  selector: 'app-budget-form-page',
  imports: [
    AmountInput, ChoiceGroup, IonBackButton, IonButton, IonButtons, IonContent, IonFooter,
    IonHeader, IonTitle, IonToolbar, ReactiveFormsModule,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/budgets" text="" aria-label="Volver" />
        </ion-buttons>
        <ion-title>{{ current() ? 'Editar presupuesto' : 'Nuevo presupuesto' }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="app-page">
      @if (loaded()) {
        <form class="app-form" [formGroup]="form" (ngSubmit)="save()">
          <app-amount-input
            [label]="'Límite para ' + monthTitle()"
            formControlName="amount"
            [currency]="currency()"
          />
          <app-choice-group
            label="Categoría"
            formControlName="categoryId"
            [choices]="categoryChoices()"
          />
          @if (current(); as budget) {
            <div class="app-secondary-actions">
              <ion-button fill="clear" color="danger" [disabled]="saving()" (click)="remove(budget)">
                Eliminar presupuesto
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
export class BudgetFormPage {
  private readonly ledger = inject(LedgerService);
  private readonly service = inject(BudgetService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly close = injectClosePage('/budgets');
  private readonly id = this.route.paramMap.get('id');
  protected readonly currency = inject(SettingsService).mainCurrency;

  protected readonly form = inject(NonNullableFormBuilder).group({ amount: '', categoryId: '' });
  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly current = signal<Budget | null>(null);
  protected readonly loaded = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);

  private readonly month = computed(() => this.current()?.month ?? this.requestedMonth());
  protected readonly monthTitle = computed(() => formatMonth(this.month()).toLocaleLowerCase('es'));

  /** Categorías de gasto activas que aún no tienen presupuesto en el mes. */
  protected readonly categoryChoices = computed<Choice[]>(() => {
    const current = this.current();
    const used = new Set(
      this.ledger
        .budgets()
        .filter(({ id, month }) => month === this.month() && id !== current?.id)
        .map(({ categoryId }) => categoryId),
    );
    return this.ledger
      .categories()
      .filter(({ id, kind, isActive }) => kind === 'expense' && !used.has(id) && (isActive || id === current?.categoryId))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
      .map(({ id, name, icon, color }) => ({ id, label: name, icon, color }));
  });

  private readonly data = computed(() => ({
    categoryId: this.value().categoryId,
    month: this.month(),
    amount: parseAmount(this.value().amount, this.currency()) ?? 0,
  }));
  protected readonly problem = computed(() =>
    validateBudget(this.data(), this.ledger.budgets(), this.ledger.categories(), this.id ?? undefined),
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
    await this.run(() => this.service.save(this.data(), this.id ?? undefined), 'Presupuesto guardado');
  }

  protected async remove(budget: Budget): Promise<void> {
    const message = 'Los movimientos de la categoría se conservan.';
    if (await this.notifications.confirm('Eliminar presupuesto', message, 'Eliminar')) {
      await this.run(() => this.service.remove(budget.id), 'Presupuesto eliminado');
    }
  }

  private requestedMonth(): string {
    const month = this.route.queryParamMap.get('month') ?? '';
    return isIsoDate(`${month}-01`) ? month : toMonthKey(todayIso());
  }

  private initialize(): void {
    if (this.loaded()) {
      return;
    }
    if (this.id) {
      const budget = this.ledger.budgets().find(({ id }) => id === this.id);
      if (!budget) {
        this.close();
        return;
      }
      this.current.set(budget);
      this.form.setValue({
        amount: toAmountText(budget.amount, this.currency()),
        categoryId: budget.categoryId,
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
