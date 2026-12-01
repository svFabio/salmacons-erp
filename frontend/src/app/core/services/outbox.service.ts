import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OutboxEntry, TipoOperacionOutbox } from '../models/salmatecons.models';

const DB_NAME = 'salmatecons_offline';
const STORE_NAME = 'outbox_queue';

@Injectable({ providedIn: 'root' })
export class OutboxService {
  private readonly http = inject(HttpClient);
  private readonly itemsSubject = new BehaviorSubject<OutboxEntry[]>([]);
  private readonly onlineSubject = new BehaviorSubject<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  public readonly items$ = this.itemsSubject.asObservable();
  public readonly isOnline$ = this.onlineSubject.asObservable();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.onlineSubject.next(true);
        void this.sincronizarPendientes();
      });
      window.addEventListener('offline', () => {
        this.onlineSubject.next(false);
      });
    }
    void this.cargarDesdeIndexedDb();
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'clientUuid' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  private async cargarDesdeIndexedDb(): Promise<void> {
    const db = await this.openDb();
    if (!db) {
      return;
    }
    const items = await new Promise<OutboxEntry[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as OutboxEntry[]) ?? []);
      req.onerror = () => resolve([]);
    });
    items.sort((a, b) => a.capturadoEn.localeCompare(b.capturadoEn));
    this.itemsSubject.next(items);
  }

  private async persistirItem(entry: OutboxEntry): Promise<void> {
    const db = await this.openDb();
    if (!db) {
      return;
    }
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async encolar(
    tipo: TipoOperacionOutbox,
    detalle: string,
    payload: Record<string, unknown>,
    clientUuid: string = crypto.randomUUID(),
  ): Promise<OutboxEntry> {
    const entry: OutboxEntry = {
      clientUuid,
      tipo,
      detalle,
      capturadoEn: new Date().toISOString(),
      estado: 'PENDIENTE',
      payload,
    };
    await this.persistirItem(entry);
    this.itemsSubject.next([...this.itemsSubject.value, entry]);
    return entry;
  }

  async sincronizarPendientes(): Promise<{ sincronizados: number; conflictos: number }> {
    const pendientes = this.itemsSubject.value.filter((i) => i.estado === 'PENDIENTE');
    if (pendientes.length === 0 || !this.onlineSubject.value) {
      return { sincronizados: 0, conflictos: 0 };
    }

    const respuesta = await firstValueFrom(
      this.http.post<{ clientUuid: string; estado: 'SINCRONIZADO' | 'CONFLICTO'; detalle?: string }[]>(
        `${environment.apiUrl}/sync/outbox`,
        {
          operaciones: pendientes.map((p) => ({
            clientUuid: p.clientUuid,
            tipo: p.tipo,
            payload: p.payload,
          })),
        },
      ),
    );

    const mapaRes = new Map(respuesta.map((r) => [r.clientUuid, r]));
    let sincronizados = 0;
    let conflictos = 0;

    const actualizados = await Promise.all(
      this.itemsSubject.value.map(async (item) => {
        const res = mapaRes.get(item.clientUuid);
        if (!res) {
          return item;
        }
        if (res.estado === 'SINCRONIZADO') {
          sincronizados += 1;
        } else {
          conflictos += 1;
        }
        const nuevo: OutboxEntry = {
          ...item,
          estado: res.estado,
          errorDetalle: res.detalle,
        };
        await this.persistirItem(nuevo);
        return nuevo;
      }),
    );

    this.itemsSubject.next(actualizados);
    return { sincronizados, conflictos };
  }
}
