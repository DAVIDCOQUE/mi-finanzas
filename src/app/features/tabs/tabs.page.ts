import { Location } from '@angular/common';
import { Component, DOCUMENT, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  IonIcon, IonLabel, IonRouterLinkWithHref, IonTabBar, IonTabButton, IonTabs,
} from '@ionic/angular';
import { fromEvent, map } from 'rxjs';

@Component({
  selector: 'app-tabs-page',
  imports: [
    IonIcon, IonLabel, IonRouterLinkWithHref, IonTabBar, IonTabButton, IonTabs, RouterLink,
  ],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        @for (tab of tabs; track tab.path; let index = $index) {
          @if (index === 2) {
            <a
              class="register"
              routerLink="/transactions/new"
              routerDirection="forward"
              aria-label="Registrar movimiento"
            >
              <span><ion-icon name="add-outline" aria-hidden="true" /></span>
              <strong aria-hidden="true">Registrar</strong>
            </a>
          }
          <ion-tab-button
            [layout]="isDesktop() ? 'icon-start' : 'icon-top'"
            [tab]="tab.path"
            [href]="tab.href"
          >
            <ion-icon [name]="tab.icon" aria-hidden="true" />
            <ion-label>{{ tab.label }}</ion-label>
          </ion-tab-button>
        }
      </ion-tab-bar>
    </ion-tabs>
  `,
  styles: `
    .register {
      display: grid;
      flex: 1;
      place-items: center;
      max-width: 168px;
      height: 100%;
      text-decoration: none;
    }
    .register span {
      display: grid;
      place-items: center;
      width: 52px;
      height: 44px;
      border-radius: 16px;
      background: var(--ion-color-primary);
      color: var(--ion-color-primary-contrast);
      font-size: 28px;
      transition: transform 120ms ease-out;
    }
    .register:active span {
      transform: scale(0.92);
    }
    .register:focus-visible {
      outline: 2px solid var(--ion-color-primary);
      outline-offset: -2px;
      border-radius: 16px;
    }
    .register strong {
      display: none;
    }
    ion-tab-button ion-icon {
      transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    ion-tab-button.tab-selected ion-icon {
      transform: translateY(-1px) scale(1.1);
    }

    /* En escritorio, menú lateral en lugar de barra inferior. */
    @media (min-width: 1024px) {
      ion-tabs {
        flex-direction: row;
      }
      ion-tab-bar {
        order: -1;
        flex-direction: column;
        justify-content: flex-start;
        gap: 6px;
        width: 13rem;
        height: 100%;
        padding: 20px 12px;
        border-top: 0;
        border-inline-end: 1px solid var(--app-border);
      }
      ion-tab-button {
        flex: none;
        justify-content: flex-start;
        width: 100%;
        max-width: none;
        height: 3rem;
        border-radius: 14px;
        overflow: hidden;
        font-size: 1rem;
      }
      ion-tab-button::part(native) {
        padding-inline: 16px;
      }
      ion-tab-button.tab-selected {
        background: rgba(var(--ion-color-primary-rgb), 0.14);
        font-weight: 600;
      }
      .register {
        display: flex;
        flex: none;
        order: -1;
        gap: 14px;
        width: 100%;
        max-width: none;
        height: 3rem;
        margin-bottom: 8px;
        padding-inline: 14px;
        border-radius: 14px;
        background: var(--ion-color-primary);
        color: var(--ion-color-primary-contrast);
      }
      .register span {
        width: auto;
        height: auto;
        font-size: 24px;
      }
      .register:focus-visible {
        outline-offset: 2px;
      }
      .register strong {
        display: block;
        font-size: 1rem;
      }
      ion-label {
        margin: 0 0 0 14px;
        font-size: 1rem;
      }
    }
  `,
})
export class TabsPage {
  private readonly desktop = inject(DOCUMENT).defaultView!.matchMedia('(min-width: 1024px)');
  protected readonly isDesktop = toSignal(
    fromEvent<MediaQueryListEvent>(this.desktop, 'change').pipe(map(({ matches }) => matches)),
    { initialValue: this.desktop.matches },
  );
  private readonly location = inject(Location);
  protected readonly tabs = [
    { path: 'dashboard', label: 'Inicio', icon: 'home-outline' },
    { path: 'transactions', label: 'Movimientos', icon: 'swap-vertical-outline' },
    { path: 'accounts', label: 'Cuentas', icon: 'wallet-outline' },
    { path: 'goals', label: 'Metas', icon: 'flag-outline' },
  ].map((tab) => ({ ...tab, href: this.location.prepareExternalUrl(`/tabs/${tab.path}`) }));
}
