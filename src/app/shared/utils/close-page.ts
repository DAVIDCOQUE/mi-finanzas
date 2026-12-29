import { inject } from '@angular/core';
import { IonRouterOutlet, NavController } from '@ionic/angular';

/** Devuelve una función que vuelve a la pantalla anterior, o a `fallback` si se entró por enlace directo. */
export function injectClosePage(fallback: string): () => void {
  const outlet = inject(IonRouterOutlet);
  const navigation = inject(NavController);
  return () => {
    if (outlet.canGoBack()) {
      navigation.back();
    } else {
      void navigation.navigateRoot(fallback, { replaceUrl: true });
    }
  };
}
