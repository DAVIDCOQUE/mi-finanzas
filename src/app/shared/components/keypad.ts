import { Component, inject, output } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { FeedbackService } from '../../core/services/feedback.service';

@Component({
  selector: 'app-keypad',
  imports: [IonIcon],
  host: { role: 'group', 'aria-label': 'Teclado numérico' },
  template: `
    @for (key of keys; track key) {
      <!-- Sin foco propio, para que el importe lo conserve. -->
      <button
        type="button"
        [attr.aria-label]="key === 'delete' ? 'Borrar' : null"
        (mousedown)="$event.preventDefault()"
        (click)="press(key)"
      >
        @if (key === 'delete') {
          <ion-icon name="backspace-outline" aria-hidden="true" />
        } @else {
          {{ key }}
        }
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
    }
    button {
      display: grid;
      place-items: center;
      height: 48px;
      border-radius: 12px;
      background: var(--app-surface);
      color: inherit;
      font-size: 1.35rem;
      font-weight: 500;
      touch-action: manipulation;
      transition: transform 120ms ease-out;
    }
    button:active {
      background: var(--app-border);
      transform: scale(0.95);
    }
    @media (hover: hover) and (pointer: fine) {
      :host {
        display: none;
      }
    }
  `,
})
export class Keypad {
  readonly pressed = output<string>();
  protected readonly keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'delete'];
  private readonly feedback = inject(FeedbackService);

  protected press(key: string): void {
    this.feedback.play('tap');
    this.pressed.emit(key);
  }
}
