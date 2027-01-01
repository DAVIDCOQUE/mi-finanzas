import { Component, computed, inject, signal } from '@angular/core';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, NavController,
} from '@ionic/angular';
import { AppError } from '../../core/errors/app-error';
import { BackupService } from '../../core/services/backup.service';
import { LedgerService } from '../../core/services/ledger.service';
import { NotificationService } from '../../core/services/notification.service';
import { SettingsService } from '../../core/services/settings.service';
import { parseBackup } from '../../core/utils/backup';
import { formatShortDate, toIsoDate, todayIso } from '../../core/utils/date';
import { downloadFile } from '../../shared/utils/download-file';

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const RESET_WORD = 'BORRAR';
const START_OVER_WORD = 'CERO';

@Component({
  selector: 'app-backup-page',
  imports: [IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/settings" text="" aria-label="Volver" />
        </ion-buttons>
        <ion-title>Respaldo y datos</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      <section class="app-card">
        <h2>Respaldo completo</h2>
        <p>
          Un archivo con todas tus cuentas, movimientos, presupuestos y metas. No está cifrado: guárdalo
          en un lugar privado, fuera de este teléfono.
        </p>
        <p>{{ lastBackup() }}</p>
        <ion-button expand="block" [disabled]="busy()" (click)="exportJson()">Descargar respaldo</ion-button>
        <ion-button expand="block" fill="outline" [disabled]="busy()" (click)="file.click()">
          Restaurar un respaldo
        </ion-button>
        <input #file type="file" accept=".json,application/json" hidden (change)="importJson(file)" />
      </section>

      <section class="app-card">
        <h2>Movimientos para Excel</h2>
        <p>Archivo CSV con todo el historial. Sirve para analizarlo, no para restaurar la app.</p>
        <ion-button expand="block" fill="outline" [disabled]="busy()" (click)="exportCsv()">
          Descargar CSV
        </ion-button>
      </section>

      <section class="app-card">
        <h2>Empezar de cero</h2>
        <p>
          Borra los movimientos y deja todas las cuentas y tarjetas en $ 0. Conserva tus cuentas, gastos
          fijos, presupuestos, categorías y metas. Antes descarga un respaldo, por si cambias de idea.
        </p>
        <ion-button expand="block" fill="outline" color="danger" [disabled]="busy()" (click)="startOver()">
          Poner todo en cero
        </ion-button>
      </section>

      <section class="app-card">
        <h2>Eliminar toda la información</h2>
        <p>Borra los datos de este dispositivo y deja la app como recién instalada.</p>
        <ion-button expand="block" fill="outline" color="danger" [disabled]="busy()" (click)="reset()">
          Eliminar todo
        </ion-button>
      </section>
    </ion-content>
  `,
  styles: `
    section + section {
      margin-top: 12px;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 1rem;
      font-weight: 700;
    }
    p {
      margin: 0 0 10px;
      line-height: 1.5;
      color: var(--app-muted);
    }
  `,
})
export class BackupPage {
  private readonly service = inject(BackupService);
  private readonly ledger = inject(LedgerService);
  private readonly settings = inject(SettingsService);
  private readonly notifications = inject(NotificationService);
  private readonly navigation = inject(NavController);
  protected readonly busy = signal(false);

  protected readonly lastBackup = computed(() => {
    const date = this.settings.lastBackupAt();
    return date ? `Último respaldo: ${describeDate(date)}.` : 'Aún no has hecho ninguno.';
  });

  protected async exportJson(): Promise<void> {
    await this.run(async () => {
      await this.downloadBackup();
      await this.notifications.showSuccess('Respaldo descargado');
    });
  }

  protected async exportCsv(): Promise<void> {
    await this.run(async () => {
      const content = await this.service.exportCsv();
      downloadFile(`mi-finanzas-movimientos-${todayIso()}.csv`, content, 'text/csv;charset=utf-8');
      await this.notifications.showSuccess('CSV descargado');
    });
  }

  protected async importJson(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    // Permite volver a elegir el mismo archivo.
    input.value = '';
    if (!file) {
      return;
    }
    await this.run(async () => {
      if (file.size > MAX_FILE_BYTES) {
        throw new AppError('El archivo es demasiado grande para ser un respaldo.');
      }
      const { exportedAt, data } = parseBackup(await file.text());
      const message =
        `Respaldo del ${describeDate(exportedAt)}, con ${count(data.accounts.length, 'cuenta')} y ` +
        `${count(data.transactions.length, 'movimiento')}. Reemplazará todo lo que hay ahora: ` +
        `${count(this.ledger.accounts().length, 'cuenta')} y ` +
        `${count(this.ledger.transactions().length, 'movimiento')}.`;
      if (await this.notifications.confirm('Restaurar respaldo', message, 'Reemplazar')) {
        await this.service.restore(data);
        await this.finish('Respaldo restaurado');
      }
    });
  }

  protected async startOver(): Promise<void> {
    await this.run(async () => {
      const total = count(this.ledger.transactions().length, 'movimiento');
      const message =
        `Se descargará un respaldo, se borrarán ${total} y tus cuentas quedarán en $ 0. ` +
        `Escribe ${START_OVER_WORD} para confirmar.`;
      if (await this.notifications.confirmTyped('Empezar de cero', message, START_OVER_WORD, 'Poner en cero')) {
        await this.downloadBackup();
        await this.service.startOver();
        await this.finish('Todo quedó en cero');
      }
    });
  }

  protected async reset(): Promise<void> {
    await this.run(async () => {
      const message = `No se puede deshacer. Escribe ${RESET_WORD} para confirmar.`;
      if (await this.notifications.confirmTyped('Eliminar todo', message, RESET_WORD, 'Eliminar')) {
        await this.service.reset();
        await this.finish('Información eliminada');
      }
    });
  }

  private async downloadBackup(): Promise<void> {
    const startedAt = new Date().toISOString();
    const content = await this.service.exportJson();
    downloadFile(`mi-finanzas-${todayIso()}.json`, content, 'application/json');
    await this.settings.setLastBackup(startedAt);
  }

  /** Vuelve a Inicio y descarta las pantallas abiertas con datos que ya no existen. */
  private async finish(message: string): Promise<void> {
    await this.navigation.navigateRoot('/tabs/dashboard', { replaceUrl: true });
    await this.notifications.showSuccess(message);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      await action();
    } finally {
      this.busy.set(false);
    }
  }
}

function describeDate(timestamp: string): string {
  const date = toIsoDate(new Date(timestamp));
  return `${formatShortDate(date)} ${date.slice(0, 4)}`;
}

function count(total: number, noun: string): string {
  return `${total} ${noun}${total === 1 ? '' : 's'}`;
}
