import { CreditCard } from '../models';
import { computeCardStatus } from './credit-cards';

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
