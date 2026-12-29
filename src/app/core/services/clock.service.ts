import { DOCUMENT, Injectable, NgZone, inject, signal } from '@angular/core';
import { todayIso } from '../utils/date';

const CHECK_INTERVAL_MS = 60_000;

/** Fecha de hoy como signal. Se renueva sola: la app puede seguir abierta varios días. */
@Injectable({ providedIn: 'root' })
export class ClockService {
  private readonly document = inject(DOCUMENT);
  private readonly current = signal(todayIso());
  readonly today = this.current.asReadonly();

  constructor() {
    const refresh = () => this.current.set(todayIso());
    this.document.addEventListener('visibilitychange', refresh);
    // Fuera de la zona, para que un temporizador permanente no retrase el service worker.
    inject(NgZone).runOutsideAngular(() => setInterval(refresh, CHECK_INTERVAL_MS));
  }
}
