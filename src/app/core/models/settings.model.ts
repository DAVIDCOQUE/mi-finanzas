import { CurrencyCode } from './currency.model';
import { Entity } from './entity.model';

export type ThemePreference = 'light' | 'dark' | 'system';

export const ACCENT_COLORS = [
  'green', 'turquoise', 'blue', 'purple', 'pink', 'red', 'orange', 'black',
] as const;
export type AccentColor = (typeof ACCENT_COLORS)[number];

export const SETTINGS_ID = 'app';

/** Registro único, con id fijo `SETTINGS_ID`. */
export interface Settings extends Entity {
  theme: ThemePreference;
  /** Color principal de la app. Sin él, verde. */
  accent?: AccentColor;
  /** Sonidos y vibración. Sin él, activados. */
  feedbackEnabled?: boolean;
  mainCurrency: CurrencyCode;
  /** Última cuenta usada, para preseleccionarla al registrar. */
  lastAccountId: string | null;
  /** Último mes `YYYY-MM` al que se pasaron los presupuestos. */
  budgetsMonth?: string;
  lastBackupAt: string | null;
}
