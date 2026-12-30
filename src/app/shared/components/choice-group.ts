import { Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IonIcon } from '@ionic/angular';

export interface Choice {
  id: string;
  label: string;
  icon?: string;
  color?: string;
}

let nextId = 0;

/** Selección única con botones táctiles. Usa radios nativos por accesibilidad y teclado. */
@Component({
  selector: 'app-choice-group',
  imports: [IonIcon],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ChoiceGroup), multi: true },
  ],
  template: `
    <fieldset [disabled]="disabled()">
      <legend>{{ label() }}</legend>
      <div class="choices" [class.single-row]="singleRow()" [class.compact]="compact()">
        @for (choice of choices(); track choice.id) {
          <label>
            <input
              type="radio"
              [name]="name"
              [value]="choice.id"
              [checked]="choice.id === value()"
              (change)="select(choice.id)"
              (blur)="onTouched()"
            />
            @if (choice.icon) {
              <ion-icon [name]="choice.icon" [style.color]="choice.color" aria-hidden="true" />
            }
            @if (compact() && !choice.icon) {
              <span class="swatch" [style.background]="choice.color"></span>
            }
            <span class="text">{{ choice.label }}</span>
          </label>
        }
      </div>
    </fieldset>
  `,
  styles: `
    fieldset {
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 8px;
      padding: 0;
      font-size: 0.85rem;
      color: var(--app-muted);
    }
    .choices {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .single-row {
      flex-wrap: nowrap;
      margin: 0 -16px;
      padding: 3px 16px;
      overflow-x: auto;
      scrollbar-width: none;
    }
    /* La rueda del ratón no desplaza en horizontal. */
    @media (hover: hover) and (pointer: fine) {
      .single-row {
        flex-wrap: wrap;
      }
    }
    label {
      flex: none;
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 44px;
      padding: 0 14px;
      border: 1px solid var(--app-border);
      border-radius: 14px;
      background: var(--app-surface);
      font-size: 0.92rem;
      cursor: pointer;
      transition: transform 120ms ease-out, background-color 150ms ease-out;
    }
    fieldset:enabled label:active {
      transform: scale(0.96);
    }
    input {
      position: absolute;
      inset: 0;
      margin: 0;
      opacity: 0;
      cursor: inherit;
    }
    label:has(input:checked) {
      border-color: var(--ion-color-primary);
      background: rgba(var(--ion-color-primary-rgb), 0.14);
      font-weight: 600;
    }
    label:has(input:focus-visible) {
      outline: 2px solid var(--ion-color-primary);
      outline-offset: 2px;
    }
    fieldset:disabled label {
      opacity: 0.55;
      cursor: default;
    }
    ion-icon {
      font-size: 18px;
    }
    /* Columnas repartidas para no dejar un hueco a la derecha. */
    .compact {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
    }
    .compact label {
      justify-content: center;
      padding: 0;
    }
    .compact ion-icon {
      font-size: 22px;
    }
    .compact .text {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .swatch {
      width: 24px;
      height: 24px;
      border-radius: 50%;
    }
  `,
})
export class ChoiceGroup implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly choices = input.required<readonly Choice[]>();
  /** Una fila con desplazamiento horizontal, para que las opciones no ocupen toda la pantalla. */
  readonly singleRow = input(false);
  /** Solo icono o muestra de color; el texto queda para lectores de pantalla. */
  readonly compact = input(false);

  protected readonly name = `choice-group-${nextId++}`;
  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  private onChange: (value: string) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected select(id: string): void {
    this.value.set(id);
    this.onChange(id);
  }
}
