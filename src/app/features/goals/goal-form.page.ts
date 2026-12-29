import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonTitle, IonToolbar,
} from '@ionic/angular';
import { map } from 'rxjs';
import { GoalRepository } from '../../core/database/repositories/goal.repository';
import { Goal, GoalIndicator, GoalIndicatorKind, GoalStatus } from '../../core/models';
import { GoalService } from '../../core/services/goal.service';
import { NotificationService } from '../../core/services/notification.service';
import { SettingsService } from '../../core/services/settings.service';
import { addMonths, todayIso, toMonthKey } from '../../core/utils/date';
import { getGoalStyle, suggestGoalStyle } from '../../core/utils/goal-style';
import { validateGoal } from '../../core/utils/goals';
import { createId } from '../../core/utils/id';
import { parseAmount, toAmountText } from '../../core/utils/money';
import { getMonthRange } from '../../core/utils/periods';
import { AmountInput } from '../../shared/components/amount-input';
import { Choice, ChoiceGroup } from '../../shared/components/choice-group';
import { COLOR_CHOICES, ICON_CHOICES } from '../../shared/style-options';
import { injectClosePage } from '../../shared/utils/close-page';

@Component({
  selector: 'app-goal-form-page',
  imports: [
    AmountInput, ChoiceGroup, IonBackButton, IonButton, IonButtons, IonContent, IonFooter,
    IonHeader, IonTitle, IonToolbar, ReactiveFormsModule,
  ],
  templateUrl: './goal-form.page.html',
  styles: `
    .indicator {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
      margin: 0;
    }
  `,
})
export class GoalFormPage {
  private readonly repository = inject(GoalRepository);
  private readonly service = inject(GoalService);
  private readonly notifications = inject(NotificationService);
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly close = injectClosePage('/tabs/goals');
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly currency = inject(SettingsService).mainCurrency;

  protected readonly statusChoices: readonly Choice[] = [
    { id: 'active', label: 'Activa' },
    { id: 'paused', label: 'En pausa' },
    { id: 'completed', label: 'Completada' },
  ];
  protected readonly iconChoices = ICON_CHOICES;
  protected readonly colorChoices = COLOR_CHOICES;
  protected readonly kindChoices: readonly Choice[] = [
    { id: 'count', label: 'Cantidad' },
    { id: 'money', label: 'Dinero' },
    { id: 'percentage', label: 'Porcentaje' },
  ];

  protected readonly form = this.builder.group({
    name: '',
    ...suggestGoalStyle(''),
    description: '',
    deadline: getMonthRange(addMonths(toMonthKey(todayIso()), 12)).to,
    status: 'active' as GoalStatus,
    indicators: this.builder.array([this.createIndicator()]),
  });
  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly current = signal<Goal | null>(null);
  protected readonly loaded = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);

  /** Tipo de cada indicador, para mostrar los campos que le corresponden. */
  protected readonly kinds = computed(() => this.value().indicators.map(({ kind }) => kind));

  private readonly data = computed(() => {
    const { indicators, ...value } = this.value();
    return {
      ...value,
      sortOrder: this.current()?.sortOrder ?? 0,
      indicators: indicators.map(({ id, label, kind, current, target }): GoalIndicator => ({
        id,
        label,
        kind,
        current: current ? this.parse(current, kind) : 0,
        target: this.parse(target, kind),
      })),
    };
  });
  protected readonly problem = computed(() => validateGoal(this.data()));

  constructor() {
    const { name, icon, color } = this.form.controls;
    // En una meta nueva, el aspecto sigue al nombre hasta que se elige uno.
    name.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      if (!this.id && icon.pristine && color.pristine) {
        this.form.patchValue(suggestGoalStyle(value));
      }
    });
    void this.load();
  }

  protected addIndicator(): void {
    this.form.controls.indicators.push(this.createIndicator());
  }

  protected removeIndicator(index: number): void {
    this.form.controls.indicators.removeAt(index);
  }

  /** Los importes de un tipo no tienen sentido en otro. */
  protected resetValues(index: number): void {
    const group = this.form.controls.indicators.at(index);
    group.patchValue({ current: '', target: group.controls.kind.value === 'percentage' ? '100' : '' });
  }

  protected async save(): Promise<void> {
    this.submitted.set(true);
    if (this.problem() || this.saving()) {
      return;
    }
    await this.run(() => this.service.save(this.data(), this.id ?? undefined), 'Meta guardada');
  }

  protected async remove(goal: Goal): Promise<void> {
    if (await this.notifications.confirm('Eliminar meta', `Se eliminará «${goal.name}».`, 'Eliminar')) {
      await this.run(() => this.service.remove(goal.id), 'Meta eliminada');
    }
  }

  private createIndicator(indicator?: GoalIndicator) {
    const kind: GoalIndicatorKind = indicator?.kind ?? 'count';
    return this.builder.group({
      id: indicator?.id ?? createId(),
      label: indicator?.label ?? '',
      kind,
      current: indicator?.current ? this.format(indicator.current, kind) : '',
      target: indicator ? this.format(indicator.target, kind) : '',
    });
  }

  private parse(text: string, kind: GoalIndicatorKind): number {
    if (kind === 'money') {
      return parseAmount(text, this.currency()) ?? NaN;
    }
    return /^\d+$/.test(text.trim()) ? Number(text) : NaN;
  }

  private format(value: number, kind: GoalIndicatorKind): string {
    return kind === 'money' ? toAmountText(value, this.currency()) : String(value);
  }

  private async load(): Promise<void> {
    if (this.id) {
      const goal = await this.repository.findById(this.id);
      if (!goal) {
        this.close();
        return;
      }
      const { name, description, deadline, status, indicators } = goal;
      this.current.set(goal);
      this.form.controls.indicators.clear();
      for (const indicator of indicators) {
        this.form.controls.indicators.push(this.createIndicator(indicator));
      }
      this.form.patchValue({ name, description, deadline, status, ...getGoalStyle(goal) });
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
