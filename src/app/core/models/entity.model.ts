/** Campos comunes a toda entidad persistida. */
export interface Entity {
  id: string;
  /** Instante UTC en ISO 8601. */
  createdAt: string;
  /** Instante UTC en ISO 8601. Base para una sincronización futura. */
  updatedAt: string;
}

/** Datos de una entidad sin los campos que asigna el repositorio. Conserva las uniones discriminadas. */
export type EntityData<T extends Entity> = T extends Entity ? Omit<T, keyof Entity> : never;
