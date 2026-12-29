import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class StorageService {
  /** `true` si el navegador garantiza que no borrará los datos por falta de espacio. */
  readonly isPersistent = signal(false);

  async requestPersistence(): Promise<void> {
    // `navigator.storage` no existe en contextos no seguros.
    const storage = navigator.storage as StorageManager | undefined;
    if (!storage?.persist) {
      return;
    }
    this.isPersistent.set((await storage.persisted()) || (await storage.persist()));
  }
}
