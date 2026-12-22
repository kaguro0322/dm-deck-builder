import type { DeckData } from '../types';

const DB_NAME = 'dm-deck-builder-db';
const DB_VERSION = 1;
const STORE_CACHE = 'cache';
const STORE_DECKS = 'decks';
const CACHE_KEY_SHEET = 'spreadsheet_csv_cache';
const CACHE_KEY_DRAFT = 'current_deck_draft';

export interface StoredSheetCache {
  key: string;
  cardsCsv: string;
  masterCsv: string | null;
  syncedAt: string;
}

interface StoredDraft {
  key: string;
  deck: DeckData;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB が利用できません。'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_DECKS)) {
        db.createObjectStore(STORE_DECKS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open error'));
  });

  return dbPromise;
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

/**
 * カードリストCSVキャッシュを読み込む
 */
export async function loadCachedSheetData(): Promise<StoredSheetCache | null> {
  return idbGet<StoredSheetCache>(STORE_CACHE, CACHE_KEY_SHEET);
}

/**
 * カードリストCSVキャッシュを保存する
 */
export async function saveCachedSheetData(
  cardsCsv: string,
  masterCsv: string | null,
  syncedAt: string,
): Promise<void> {
  try {
    await idbPut<StoredSheetCache>(STORE_CACHE, {
      key: CACHE_KEY_SHEET,
      cardsCsv,
      masterCsv,
      syncedAt,
    });
  } catch {
    // プライベートブラウズ等で保存できない場合はメモリ運用を継続
  }
}

/**
 * 保存済みマイデッキ一覧をすべて取得する（更新日時降順）
 */
export async function loadSavedDecks(): Promise<DeckData[]> {
  const decks = await idbGetAll<DeckData>(STORE_DECKS);
  return decks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * デッキを端末へ保存（新規・上書き）する
 */
export async function saveDeckToStorage(deck: DeckData): Promise<void> {
  await idbPut<DeckData>(STORE_DECKS, deck);
}

/**
 * 保存済みデッキを削除する
 */
export async function deleteDeckFromStorage(deckId: string): Promise<void> {
  await idbDelete(STORE_DECKS, deckId);
}

/**
 * 編集中デッキの自動下書きを読み込む
 */
export async function loadDeckDraft(): Promise<DeckData | null> {
  const stored = await idbGet<StoredDraft>(STORE_CACHE, CACHE_KEY_DRAFT);
  if (stored?.deck) return stored.deck;

  try {
    const fallback = localStorage.getItem(CACHE_KEY_DRAFT);
    if (fallback) return JSON.parse(fallback) as DeckData;
  } catch {
    // ignore
  }
  return null;
}

/**
 * 編集中デッキの自動下書きを保存する
 */
export async function saveDeckDraft(deck: DeckData): Promise<void> {
  try {
    await idbPut<StoredDraft>(STORE_CACHE, {
      key: CACHE_KEY_DRAFT,
      deck,
    });
  } catch {
    try {
      localStorage.setItem(CACHE_KEY_DRAFT, JSON.stringify(deck));
    } catch {
      // ignore
    }
  }
}
