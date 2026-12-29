import { TestBed } from '@angular/core/testing';
import { AppDatabase } from '../database/app-database';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  afterEach(async () => {
    await TestBed.inject(AppDatabase).delete();
    document.documentElement.className = '';
  });

  it('aplica el tema y lo recupera en el siguiente arranque', async () => {
    const service = TestBed.inject(SettingsService);
    await service.load();
    expect(service.theme()).toBe('light');

    await service.setTheme('dark');
    await service.setAccent('blue');
    expect(document.documentElement.classList).toContain('ion-palette-dark');

    TestBed.inject(AppDatabase).close();
    TestBed.resetTestingModule();
    document.documentElement.className = '';

    const restarted = TestBed.inject(SettingsService);
    await restarted.load();
    expect(restarted.theme()).toBe('dark');
    expect(document.documentElement.dataset['accent']).toBe('blue');
    expect(document.documentElement.classList).toContain('ion-palette-dark');
  });
});
