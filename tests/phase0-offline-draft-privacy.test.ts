import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAllOfflineDrafts,
  loadOfflineDraft,
  OFFLINE_DRAFT_MAX_AGE_MS,
  saveOfflineDraft,
} from '@/lib/offline-drafts';

/**
 * Phase 0 (DEC-06): drafts backed up on the device hold prayer requests and care notes.
 * They must not outlive the session, and stale ones must not come back.
 * IndexedDB is absent here, so these tests cover the localStorage copy.
 */
class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return Array.from(this.map.keys())[i] ?? null;
  }
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}

const record = (key: string, savedAt: string) => ({
  key,
  periodId: key.split(':')[0]!,
  groupId: key.split(':')[1]!,
  payload: { prayerRequests: 'คำอธิษฐานส่วนตัว', careNeedsNotes: 'บันทึกการดูแล' },
  savedAt,
  synced: false,
});

describe('Phase 0: offline draft privacy', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('clearAllOfflineDrafts removes every FaithMap draft and leaves other keys alone', async () => {
    const now = new Date().toISOString();
    await saveOfflineDraft(record('p1:g1', now));
    await saveOfflineDraft(record('p2:g2', now));
    storage.setItem('unrelated_key', 'keep me');

    await clearAllOfflineDrafts();

    expect(await loadOfflineDraft('p1', 'g1')).toBeNull();
    expect(await loadOfflineDraft('p2', 'g2')).toBeNull();
    expect(storage.getItem('unrelated_key')).toBe('keep me');
    expect(storage.length).toBe(1);
  });

  it('does not return a draft older than the maximum age, and removes it', async () => {
    const old = new Date(Date.now() - OFFLINE_DRAFT_MAX_AGE_MS - 60_000).toISOString();
    await saveOfflineDraft(record('p3:g3', old));

    expect(await loadOfflineDraft('p3', 'g3')).toBeNull();
    expect(storage.length).toBe(0);
  });

  it('still returns a fresh draft', async () => {
    await saveOfflineDraft(record('p4:g4', new Date().toISOString()));
    const loaded = await loadOfflineDraft('p4', 'g4');
    expect(loaded?.payload).toMatchObject({ prayerRequests: 'คำอธิษฐานส่วนตัว' });
  });

  it('never throws when storage is unavailable', async () => {
    vi.stubGlobal('localStorage', undefined);
    await expect(clearAllOfflineDrafts()).resolves.toBeUndefined();
  });
});
