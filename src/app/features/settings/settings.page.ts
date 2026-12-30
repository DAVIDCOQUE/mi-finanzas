import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonLabel, IonRouterLinkWithHref,
  IonSegment, IonSegmentButton, IonTitle, IonToggle, IonToolbar,
} from '@ionic/angular';
import { AccentColor, ThemePreference } from '../../core/models';
import { FeedbackService } from '../../core/services/feedback.service';
import { SettingsService } from '../../core/services/settings.service';
import { StorageService } from '../../core/services/storage.service';
import { ChoiceGroup } from '../../shared/components/choice-group';
import { ACCENT_CHOICES } from '../../shared/style-options';

@Component({
  selector: 'app-settings-page',
  imports: [
    ChoiceGroup, FormsModule, IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonLabel, IonSegment,
    IonRouterLinkWithHref, IonSegmentButton, IonTitle, IonToggle, IonToolbar, RouterLink,
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/tabs/dashboard" text="" aria-label="Volver" />
        </ion-buttons>
        <ion-title>Configuración</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      <section class="app-card">
        <h2><ion-icon name="moon-outline" aria-hidden="true" /> Tema</h2>
        <ion-segment
          [value]="settings.theme()"
          (ionChange)="onThemeChange($event.detail.value)"
          aria-label="Tema"
        >
          @for (option of themes; track option.value) {
            <ion-segment-button [value]="option.value">
              <ion-label>{{ option.label }}</ion-label>
            </ion-segment-button>
          }
        </ion-segment>
        <app-choice-group
          label="Color de la app"
          [choices]="accents"
          [compact]="true"
          [ngModel]="settings.accent()"
          (ngModelChange)="onAccentChange($event)"
        />
        <ion-toggle
          justify="space-between"
          [checked]="settings.feedbackEnabled()"
          (ionChange)="onFeedbackChange($event.detail.checked)"
        >
          Sonidos y vibración
        </ion-toggle>
      </section>

      <nav class="app-card app-rows" aria-label="Opciones">
        <a class="app-row" routerLink="/ai-import" routerDirection="forward">
          <ion-icon name="sparkles-outline" aria-hidden="true" />
          <span class="app-row-text app-row-title">Agregar con IA</span>
          <ion-icon name="chevron-forward-outline" aria-hidden="true" />
        </a>
        <a class="app-row" routerLink="/recurring" routerDirection="forward">
          <ion-icon name="calendar-outline" aria-hidden="true" />
          <span class="app-row-text app-row-title">Gastos fijos</span>
          <ion-icon name="chevron-forward-outline" aria-hidden="true" />
        </a>
        <a class="app-row" routerLink="/categories" routerDirection="forward">
          <ion-icon name="pricetags-outline" aria-hidden="true" />
          <span class="app-row-text app-row-title">Categorías</span>
          <ion-icon name="chevron-forward-outline" aria-hidden="true" />
        </a>
        <a class="app-row" routerLink="/budgets" routerDirection="forward">
          <ion-icon name="pie-chart-outline" aria-hidden="true" />
          <span class="app-row-text app-row-title">Presupuestos</span>
          <ion-icon name="chevron-forward-outline" aria-hidden="true" />
        </a>
        <a class="app-row" routerLink="/backup" routerDirection="forward">
          <ion-icon name="shield-checkmark-outline" aria-hidden="true" />
          <span class="app-row-text app-row-title">Respaldo y datos</span>
          <ion-icon name="chevron-forward-outline" aria-hidden="true" />
        </a>
      </nav>

      <section class="app-card">
        <h2><ion-icon name="shield-checkmark-outline" aria-hidden="true" /> Tus datos</h2>
        <p>Se guardan solo en este dispositivo. No se envían a ningún servidor.</p>
        @if (storage.isPersistent()) {
          <p>El navegador no los borrará por falta de espacio.</p>
        } @else {
          <p>El navegador podría borrarlos si falta espacio. Instalar la app reduce ese riesgo.</p>
        }
      </section>
    </ion-content>
  `,
  styles: `
    nav,
    nav + section {
      margin-top: 12px;
    }
    a + a {
      border-top: 1px solid var(--app-border);
    }
    app-choice-group {
      display: block;
      margin-top: 16px;
    }
    ion-toggle {
      width: 100%;
      min-height: 48px;
      margin-top: 12px;
    }
    h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 12px;
      font-size: 1rem;
      font-weight: 700;
    }
    p {
      margin: 0;
      line-height: 1.5;
      color: var(--app-muted);
    }
    p + p {
      margin-top: 8px;
    }
  `,
})
export class SettingsPage {
  protected readonly settings = inject(SettingsService);
  protected readonly storage = inject(StorageService);

  protected readonly themes: readonly { value: ThemePreference; label: string }[] = [
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Oscuro' },
    { value: 'system', label: 'Sistema' },
  ];

  private readonly feedback = inject(FeedbackService);
  protected readonly accents = ACCENT_CHOICES;

  protected async onAccentChange(accent: AccentColor): Promise<void> {
    await this.settings.setAccent(accent);
  }

  protected async onFeedbackChange(enabled: boolean): Promise<void> {
    await this.settings.setFeedbackEnabled(enabled);
    // Muestra de lo que se acaba de activar; apagado no suena.
    this.feedback.play('up');
  }

  protected async onThemeChange(value: unknown): Promise<void> {
    const option = this.themes.find((theme) => theme.value === value);
    if (option) {
      await this.settings.setTheme(option.value);
    }
  }
}
