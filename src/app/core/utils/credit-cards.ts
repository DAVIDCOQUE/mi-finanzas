import { Account, CreditCard, CurrencyCode, Transaction } from '../models';
import { addDays, daysBetween, nextMonthDay, toIsoDate } from './date';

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

/** Una compra, o la deuda inicial, repartida en cuotas sin interés. */
export interface InstallmentPlan {
  /** `null` en la deuda con la que se creó la tarjeta. */
  transaction: Transaction | null;
  installments: number;
  /** Cuota que se cobra en el próximo pago. Mayor que `installments` si ya se cobraron todas. */
  current: number;
  monthly: number;
}

export interface CardPayment {
  dueDate: string;
  /** Suma de las cuotas del próximo pago, sin intereses. */
  amount: number;
  /** Lo que falta por pagar hasta esa fecha: incluye atrasos y descuenta lo ya abonado. */
  pending: number;
  plans: InstallmentPlan[];
  /** Hay deuda sin número de cuotas, que no está sumada. */
  isIncomplete: boolean;
}

export function getInstallmentAmount(total: number, installments: number, currency: CurrencyCode): number {
  // En pesos no se usan centavos.
  const unit = currency === 'COP' ? 100 : 1;
  return Math.ceil(total / installments / unit) * unit;
}

/**
 * Próximo pago de una tarjeta. Cada compra cobra su primera cuota en la fecha límite siguiente.
 * Se comparan acumulados, lo cobrado contra lo pagado, para que un abono no altere las cuotas.
 */
export function computeCardPayment(
  account: Account,
  card: CreditCard,
  balance: number,
  transactions: readonly Transaction[],
  today: string,
): CardPayment {
  const dueDate = nextMonthDay(card.paymentDueDay, today);
  const plans: InstallmentPlan[] = [];
  let charged = 0;
  let amount = 0;
  let isIncomplete = false;
  const addPlan = (transaction: Transaction | null, total: number, since: string, installments?: number) => {
    if (!installments) {
      isIncomplete = true;
      return;
    }
    const monthly = getInstallmentAmount(total, installments, account.currency);
    const current = Math.max(0, countMonths(nextMonthDay(card.paymentDueDay, since), dueDate) + 1);
    const chargedBefore = Math.min(total, monthly * Math.max(0, current - 1));
    const chargedNow = Math.min(total, monthly * current);
    charged += chargedNow;
    amount += chargedNow - chargedBefore;
    plans.push({ transaction, installments, current, monthly });
  };

  let paid = Math.max(0, account.initialBalance);
  if (account.initialBalance < 0) {
    addPlan(null, -account.initialBalance, toIsoDate(new Date(account.createdAt)), card.installments);
  }
  for (const item of transactions) {
    if (item.type === 'transfer' && item.toAccountId === account.id) {
      paid += item.toAmount;
    } else if (item.accountId === account.id) {
      const own = item.type === 'expense' ? item.installments : undefined;
      addPlan(item, item.amount, addDays(item.date, 1), own ?? card.installments);
    }
  }
  const debt = Math.max(0, -balance);
  return {
    dueDate,
    amount,
    pending: Math.min(debt, Math.max(0, charged - paid)),
    plans,
    isIncomplete: isIncomplete && debt > 0,
  };
}

function countMonths(from: string, to: string): number {
  const [fromYear, fromMonth] = from.split('-').map(Number);
  const [toYear, toMonth] = to.split('-').map(Number);
  return (toYear - fromYear) * 12 + toMonth - fromMonth;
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
