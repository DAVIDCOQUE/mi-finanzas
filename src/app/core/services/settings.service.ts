import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { SettingsRepository } from '../database/repositories/settings.repository';
import { AccentColor, CurrencyCode, Settings, ThemePreference } from '../models';

const DARK_CLASS = 'ion-palette-dark';
const THEME_COLORS = { light: '#f1f8f4', dark: '#0c1310' };

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly repository = inject(SettingsRepository);
  private readonly document = inject(DOCUMENT);
  private readonly systemDark = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly state = signal<Settings | null>(null);

  readonly theme = computed<ThemePreference>(() => this.state()?.theme ?? 'light');
  readonly accent = computed<AccentColor>(() => this.state()?.accent ?? 'green');
  readonly feedbackEnabled = computed(() => this.state()?.feedbackEnabled ?? true);
  readonly mainCurrency = computed<CurrencyCode>(() => this.state()?.mainCurrency ?? 'COP');
  readonly lastAccountId = computed(() => this.state()?.lastAccountId ?? null);

  readonly lastBackupAt = computed(() => this.state()?.lastBackupAt ?? null);

  private readonly dark = signal(false);
  /** Tema aplicado, ya resuelta la preferencia del sistema. */
  readonly isDark = this.dark.asReadonly();

  constructor() {
    this.systemDark?.addEventListener('change', () => this.applyTheme());
  }

  async load(): Promise<void> {
    this.state.set(await this.repository.get());
    this.applyTheme();
  }

  async setTheme(theme: ThemePreference): Promise<void> {
    this.state.set(await this.repository.update({ theme }));
    this.applyTheme();
  }

  async setAccent(accent: AccentColor): Promise<void> {
    this.state.set(await this.repository.update({ accent }));
    this.applyTheme();
  }

  async setFeedbackEnabled(feedbackEnabled: boolean): Promise<void> {
    this.state.set(await this.repository.update({ feedbackEnabled }));
  }

  /** Ajustes vigentes. Solo existen después de `load`. */
  current(): Settings {
    const settings = this.state();
    if (!settings) {
      throw new Error('Los ajustes aún no se han cargado.');
    }
    return settings;
  }

  async setLastBackup(lastBackupAt: string): Promise<void> {
    this.state.set(await this.repository.update({ lastBackupAt }));
  }

  async setLastAccount(lastAccountId: string): Promise<void> {
    if (lastAccountId !== this.lastAccountId()) {
      this.state.set(await this.repository.update({ lastAccountId }));
    }
  }

  private applyTheme(): void {
    const theme = this.theme();
    const isDark = theme === 'dark' || (theme === 'system' && !!this.systemDark?.matches);
    const root = this.document.documentElement;
    root.classList.toggle(DARK_CLASS, isDark);
    root.dataset['accent'] = this.accent();
    this.dark.set(isDark);
    const background =
      this.document.defaultView?.getComputedStyle(root).getPropertyValue('--ion-background-color').trim() ||
      THEME_COLORS[isDark ? 'dark' : 'light'];
    this.document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  }
}
