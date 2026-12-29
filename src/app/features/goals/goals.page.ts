import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink, IonRouterLinkWithHref,
  IonTitle, IonToolbar,
} from '@ionic/angular';
import { liveSignal } from '../../core/database/live-signal';
import { GoalRepository } from '../../core/database/repositories/goal.repository';
import { Goal, GoalIndicator } from '../../core/models';
import { ClockService } from '../../core/services/clock.service';
import { GoalService } from '../../core/services/goal.service';
import { SettingsService } from '../../core/services/settings.service';
import { toPercent } from '../../core/utils/budgets';
import { formatShortDate } from '../../core/utils/date';
import { getDaysLeft, getGoalProgress } from '../../core/utils/goals';
import { formatMoney } from '../../core/utils/money';
import { EmptyState } from '../../shared/components/empty-state';
import { ProgressBar } from '../../shared/components/progress-bar';

const STATUS_ORDER = { active: 0, paused: 1, completed: 2 } as const;

@Component({
  selector: 'app-goals-page',
  imports: [
    EmptyState, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink,
    IonRouterLinkWithHref, IonTitle, IonToolbar, ProgressBar, RouterLink,
  ],
  templateUrl: './goals.page.html',
  styleUrl: './goals.page.scss',
})
export class GoalsPage {
  private readonly repository = inject(GoalRepository);
  private readonly service = inject(GoalService);
  private readonly today = inject(ClockService).today;
  private readonly currency = inject(SettingsService).mainCurrency;

  private readonly goals = liveSignal(() => this.repository.findAll());

  /** Primero las activas; dentro de cada estado, en su orden habitual. `undefined` mientras carga. */
  protected readonly cards = computed(() =>
    this.goals()
      ?.map((goal) => this.toCard(goal))
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]),
  );

  protected async increment(goalId: string, indicatorId: string): Promise<void> {
    await this.service.increment(goalId, indicatorId);
  }

  private toCard(goal: Goal) {
    const progress = getGoalProgress(goal);
    return {
      id: goal.id,
      name: goal.name,
      description: goal.description,
      icon: goal.icon,
      status: goal.status,
      percent: `${toPercent(progress)} %`,
      note: this.describe(goal, progress),
      indicators: goal.indicators.map((indicator) => ({
        id: indicator.id,
        label: indicator.label,
        usage: indicator.current / indicator.target,
        value: this.formatValue(indicator),
        canIncrement: indicator.kind === 'count' && goal.status === 'active',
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
