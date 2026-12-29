import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { AmountInput } from './amount-input';

@Component({
  imports: [AmountInput, ReactiveFormsModule],
  template: `<app-amount-input label="Importe" currency="COP" [formControl]="control" />`,
})
class Host {
  readonly control = new FormControl('', { nonNullable: true });
}

describe('AmountInput', () => {
  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const field: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const enter = (value: string, init: InputEventInit) => {
      field.value = value;
      field.dispatchEvent(new InputEvent('input', init));
      return [fixture.componentInstance.control.value, field.value];
    };
    return { fixture, field, enter };
  }

  it('agrupa miles mientras se escribe', () => {
    const { enter } = setup();
    expect(enter('25000', { data: '0', inputType: 'insertText' })).toEqual(['25000', '25.000']);
  });

  it('usa el punto escrito como decimal', () => {
    const { enter } = setup();
    enter('12', { data: '2', inputType: 'insertText' });
    expect(enter('12.', { data: '.', inputType: 'insertText' })).toEqual(['12,', '12,']);
  });

  const typeText = (field: HTMLInputElement, text: string) => {
    for (const char of text) {
      const at = field.selectionStart!;
      field.setRangeText(char, at, field.selectionEnd!, 'end');
      field.dispatchEvent(new InputEvent('input', { data: char, inputType: 'insertText' }));
    }
  };

  it.each([
    ['25.000', '25000', '25.000'],
    ['1.500.000', '1500000', '1.500.000'],
    ['100.5', '100,5', '100,5'],
    ['100.55', '100,55', '100,55'],
    ['25,50', '25,50', '25,50'],
  ])('interpreta %s escrito tecla a tecla', (typed, value, shown) => {
    const { fixture, field } = setup();
    document.body.append(fixture.nativeElement);
    field.focus();
    typeText(field, typed);
    expect([fixture.componentInstance.control.value, field.value]).toEqual([value, shown]);
  });

  it('conserva la posición del cursor al corregir en medio', () => {
    const { fixture, field, enter } = setup();
    document.body.append(fixture.nativeElement);
    field.focus();
    enter('123456', { data: '6', inputType: 'insertText' });
    field.setSelectionRange(1, 1);
    typeText(field, '98');
    expect(field.value).toBe('19.823.456');
  });

  it('distingue decimales y miles al pegar', () => {
    const { enter } = setup();
    expect(enter('1,234.56', { inputType: 'insertFromPaste' })[0]).toBe('1234,56');
    expect(enter('1,234,567', { inputType: 'insertFromPaste' })[0]).toBe('1234567');
    expect(enter('25,000', { inputType: 'insertFromPaste' })[0]).toBe('25000');
    expect(enter('100.5', { inputType: 'insertFromPaste' })[0]).toBe('100,5');
    expect(enter('1.500', { inputType: 'insertFromPaste' })[0]).toBe('1500');
  });

  it('borrar un dígito no convierte los miles en decimales', () => {
    const { enter } = setup();
    expect(enter('1.23', { inputType: 'deleteContentBackward' })).toEqual(['123', '123']);
  });

  it('muestra el valor que escribe el formulario', () => {
    const { fixture, field } = setup();
    fixture.componentInstance.control.setValue('1234,5');
    fixture.detectChanges();
    expect(field.value).toBe('1.234,5');
  });
});
