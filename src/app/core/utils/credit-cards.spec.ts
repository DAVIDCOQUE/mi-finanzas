import { Account, CreditCard, Transaction } from '../models';
import { computeBalances } from './balances';
import { computeCardPayment, computeCardStatus } from './credit-cards';

const card: CreditCard = {
  id: 'c', accountId: 'a', createdAt: '', updatedAt: '',
  creditLimit: 1000, statementDay: 20, paymentDueDay: 5,
};

describe('computeCardStatus', () => {
  it('calcula deuda, cupo disponible y próximas fechas', () => {
    expect(computeCardStatus(card, -250, '2026-12-28')).toEqual({
      debt: 250, availableCredit: 750, usage: 0.25,
      statementDate: '2027-01-20', paymentDueDate: '2027-01-05',
      daysToPayment: 8, isPaymentNear: false,
    });
  });

  it('un saldo a favor amplía el cupo disponible', () => {
    expect(computeCardStatus(card, 100, '2026-12-28')).toMatchObject({
      debt: 0, availableCredit: 1100, usage: 0,
    });
  });

  it('muestra cupo negativo si la deuda lo supera', () => {
    expect(computeCardStatus(card, -1200, '2026-12-28').availableCredit).toBe(-200);
  });

  it('avisa del pago cercano solo si hay deuda', () => {
    expect(computeCardStatus(card, -1, '2026-12-31').isPaymentNear).toBe(true);
    expect(computeCardStatus(card, 0, '2026-12-31').isPaymentNear).toBe(false);
  });
});

describe('computeCardPayment', () => {
  const account = {
    id: 'a', type: 'credit', currency: 'COP', initialBalance: 0, createdAt: '2026-12-10T12:00:00Z',
  } as Account;
  const buy = (amount: number, installments: number | undefined, date: string) =>
    ({ type: 'expense', accountId: 'a', amount, installments, date }) as Transaction;
  const pay = (toAmount: number, date: string) =>
    ({ type: 'transfer', accountId: 'b', toAccountId: 'a', amount: toAmount, toAmount, date }) as Transaction;
  const run = (today: string, moves: Transaction[], changes: Partial<Account> = {}, installments?: number) => {
    const current = { ...account, ...changes };
    const balances = computeBalances([current], moves);
    return computeCardPayment(current, { ...card, installments }, balances.get('a')!, moves, today);
  };
  const phone = buy(1_200_000, 12, '2026-12-31');
  const shoes = buy(300_000, 3, '2026-12-20');

  it('suma la cuota de cada compra y la cobra en la siguiente fecha límite', () => {
    const { dueDate, amount, pending, plans } = run('2026-12-31', [phone, shoes]);
    expect({ dueDate, amount, pending }).toEqual({ dueDate: '2027-01-05', amount: 200_000, pending: 200_000 });
    expect(plans.map(({ current, monthly }) => [current, monthly])).toEqual([[1, 100_000], [1, 100_000]]);
  });

  it('al pagar queda en cero hasta el siguiente ciclo, y cada compra avanza una cuota', () => {
    const moves = [phone, shoes, pay(200_000, '2027-01-03')];
    expect(run('2027-01-04', moves).pending).toBe(0);
    const next = run('2027-01-06', moves);
    expect(next).toMatchObject({ dueDate: '2027-02-05', amount: 200_000, pending: 200_000 });
    expect(next.plans[0].current).toBe(2);
  });

  it('una compra deja de sumar al terminar sus cuotas', () => {
    expect(run('2027-04-01', [shoes, phone]).amount).toBe(100_000);
  });

  it('lo que no se pagó se acumula, y un abono parcial se descuenta', () => {
    expect(run('2027-01-10', [shoes, pay(30_000, '2027-01-02')]).pending).toBe(170_000);
  });

  it('un abono grande adelanta cuotas y nunca pide más que la deuda', () => {
    expect(run('2027-01-10', [shoes, pay(250_000, '2027-01-02')]).pending).toBe(0);
    expect(run('2027-02-10', [shoes, pay(250_000, '2027-01-02')]).pending).toBe(50_000);
  });

  it('en pesos la cuota es entera y la última ajusta el total', () => {
    const moves = [buy(100_000, 3, '2026-12-20')];
    expect(run('2026-12-31', moves).amount).toBe(33_400);
    expect(run('2027-03-01', moves).amount).toBe(33_200);
  });

  it('la deuda inicial usa las cuotas de la tarjeta, y sin ellas avisa', () => {
    const initial = { initialBalance: -600_000 };
    expect(run('2026-12-31', [], initial, 6)).toMatchObject({ amount: 100_000, isIncomplete: false });
    expect(run('2026-12-31', [shoes], initial)).toMatchObject({ amount: 100_000, isIncomplete: true });
    expect(run('2026-12-31', [pay(600_000, '2026-12-30')], initial)).toMatchObject({ pending: 0, isIncomplete: false });
  });
});
