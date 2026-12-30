import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink, IonRouterLinkWithHref,
  IonTitle, IonToolbar,
} from '@ionic/angular';
import { liveSignal } from '../../core/database/live-signal';
import { GoalRepository } from '../../core/database/repositories/goal.repository';
import { Goal, GoalIndicator } from '../../core/models';
import { ClockService } from '../../core/services/clock.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { GoalService } from '../../core/services/goal.service';
import { SettingsService } from '../../core/services/settings.service';
import { toPercent } from '../../core/utils/budgets';
import { formatShortDate } from '../../core/utils/date';
import { getGoalStyle } from '../../core/utils/goal-style';
import { getDaysLeft, getGoalProgress } from '../../core/utils/goals';
import { formatMoney, parseAmount } from '../../core/utils/money';
import { AmountInput } from '../../shared/components/amount-input';
import { EmptyState } from '../../shared/components/empty-state';
import { ProgressBar } from '../../shared/components/progress-bar';

/** Lo que suma cada toque. En dinero se pregunta el importe. */
const STEPS = { count: 1, percentage: 5, money: null } as const;
/** Último avance registrado, para animarlo en su sitio. */
interface Pulse {
  /** Distinto en cada toque, para que la animación se repita. */
  key: number;
  goalId: string;
  indicatorId: string;
  text: string;
  isUp: boolean;
  /** La meta acaba de llegar al 100 %. */
  isDone: boolean;
}

const STATUS_ORDER = { active: 0, paused: 1, completed: 2 } as const;

@Component({
  selector: 'app-goals-page',
  imports: [
    AmountInput, EmptyState, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink,
    IonRouterLinkWithHref, IonTitle, IonToolbar, ProgressBar, ReactiveFormsModule, RouterLink,
  ],
  templateUrl: './goals.page.html',
  styleUrl: './goals.page.scss',
})
export class GoalsPage {
  private readonly repository = inject(GoalRepository);
  private readonly service = inject(GoalService);
  private readonly feedback = inject(FeedbackService);
  private readonly today = inject(ClockService).today;
  protected readonly currency = inject(SettingsService).mainCurrency;

  private readonly goals = liveSignal(() => this.repository.findAll());

  /** Primero las activas; dentro de cada estado, en su orden habitual. `undefined` mientras carga. */
  protected readonly cards = computed(() =>
    this.goals()
      ?.map((goal) => this.toCard(goal))
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]),
  );

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  /** Indicador de dinero cuyo avance se está cambiando. */
  protected readonly editing = signal<{ goalId: string; id: string; label: string; value: string } | null>(null);
  protected readonly pulse = signal<Pulse | null>(null);
  /** Resultado del avance para lectores de pantalla. */
  protected readonly announcement = signal('');
  protected readonly amount = new FormControl('', { nonNullable: true });

  protected async advance(goalId: string, indicatorId: string, delta: number): Promise<void> {
    const before = this.goals()?.find(({ id }) => id === goalId);
    const goal = await this.service.advance(goalId, indicatorId, delta);
    const indicator = goal.indicators.find(({ id }) => id === indicatorId);
    const previous = before?.indicators.find(({ id }) => id === indicatorId);
    if (!before || !indicator || !previous || indicator.current === previous.current) {
      return;
    }
    const isUp = delta > 0;
    const isDone = isUp && getGoalProgress(before) < 1 && getGoalProgress(goal) === 1;
    this.feedback.play(isDone ? 'done' : isUp ? 'up' : 'down');
    this.pulse.update((last) => ({
      key: (last?.key ?? 0) + 1,
      goalId,
      indicatorId,
      text: this.formatChange(indicator, delta),
      isUp,
      isDone,
    }));
    this.announcement.set(`${indicator.label}: ${this.formatValue(indicator)}`);
  }

  protected askAmount(goalId: string, { id, label, value }: { id: string; label: string; value: string }): void {
    this.editing.set({ goalId, id, label, value });
    this.amount.setValue('');
    this.dialog().nativeElement.showModal();
  }

  protected async applyAmount(sign: 1 | -1): Promise<void> {
    const target = this.editing();
    const amount = parseAmount(this.amount.value, this.currency());
    if (!target || !amount) {
      return;
    }
    // Se cierra antes de guardar para que un segundo toque no sume dos veces.
    this.closeDialog();
    await this.advance(target.goalId, target.id, sign * amount);
  }

  protected closeDialog(): void {
    this.editing.set(null);
    this.dialog().nativeElement.close();
  }

  private toCard(goal: Goal) {
    const progress = getGoalProgress(goal);
    return {
      id: goal.id,
      name: goal.name,
      description: goal.description,
      ...getGoalStyle(goal),
      status: goal.status,
      percent: `${toPercent(progress)} %`,
      note: this.describe(goal, progress),
      indicators: goal.indicators.map((indicator) => ({
        id: indicator.id,
        label: indicator.label,
        usage: indicator.current / indicator.target,
        value: this.formatValue(indicator),
        canAdvance: goal.status === 'active',
        step: STEPS[indicator.kind],
        stepLabel: indicator.kind === 'percentage' ? `+${STEPS.percentage} %` : `+${STEPS.count}`,
        isEmpty: indicator.current === 0,
        isFull: indicator.kind === 'percentage' && indicator.current >= 100,
      })),
    };
  }

  private describe(goal: Goal, progress: number): string {
    if (goal.status === 'completed') {
      return 'Completada';
    }
    if (goal.status === 'paused') {
      return 'En pausa';
    }
    if (progress === 1) {
      return 'Objetivo alcanzado';
    }
    const date = `${formatShortDate(goal.deadline)} ${goal.deadline.slice(0, 4)}`;
    return getDaysLeft(goal, this.today()) < 0 ? `Venció el ${date}` : `Hasta el ${date}`;
  }

  private formatChange({ kind }: GoalIndicator, delta: number): string {
    const size = Math.abs(delta);
    const text = kind === 'money' ? formatMoney(size, this.currency()) : `${size}${kind === 'percentage' ? ' %' : ''}`;
    return `${delta > 0 ? '+' : '−'}${text}`;
  }

  private formatValue({ kind, current, target }: GoalIndicator): string {
    switch (kind) {
      case 'percentage':
        return `${current} % de ${target} %`;
      case 'money':
        return `${formatMoney(current, this.currency())} de ${formatMoney(target, this.currency())}`;
      case 'count':
        return `${current} de ${target}`;
    }
  }
}
