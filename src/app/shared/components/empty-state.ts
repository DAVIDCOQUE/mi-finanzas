import { Component, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';

@Component({
  selector: 'app-empty-state',
  imports: [IonIcon],
  template: `
    <ion-icon [name]="icon()" aria-hidden="true" />
    <h2>{{ heading() }}</h2>
    <p>{{ message() }}</p>
    <ng-content />
  `,
  styles: `
    :host {
      display: block;
      max-width: 34ch;
      margin: 18vh auto 0;
      text-align: center;
    }
    ion-icon {
      font-size: 36px;
      color: var(--ion-color-primary);
    }
    h2 {
      margin: 12px 0 6px;
      font-size: 1.15rem;
      font-weight: 700;
    }
    p {
      margin: 0;
      line-height: 1.5;
      color: var(--app-muted);
    }
    p + ::ng-deep * {
      margin-top: 18px;
    }
  `,
})
export class EmptyState {
  readonly icon = input.required<string>();
  readonly heading = input.required<string>();
  readonly message = input.required<string>();
}
