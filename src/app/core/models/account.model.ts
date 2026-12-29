import { CurrencyCode } from './currency.model';
import { Entity } from './entity.model';

export type AccountType = 'bank' | 'wallet' | 'cash' | 'savings' | 'investment' | 'credit';

export interface Account extends Entity {
  name: string;
  type: AccountType;
  currency: CurrencyCode;
  /**
   * Saldo inicial en unidades mínimas. En cuentas `credit` la deuda inicial es negativa.
   * El saldo actual no se persiste: se calcula desde los movimientos.
   */
  initialBalance: number;
  isActive: boolean;
}
