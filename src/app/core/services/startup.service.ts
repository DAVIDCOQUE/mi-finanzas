import { Injectable, Injector, effect, inject, signal } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { toMonthKey } from '../utils/date';
import { AppUpdateService } from './app-update.service';
import { BudgetService } from './budget.service';
import { ClockService } from './clock.service';
import { SettingsService } from './settings.service';
import { StorageService } from './storage.service';

@Injectable({ providedIn: 'root' })
export class StartupService {
  private readonly db = inject(AppDatabase);
  private readonly settings = inject(SettingsService);
  private readonly storage = inject(StorageService);
  private readonly updates = inject(AppUpdateService);

  private readonly budgets = inject(BudgetService);
  private readonly clock = inject(ClockService);
  private readonly injector = inject(Injector);

  /** La base local no pudo abrirse, por lo que la app no puede guardar datos. */
  readonly databaseFailed = signal(false);

  async run(): Promise<void> {
    try {
      await this.db.open();
      await this.settings.load();
    } catch (error) {
      console.error(error);
      this.databaseFailed.set(true);
      return;
    }
    // También al cambiar de mes con la app abierta.
    effect(
      () => {
        this.budgets.startMonth(toMonthKey(this.clock.today())).catch((error) => console.error(error));
      },
      { injector: this.injector },
    );
    // No bloquea el arranque: algunos navegadores preguntan al usuario.
    this.storage.requestPersistence().catch((error) => console.error(error));
    this.updates.start();
  }
}
