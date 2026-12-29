import { Table } from 'dexie';
import { AppError } from '../errors/app-error';
import { Entity, EntityData } from '../models';
import { createId } from '../utils/id';

/** Acceso a datos común. Asigna el identificador y las marcas de tiempo. */
export abstract class BaseRepository<T extends Entity> {
  protected abstract readonly table: Table<T, string>;

  findAll(): Promise<T[]> {
    return this.table.toArray();
  }

  findById(id: string): Promise<T | undefined> {
    return this.table.get(id);
  }

  async create(data: EntityData<T>): Promise<T> {
    const now = new Date().toISOString();
    const entity = { ...data, id: createId(), createdAt: now, updatedAt: now } as unknown as T;
    await this.table.add(entity);
    return entity;
  }

  /** Reemplaza los datos completos, de modo que no sobrevivan campos de un tipo anterior. */
  async replace(id: string, data: EntityData<T>): Promise<T> {
    return this.table.db.transaction('rw', this.table, async () => {
      const current = await this.table.get(id);
      if (!current) {
        throw new AppError('El registro ya no existe.');
      }
      const entity = {
        ...data,
        id,
        createdAt: current.createdAt,
        updatedAt: new Date().toISOString(),
      } as unknown as T;
      await this.table.put(entity);
      return entity;
    });
  }

  remove(id: string): Promise<void> {
    return this.table.delete(id);
  }
}
