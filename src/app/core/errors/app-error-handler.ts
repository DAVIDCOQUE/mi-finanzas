import { ErrorHandler, Injectable, Injector, inject } from '@angular/core';
import { NotificationService } from '../services/notification.service';
import { AppError } from './app-error';

const GENERIC_MESSAGE = 'Ocurrió un error inesperado. Inténtalo de nuevo.';

/** Punto único de tratamiento de errores no capturados. */
@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly injector = inject(Injector);

  handleError(error: unknown): void {
    console.error(error);
    // Las promesas rechazadas llegan envueltas por zone.js o por el evento del navegador.
    const cause = (error as { rejection?: unknown } | null)?.rejection ?? error;
    const message = cause instanceof AppError ? cause.message : GENERIC_MESSAGE;
    // Resolución diferida: ErrorHandler se crea antes que los servicios de Ionic.
    this.injector
      .get(NotificationService)
      .showError(message)
      .catch((toastError) => console.error(toastError));
  }
}
