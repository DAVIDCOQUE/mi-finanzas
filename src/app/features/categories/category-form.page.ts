import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonTitle, IonToolbar,
} from '@ionic/angular';
import { map } from 'rxjs';
import { Category, CategoryKind } from '../../core/models';
import { CategoryService } from '../../core/services/category.service';
import { LedgerService } from '../../core/services/ledger.service';
import { NotificationService } from '../../core/services/notification.service';
import { validateCategory } from '../../core/utils/rules';
import { Choice, ChoiceGroup } from '../../shared/components/choice-group';
import { injectClosePage } from '../../shared/utils/close-page';
import { COLOR_CHOICES, ICON_CHOICES } from '../../shared/style-options';

@Component({
  selector: 'app-category-form-page',
  imports: [
    ChoiceGroup, IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonTitle,
    IonToolbar, ReactiveFormsModule,
  ],
  templateUrl: './category-form.page.html',
})
export class CategoryFormPage {
  private readonly ledger = inject(LedgerService);
  private readonly service = inject(CategoryService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly close = injectClosePage('/categories');
  private readonly id = this.route.paramMap.get('id');

  protected readonly kindChoices: readonly Choice[] = [
    { id: 'expense', label: 'Gasto' },
    { id: 'income', label: 'Ingreso' },
  ];
  protected readonly iconChoices = ICON_CHOICES;

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: '',
    kind: (this.route.queryParamMap.get('kind') === 'income' ? 'income' : 'expense') as CategoryKind,
    icon: '',
    color: COLOR_CHOICES[0].id,
  });
  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly current = signal<Category | null>(null);
  protected readonly loaded = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);

  /** Incluye el color actual aunque no esté en la paleta, para no perderlo al editar. */
  protected readonly colorChoices = computed(() => {
    const color = this.current()?.color;
    return !color || COLOR_CHOICES.some(({ id }) => id === color)
      ? COLOR_CHOICES
      : [{ id: color, color, label: 'Color actual' }, ...COLOR_CHOICES];
  });
  protected readonly hasTransactions = computed(() =>
    this.ledger.transactions().some((t) => t.type !== 'transfer' && t.categoryId === this.id),
  );
  private readonly data = computed(() => ({
    ...this.value(),
    isActive: this.current()?.isActive ?? true,
  }));
  protected readonly problem = computed(() =>
    validateCategory(this.data(), this.ledger.categories(), this.current()),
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
    await this.run(() => this.service.save(this.data(), this.id ?? undefined), 'Categoría guardada');
  }

  protected async toggleActive(category: Category): Promise<void> {
    const isActive = !category.isActive;
    await this.run(
      () => this.service.save({ ...category, isActive }, category.id),
      isActive ? 'Categoría reactivada' : 'Categoría desactivada',
    );
  }

  protected async remove(category: Category): Promise<void> {
    const message = `Se eliminará «${category.name}» junto con sus presupuestos.`;
    if (await this.notifications.confirm('Eliminar categoría', message, 'Eliminar')) {
      await this.run(() => this.service.remove(category.id), 'Categoría eliminada');
    }
  }

  private initialize(): void {
    if (this.loaded()) {
      return;
    }
    if (this.id) {
      const category = this.ledger.categoriesById().get(this.id);
      if (!category) {
        this.close();
        return;
      }
      const { name, kind, icon, color } = category;
      this.current.set(category);
      this.form.setValue({ name, kind, icon, color });
      this.form.controls.kind.disable();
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
