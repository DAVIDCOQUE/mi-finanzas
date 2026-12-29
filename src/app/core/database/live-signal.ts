import { Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { liveQuery } from 'dexie';
import { from } from 'rxjs';

/** Signal que se actualiza al cambiar las tablas consultadas. Es `undefined` hasta la primera lectura. */
export function liveSignal<T>(query: () => Promise<T>): Signal<T | undefined> {
  return toSignal(from(liveQuery(query)));
}
