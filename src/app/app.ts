import { Component, inject } from '@angular/core';
import { IonApp, IonContent, IonRouterOutlet } from '@ionic/angular';
import { StartupService } from './core/services/startup.service';
import { EmptyState } from './shared/components/empty-state';

@Component({
  selector: 'app-root',
  imports: [IonApp, IonContent, IonRouterOutlet, EmptyState],
  template: `
    <ion-app>
      @if (databaseFailed()) {
        <ion-content class="app-page">
          <app-empty-state
            icon="warning-outline"
            heading="No se pudo abrir el almacenamiento"
            message="Tus datos se guardan en este navegador. Sal del modo incógnito, libera espacio y vuelve a abrir la app."
          />
        </ion-content>
      } @else {
        <ion-router-outlet />
      }
    </ion-app>
  `,
})
export class App {
  protected readonly databaseFailed = inject(StartupService).databaseFailed;
}
