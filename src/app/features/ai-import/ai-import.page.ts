import { Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonTitle,
  IonToolbar, NavController,
} from '@ionic/angular';
import { AppError } from '../../core/errors/app-error';
import { AiImportService } from '../../core/services/ai-import.service';
import { NotificationService } from '../../core/services/notification.service';
import { AiChange, AiPlan } from '../../core/utils/ai-import';

const ACTION_LABELS = { create: 'Nuevo', update: 'Cambia', remove: 'Se elimina' } as const;

@Component({
  selector: 'app-ai-import-page',
  imports: [
    IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonTitle, IonToolbar,
  ],
  templateUrl: './ai-import.page.html',
  styleUrl: './ai-import.page.scss',
})
export class AiImportPage {
  private readonly service = inject(AiImportService);
  private readonly notifications = inject(NotificationService);
  private readonly navigation = inject(NavController);
  private readonly clipboard = inject(DOCUMENT).defaultView?.navigator.clipboard;

  protected readonly actionLabels = ACTION_LABELS;
  protected readonly includeAmounts = signal(false);
  protected readonly text = signal('');
  protected readonly plan = signal<AiPlan | null>(null);
  protected readonly busy = signal(false);
  /** Deja los datos como estaban. Solo existe justo después de aplicar. */
  protected readonly undo = signal<(() => Promise<void>) | null>(null);

  protected readonly canApply = computed(() => {
    const plan = this.plan();
    return !!plan && plan.problems.length === 0 && plan.changes.length > 0;
  });
  protected readonly groups = computed(() => {
    const groups = new Map<string, AiChange[]>();
    for (const change of this.plan()?.changes ?? []) {
      groups.set(change.section, [...(groups.get(change.section) ?? []), change]);
    }
    return [...groups].map(([section, changes]) => ({ section, changes }));
  });
  protected readonly countLabel = computed(() => {
    const count = this.plan()?.changes.length ?? 0;
    return count === 1 ? '1 cambio' : `${count} cambios`;
  });

  protected async copyPrompt(): Promise<void> {
    await this.copy(await this.service.getPrompt(this.includeAmounts()), 'Instrucciones copiadas');
  }

  protected async copyProblems(): Promise<void> {
    const problems = this.plan()?.problems.map((problem) => `- ${problem}`).join('\n');
    await this.copy(
      `La app no aceptó el bloque. Corrige esto y envíame de nuevo el bloque JSON completo:\n${problems}`,
      'Problemas copiados',
    );
  }

  protected async paste(): Promise<void> {
    let text: string;
    try {
      text = (await this.clipboard?.readText()) ?? '';
    } catch {
      text = '';
    }
    if (!text.trim()) {
      throw new AppError('No pude leer lo copiado. Mantén pulsado el cuadro y elige Pegar.');
    }
    await this.review(text);
  }

  protected async review(text: string): Promise<void> {
    this.text.set(text);
    this.undo.set(null);
    const plan = text.trim() ? await this.service.preview(text) : null;
    // Descarta el resultado si el texto cambió mientras tanto.
    if (this.text() === text) {
      this.plan.set(plan);
    }
  }

  protected async apply(): Promise<void> {
    if (!this.canApply()) {
      return;
    }
    await this.run(async () => {
      const undo = await this.service.apply(this.text());
      this.text.set('');
      this.plan.set(null);
      this.undo.set(undo);
      await this.notifications.showSuccess('Cambios guardados');
    });
  }

  protected async revert(): Promise<void> {
    await this.run(async () => {
      await this.undo()?.();
      this.undo.set(null);
      await this.notifications.showSuccess('Todo quedó como antes');
    });
  }

  protected async finish(): Promise<void> {
    await this.navigation.navigateRoot('/tabs/dashboard', { replaceUrl: true });
  }

  private async copy(text: string, message: string): Promise<void> {
    try {
      await this.clipboard!.writeText(text);
    } catch {
      throw new AppError('No pude copiar. Abre la app desde su dirección con HTTPS e inténtalo de nuevo.');
    }
    await this.notifications.showSuccess(message);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      await action();
    } finally {
      this.busy.set(false);
    }
  }
}
