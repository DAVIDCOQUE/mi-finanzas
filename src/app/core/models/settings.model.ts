import { CurrencyCode } from './currency.model';
import { Entity } from './entity.model';

export type ThemePreference = 'light' | 'dark' | 'system';

export const SETTINGS_ID = 'app';

/** Registro único, con id fijo `SETTINGS_ID`. */
export interface Settings extends Entity {
  theme: ThemePreference;
  mainCurrency: CurrencyCode;
  /** Última cuenta usada, para preseleccionarla al registrar. */
  lastAccountId: string | null;
  lastBackupAt: string | null;
}
