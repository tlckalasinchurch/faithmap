export interface OfflineDraftRecord {
  key: string;
  periodId: string;
  groupId: string;
  payload: Record<string, unknown>;
  savedAt: string;
  synced: boolean;
}

const DB_NAME = 'faithmap_offline_v1';
const STORE_NAME = 'report_drafts';
const LS_PREFIX = 'faithmap_offline_draft:';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Drafts are kept per person, so a shared phone never offers one leader's notes to another. */
export function buildDraftKey(periodId: string, groupId: string, userId?: string): string {
  return userId ? `${userId}:${periodId}:${groupId}` : `${periodId}:${groupId}`;
}

/** Resolves true only when at least one copy was really written. */
export async function saveOfflineDraft(record: OfflineDraftRecord): Promise<boolean> {
  let stored = false;
  try {
    // Synchronous, so it still happens when called while the page is closing.
    localStorage.setItem(`${LS_PREFIX}${record.key}`, JSON.stringify(record));
    stored = true;
  } catch {
    // storage full or unavailable
  }
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    stored = true;
  } catch {
    // IndexedDB unavailable in SSR or restricted mode; localStorage backup remains
  }
  return stored;
}

/**
 * Drafts on the device hold prayer requests and care notes (DEC-06).
 * One reporting week plus a day: an older backup is never offered again.
 */
export const OFFLINE_DRAFT_MAX_AGE_MS = 8 * 24 * 60 * 60 * 1000;

function isStale(record: OfflineDraftRecord, now = Date.now()): boolean {
  const saved = Date.parse(record.savedAt);
  return !Number.isFinite(saved) || now - saved > OFFLINE_DRAFT_MAX_AGE_MS;
}

/** Both copies are read; the newer one wins, because either write can fail on its own. */
async function readKey(key: string): Promise<OfflineDraftRecord | null> {
  const copies: OfflineDraftRecord[] = [];
  try {
    const db = await openOfflineDb();
    const row = await new Promise<OfflineDraftRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as OfflineDraftRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (row) copies.push(row);
  } catch {
    // fallback to localStorage
  }
  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${key}`);
    if (raw) copies.push(JSON.parse(raw) as OfflineDraftRecord);
  } catch {
    // unreadable copy
  }
  copies.sort((a, b) => (Date.parse(b.savedAt) || 0) - (Date.parse(a.savedAt) || 0));
  return copies[0] ?? null;
}

async function removeKey(key: string): Promise<void> {
  try {
    localStorage.removeItem(`${LS_PREFIX}${key}`);
  } catch {
    // ignore
  }
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

/** The person's own draft first, then one written before drafts were kept per person. */
export async function loadOfflineDraft(
  periodId: string,
  groupId: string,
  userId?: string
): Promise<OfflineDraftRecord | null> {
  const keys = userId ? [buildDraftKey(periodId, groupId, userId), buildDraftKey(periodId, groupId)] : [buildDraftKey(periodId, groupId)];
  for (const key of keys) {
    const found = await readKey(key);
    if (!found) continue;
    if (!isStale(found)) return found;
    await removeKey(key);
  }
  return null;
}

let epoch = 0;

/** Advances when every draft is wiped, so a write queued before logout can be dropped. */
export function draftEpoch(): number {
  return epoch;
}

/**
 * Removes every draft backup from this device. Call on logout, so the next person
 * on a shared phone cannot read prayer requests or care notes (DEC-06). Never throws.
 */
export async function clearAllOfflineDrafts(): Promise<void> {
  epoch += 1;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
  } catch {
    // storage unavailable
  }
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable
  }
}

export async function clearOfflineDraft(periodId: string, groupId: string, userId?: string): Promise<void> {
  await removeKey(buildDraftKey(periodId, groupId));
  if (userId) await removeKey(buildDraftKey(periodId, groupId, userId));
}
