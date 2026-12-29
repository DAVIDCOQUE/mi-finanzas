import { Injectable, inject } from '@angular/core';
import { Entity, Settings, SETTINGS_ID } from '../../models';
import { AppDatabase } from '../app-database';
import { buildDefaultSettings } from '../seed-data';

@Injectable({ providedIn: 'root' })
export class SettingsRepository {
  private readonly db = inject(AppDatabase);

  async get(): Promise<Settings> {
    return (await this.db.settings.get(SETTINGS_ID)) ?? buildDefaultSettings(new Date().toISOString());
  }

  update(changes: Partial<Omit<Settings, keyof Entity>>): Promise<Settings> {
    return this.db.transaction('rw', this.db.settings, async () => {
      const settings = { ...(await this.get()), ...changes, updatedAt: new Date().toISOString() };
      await this.db.settings.put(settings);
      return settings;
    });
  }
}
