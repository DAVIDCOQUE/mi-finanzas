import { CreditCard } from '../models';
import { daysBetween, nextMonthDay } from './date';

/** Días de antelación con los que se destaca el pago. */
const PAYMENT_ALERT_DAYS = 5;

export interface CreditCardStatus {
  debt: number;
  /** Negativo si la deuda supera el cupo. */
  availableCredit: number;
  /** Parte del cupo utilizada: 1 equivale al 100 %. */
  usage: number;
  statementDate: string;
  paymentDueDate: string;
  daysToPayment: number;
  isPaymentNear: boolean;
}

/** `balance` es el saldo de la cuenta de la tarjeta; negativo cuando hay deuda. */
export function computeCardStatus(card: CreditCard, balance: number, today: string): CreditCardStatus {
  const debt = Math.max(0, -balance);
  const paymentDueDate = nextMonthDay(card.paymentDueDay, today);
  const daysToPayment = daysBetween(today, paymentDueDate);
  return {
    debt,
    availableCredit: card.creditLimit + balance,
    usage: debt / card.creditLimit,
    statementDate: nextMonthDay(card.statementDay, today),
    paymentDueDate,
    daysToPayment,
    isPaymentNear: debt > 0 && daysToPayment <= PAYMENT_ALERT_DAYS,
  };
}
