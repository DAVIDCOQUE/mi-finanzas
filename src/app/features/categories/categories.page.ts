import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonLabel, IonRouterLink, IonRouterLinkWithHref,
  IonSegment, IonSegmentButton, IonTitle, IonToolbar,
} from '@ionic/angular';
import { CategoryKind } from '../../core/models';
import { LedgerService } from '../../core/services/ledger.service';

@Component({
  selector: 'app-categories-page',
  imports: [
    IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonLabel, IonRouterLink, IonRouterLinkWithHref,
    IonSegment, IonSegmentButton, IonTitle, IonToolbar, RouterLink,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/settings" text="" aria-label="Volver" />
        </ion-buttons>
        <ion-title>Categorías</ion-title>
        <ion-buttons slot="end">
          <ion-button
            routerLink="/categories/new"
            [queryParams]="{ kind: kind() }"
            aria-label="Crear categoría"
          >
            <ion-icon slot="icon-only" name="add-outline" aria-hidden="true" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      <ion-segment [value]="kind()" (ionChange)="setKind($event.detail.value)" aria-label="Tipo">
        <ion-segment-button value="expense"><ion-label>Gastos</ion-label></ion-segment-button>
        <ion-segment-button value="income"><ion-label>Ingresos</ion-label></ion-segment-button>
      </ion-segment>
      @for (group of groups(); track group.title) {
        <h2 class="app-section-title">{{ group.title }}</h2>
        <ul class="app-card app-rows">
          @for (category of group.categories; track category.id) {
            <li>
              <a class="app-row" [routerLink]="['/categories', category.id]" routerDirection="forward">
                <ion-icon class="app-tinted-icon" [name]="category.icon" [style.color]="category.color" aria-hidden="true" />
                <span class="app-row-text app-row-title">{{ category.name }}</span>
                <ion-icon name="chevron-forward-outline" aria-hidden="true" />
              </a>
            </li>
          }
        </ul>
      }
    </ion-content>
  `,
})
export class CategoriesPage {
  private readonly ledger = inject(LedgerService);
  protected readonly kind = signal<CategoryKind>('expense');

  protected readonly groups = computed(() => {
    const categories = this.ledger
      .categories()
      .filter(({ kind }) => kind === this.kind())
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return [
      { title: 'Activas', categories: categories.filter(({ isActive }) => isActive) },
      { title: 'Inactivas', categories: categories.filter(({ isActive }) => !isActive) },
    ].filter((group) => group.categories.length > 0);
  });

  protected setKind(value: unknown): void {
    this.kind.set(value === 'income' ? 'income' : 'expense');
  }
}
