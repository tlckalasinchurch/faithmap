import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildDraftKey,
  clearAllOfflineDrafts,
  clearOfflineDraft,
  draftEpoch,
  loadOfflineDraft,
  saveOfflineDraft,
} from '@/lib/offline-drafts';

// IndexedDB is absent in node, so these cover the localStorage copy.
const map = new Map<string, string>();
const storage = {
  get length() { return map.size; },
  key: (i: number) => Array.from(map.keys())[i] ?? null,
  getItem: (k: string) => map.get(k) ?? null,
  setItem: (k: string, v: string) => void map.set(k, v),
  removeItem: (k: string) => void map.delete(k),
};
const record = (userId?: string, note = 'x') => ({
  key: buildDraftKey('p', 'g', userId),
  periodId: 'p',
  groupId: 'g',
  payload: { summaryNotes: note },
  savedAt: new Date().toISOString(),
  synced: false,
});

describe('offline draft storage', () => {
  beforeEach(() => { map.clear(); vi.stubGlobal('localStorage', storage); });
  afterEach(() => vi.unstubAllGlobals());

  it('reports success, and failure when nothing could be written', async () => {
    expect(await saveOfflineDraft(record('u1'))).toBe(true);
    vi.stubGlobal('localStorage', { ...storage, setItem: () => { throw new Error('full'); } });
    expect(await saveOfflineDraft(record('u1'))).toBe(false);
  });
  it('reads a legacy key written without a user', async () => {
    await saveOfflineDraft(record(undefined, 'เก่า'));
    expect((await loadOfflineDraft('p', 'g', 'u1'))?.payload.summaryNotes).toBe('เก่า');
  });
  it('does not return another user draft', async () => {
    await saveOfflineDraft(record('u1'));
    expect(await loadOfflineDraft('p', 'g', 'u2')).toBeNull();
  });
  it('clearing removes the user copy and the legacy copy', async () => {
    await saveOfflineDraft(record());
    await saveOfflineDraft(record('u1'));
    await clearOfflineDraft('p', 'g', 'u1');
    expect(map.size).toBe(0);
  });
  it('logout advances the epoch, so a pending write from before it can be dropped', async () => {
    const before = draftEpoch();
    await clearAllOfflineDrafts();
    expect(draftEpoch()).toBe(before + 1);
  });
});
