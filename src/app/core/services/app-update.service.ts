import { DOCUMENT, Injectable, inject } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';
import { NotificationService } from './notification.service';

/** Ofrece recargar cuando el service worker descarga una versión nueva. */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly updates = inject(SwUpdate);
  private readonly notifications = inject(NotificationService);
  private readonly document = inject(DOCUMENT);

  start(): void {
    if (!this.updates.isEnabled) {
      return;
    }
    this.updates.versionUpdates
      .pipe(filter((event) => event.type === 'VERSION_READY'))
      .subscribe(() => void this.offerReload());
  }

  private async offerReload(): Promise<void> {
    if (await this.notifications.askAction('Hay una versión nueva.', 'Actualizar')) {
      this.document.defaultView?.location.reload();
    }
  }
}
