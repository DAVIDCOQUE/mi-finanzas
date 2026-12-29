import { AccountType } from '../core/models';

export const ACCOUNT_TYPES: Readonly<Record<AccountType, { label: string; icon: string }>> = {
  bank: { label: 'Cuenta bancaria', icon: 'home-outline' },
  wallet: { label: 'Billetera digital', icon: 'phone-portrait-outline' },
  cash: { label: 'Efectivo', icon: 'cash-outline' },
  savings: { label: 'Ahorros', icon: 'shield-checkmark-outline' },
  investment: { label: 'Inversión', icon: 'trending-up-outline' },
  credit: { label: 'Tarjeta de crédito', icon: 'card-outline' },
};
