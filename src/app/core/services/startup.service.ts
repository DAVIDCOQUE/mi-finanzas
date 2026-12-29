import { Injectable, inject, signal } from '@angular/core';
import { AppDatabase } from '../database/app-database';
import { AppUpdateService } from './app-update.service';
import { SettingsService } from './settings.service';
import { StorageService } from './storage.service';

@Injectable({ providedIn: 'root' })
export class StartupService {
  private readonly db = inject(AppDatabase);
  private readonly settings = inject(SettingsService);
  private readonly storage = inject(StorageService);
  private readonly updates = inject(AppUpdateService);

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
    // No bloquea el arranque: algunos navegadores preguntan al usuario.
    this.storage.requestPersistence().catch((error) => console.error(error));
    this.updates.start();
  }
}
