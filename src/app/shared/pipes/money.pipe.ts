import { Pipe, PipeTransform } from '@angular/core';
import { CurrencyCode } from '../../core/models';
import { formatMoney } from '../../core/utils/money';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(minor: number, currency: CurrencyCode): string {
    return formatMoney(minor, currency);
  }
}
