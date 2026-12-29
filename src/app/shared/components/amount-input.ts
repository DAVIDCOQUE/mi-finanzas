import { Component, ElementRef, computed, forwardRef, input, output, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CURRENCIES, CurrencyCode } from '../../core/models';
import { groupAmountText, normalizeAmountText } from '../../core/utils/money';

/** Traduce un importe pegado, que puede venir con formato colombiano o estadounidense. */
function toLocalFormat(text: string, decimals: number): string {
  if (text.includes(',') && text.lastIndexOf('.') > text.lastIndexOf(',')) {
    return text.replaceAll(',', '').replace('.', ',');
  }
  const isGroupedByCommas = /^\D*\d{1,3}(,\d{3}){2,}\D*$/.test(text);
  if (isGroupedByCommas || (decimals < 3 && /^\D*\d{1,3},\d{3}\D*$/.test(text))) {
    return text.replaceAll(',', '');
  }
  // Un único punto que no separa miles es decimal: `100.5` pasa a `100,5`, y `1.500` no cambia.
  return /^\D*\d+\.(\d{1,2}|\d{4,})\D*$/.test(text) ? text.replace('.', ',') : text;
}

/**
 * Importe con separadores de miles. El valor del control es texto normalizado
 * (`1234,5`), que se convierte con `parseAmount` cuando la moneda es definitiva.
 */
@Component({
  selector: 'app-amount-input',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AmountInput), multi: true },
  ],
  template: `
    <label>
      <span class="label">{{ label() }}</span>
      <span class="field">
        <span class="symbol">{{ symbol() }}</span>
        <input
          #field
          type="text"
          autocomplete="off"
          placeholder="0"
          [attr.inputmode]="usesKeypad() ? 'none' : 'decimal'"
          [value]="display()"
          (input)="onInput($event)"
          (focus)="focused.emit()"
          (blur)="onTouched()"
        />
      </span>
    </label>
  `,
  styles: `
    .label {
      display: block;
      font-size: 0.85rem;
      color: var(--app-muted);
    }
    .field {
      display: flex;
      align-items: baseline;
      gap: 8px;
      border-bottom: 2px solid var(--app-border);
    }
    .field:focus-within {
      border-color: var(--ion-color-primary);
    }
    .symbol {
      font-size: 1.2rem;
      color: var(--app-muted);
    }
    input {
      width: 100%;
      min-width: 0;
      padding: 4px 0;
      border: 0;
      outline: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 2.2rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    input::placeholder {
      color: var(--app-muted);
      opacity: 0.5;
    }
  `,
})
export class AmountInput implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly currency = input.required<CurrencyCode>();
  /** Con teclado propio en pantalla se evita abrir el del sistema. */
  readonly usesKeypad = input(false);
  readonly focused = output<void>();

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly text = signal('');
  protected readonly display = computed(() => groupAmountText(this.text()));
  protected readonly symbol = computed(() => CURRENCIES[this.currency()].symbol);
  private readonly decimals = computed(() => CURRENCIES[this.currency()].decimals);
  /** La coma actual se escribió como punto, que puede ser decimal o de miles. */
  private hasTypedDot = false;
  private onChange: (value: string) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  writeValue(value: string | null): void {
    this.text.set(value ?? '');
    this.hasTypedDot = false;
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  focus(): void {
    this.field().nativeElement.focus();
  }

  /** Recibe una tecla del teclado en pantalla: un dígito, `,` o `delete`. */
  press(key: string): void {
    const field = this.field().nativeElement;
    const { value } = field;
    const isEditing = field.ownerDocument.activeElement === field;
    let start = isEditing ? (field.selectionStart ?? value.length) : value.length;
    const end = isEditing ? (field.selectionEnd ?? value.length) : value.length;
    if (key === 'delete' && start === end) {
      // El separador de miles no se borra solo: se borra el dígito anterior.
      start = Math.max(0, start - (value[start - 1] === '.' ? 2 : 1));
    }
    const before = value.slice(0, start) + (key === 'delete' ? '' : key);
    this.update(before + value.slice(end), before.length);
  }

  protected onInput(event: Event): void {
    const field = event.target as HTMLInputElement;
    const { data, inputType } = event as InputEvent;
    const { value } = field;
    const caret = field.selectionStart ?? value.length;
    if (data === '.') {
      this.hasTypedDot ||= !this.text().includes(',');
      this.update(`${value.slice(0, caret - 1)},${value.slice(caret)}`, caret);
      return;
    }
    const isPasted =
      inputType === 'insertFromPaste' || (inputType === 'insertText' && (data?.length ?? 0) > 1);
    this.update(isPasted ? toLocalFormat(value, this.decimals()) : value, caret);
  }

  /** Normaliza el texto y deja el cursor tras los mismos dígitos que tenía delante. */
  private update(raw: string, caret: number): void {
    // El punto escrito es decimal (`100.5`) hasta que un tercer dígito muestra que separa miles.
    const [, fraction] = raw.split(',');
    if (this.hasTypedDot && this.decimals() < 3 && (fraction?.replace(/\D/g, '').length ?? 0) > 2) {
      raw = raw.replace(',', '.');
    }
    const text = normalizeAmountText(raw, this.currency());
    this.hasTypedDot &&= text.includes(',');
    this.text.set(text);
    this.onChange(text);

    const field = this.field().nativeElement;
    const display = this.display();
    // Angular no reescribe el campo si el texto normalizado no cambió.
    field.value = display;
    if (field.ownerDocument.activeElement === field) {
      const position = caret >= raw.length ? display.length : findCaret(display, raw.slice(0, caret));
      field.setSelectionRange(position, position);
    }
  }
}

/** Posición de `display` que deja delante los mismos dígitos que `before`. */
function findCaret(display: string, before: string): number {
  let pending = before.replace(/\D/g, '').length;
  let position = 0;
  while (position < display.length && pending > 0) {
    if (/\d/.test(display[position])) {
      pending--;
    }
    position++;
  }
  return before.endsWith(',') && display[position] === ',' ? position + 1 : position;
}
