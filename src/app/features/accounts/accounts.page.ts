import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink, IonTitle, IonToolbar,
} from '@ionic/angular';
import { Account } from '../../core/models';
import { LedgerService } from '../../core/services/ledger.service';
import { AccountRows } from '../../shared/components/account-rows';
import { EmptyState } from '../../shared/components/empty-state';
import { TotalsCard } from '../../shared/components/totals-card';

interface AccountGroup {
  title: string;
  includes: (account: Account) => boolean;
}

const GROUPS: readonly AccountGroup[] = [
  {
    title: 'Dinero disponible',
    includes: ({ type, isActive }) => isActive && ['bank', 'wallet', 'cash'].includes(type),
  },
  {
    title: 'Ahorros e inversión',
    includes: ({ type, isActive }) => isActive && ['savings', 'investment'].includes(type),
  },
  { title: 'Tarjetas de crédito', includes: ({ type, isActive }) => isActive && type === 'credit' },
  { title: 'Inactivas', includes: ({ isActive }) => !isActive },
];

@Component({
  selector: 'app-accounts-page',
  imports: [
    AccountRows, EmptyState, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRouterLink,
    IonTitle, IonToolbar, RouterLink, TotalsCard,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>Cuentas</ion-title>
        <ion-buttons slot="end">
          <ion-button routerLink="/accounts/new" aria-label="Crear cuenta">
            <ion-icon slot="icon-only" name="add-outline" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      @if (ledger.ready()) {
        @if (groups().length) {
          <app-totals-card />
          @for (group of groups(); track group.title) {
            <h2 class="app-section-title">{{ group.title }}</h2>
            <app-account-rows [accounts]="group.accounts" />
          }
        } @else {
          <app-empty-state
            icon="wallet-outline"
            heading="Sin cuentas"
            message="Agrega dónde tienes tu dinero: banco, billetera, efectivo o tarjetas."
          >
            <ion-button routerLink="/accounts/new">Crear cuenta</ion-button>
          </app-empty-state>
        }
      }
    </ion-content>
  `,
})
export class AccountsPage {
  protected readonly ledger = inject(LedgerService);

  protected readonly groups = computed(() =>
    GROUPS.map(({ title, includes }) => ({
      title,
      accounts: this.ledger.accounts().filter(includes),
    })).filter((group) => group.accounts.length > 0),
  );
}
