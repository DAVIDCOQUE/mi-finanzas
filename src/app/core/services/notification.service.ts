import { Injectable, inject } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { FeedbackService } from './feedback.service';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly toasts = inject(ToastController);
  private readonly alerts = inject(AlertController);
  private readonly feedback = inject(FeedbackService);

  async showError(message: string): Promise<void> {
    const toast = await this.toasts.create({ message, color: 'danger', duration: 4000, position: 'top' });
    await toast.present();
  }

  async showSuccess(message: string): Promise<void> {
    this.feedback.play('saved');
    const toast = await this.toasts.create({
      message,
      color: 'success',
      cssClass: 'app-passive-toast',
      duration: 1500,
      position: 'top',
    });
    await toast.present();
  }

  /** Pide confirmación antes de una acción importante. */
  async confirm(header: string, message: string, actionLabel: string): Promise<boolean> {
    const alert = await this.alerts.create({
      header,
      message,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: actionLabel, role: 'confirm' },
      ],
    });
    await alert.present();
    return (await alert.onDidDismiss()).role === 'confirm';
  }

  /** Confirmación para acciones irreversibles: exige escribir `word`. */
  async confirmTyped(
    header: string,
    message: string,
    word: string,
    actionLabel: string,
  ): Promise<boolean> {
    const alert = await this.alerts.create({
      header,
      message,
      inputs: [{ name: 'word', type: 'text', attributes: { autocomplete: 'off', 'aria-label': word } }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: actionLabel,
          role: 'confirm',
          // Devolver `false` mantiene abierto el aviso.
          handler: (data: { word?: string }) => data.word?.trim().toUpperCase() === word,
        },
      ],
    });
    await alert.present();
    return (await alert.onDidDismiss()).role === 'confirm';
  }

  /** Aviso persistente con una acción. Devuelve `true` si el usuario la elige. */
  async askAction(message: string, actionLabel: string): Promise<boolean> {
    const toast = await this.toasts.create({
      message,
      position: 'top',
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        { text: actionLabel, role: 'confirm' },
      ],
    });
    await toast.present();
    return (await toast.onDidDismiss()).role === 'confirm';
  }
}
