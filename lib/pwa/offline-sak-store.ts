'use client';

import {
  OFFLINE_SAK_DB_NAME,
  OFFLINE_SAK_DB_VERSION,
  OFFLINE_SAK_MAX_RECENTS,
  OFFLINE_SAK_OBJECT_STORE,
  type OfflineSakRecord,
  assertOfflineSakRecordShape,
  upsertOfflineSakRecords,
} from '@/lib/pwa/offline-sak-records';
import type { OfflineSakPayload } from '@/lib/pwa/offline-sak-public-content';

export { OFFLINE_SAK_DB_NAME, OFFLINE_SAK_OBJECT_STORE } from '@/lib/pwa/offline-sak-records';

function openOfflineSakDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('indexedDB_missing'));
      return;
    }
    const request = indexedDB.open(OFFLINE_SAK_DB_NAME, OFFLINE_SAK_DB_VERSION);
    request.onerror = () => reject(request.error ?? new Error('idb_open_failed'));
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(OFFLINE_SAK_OBJECT_STORE)) {
        const store = db.createObjectStore(OFFLINE_SAK_OBJECT_STORE, { keyPath: 'id' });
        store.createIndex('openedAt', 'openedAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

async function readAllOfflineSaks(db: IDBDatabase): Promise<OfflineSakRecord[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(OFFLINE_SAK_OBJECT_STORE, 'readonly');
    const store = tx.objectStore(OFFLINE_SAK_OBJECT_STORE);
    const request = store.getAll();
    request.onerror = () => reject(request.error ?? new Error('idb_read_failed'));
    request.onsuccess = () => {
      const rows = Array.isArray(request.result) ? request.result : [];
      resolve(rows.filter(assertOfflineSakRecordShape));
    };
  });
}

async function writeAllOfflineSaks(db: IDBDatabase, records: OfflineSakRecord[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(OFFLINE_SAK_OBJECT_STORE, 'readwrite');
    const store = tx.objectStore(OFFLINE_SAK_OBJECT_STORE);
    store.clear();
    for (const record of records) {
      store.put(record);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('idb_write_failed'));
  });
}

export async function rememberOfflineSak(payload: OfflineSakPayload): Promise<void> {
  if (!payload.id.trim() || !payload.title.trim() || !payload.content.trim()) return;

  const incoming: OfflineSakRecord = {
    id: payload.id.trim(),
    title: payload.title.trim(),
    content: payload.content.trim(),
    openedAt: Date.now(),
  };

  try {
    const db = await openOfflineSakDb();
    const existing = await readAllOfflineSaks(db);
    const next = upsertOfflineSakRecords(existing, incoming, OFFLINE_SAK_MAX_RECENTS);
    await writeAllOfflineSaks(db, next);
    db.close();
  } catch {
    // Offline cache is best-effort; never block the sak page.
  }
}
