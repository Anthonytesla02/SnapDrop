import type { StickerRecord } from '../types';

const DB_NAME = 'snapdrop-db';
const DB_VERSION = 1;
const STORE_NAME = 'stickers';
const LEGACY_LOCAL_KEY = 'snapdrop.stickers.v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function idbLoadStickers(): Promise<StickerRecord[] | null> {
  try {
    const db = await openDb();
    const records = await new Promise<StickerRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StickerRecord[]) || []);
      req.onerror = () => reject(req.error ?? new Error('Failed to read stickers'));
    });
    db.close();

    if (records.length > 0) {
      return records.sort((a, b) => b.createdAt - a.createdAt);
    }

    // One-time migration from legacy localStorage if present
    try {
      const raw = localStorage.getItem(LEGACY_LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          await idbSaveStickers(parsed as StickerRecord[]);
          localStorage.removeItem(LEGACY_LOCAL_KEY);
          return parsed as StickerRecord[];
        }
      }
    } catch {
      // Ignore legacy parse errors
    }

    return [];
  } catch {
    return null;
  }
}

export async function idbSaveStickers(stickers: StickerRecord[]): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const sticker of stickers) {
        store.put(sticker);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save stickers'));
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}
