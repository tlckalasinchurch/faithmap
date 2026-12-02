/**
 * Keeps one Idempotency-Key per request body until that request succeeds.
 *
 * A retry of the same body reuses the key, so when a response was lost on a weak
 * connection the server replays the first result instead of acting twice.
 * A changed body gets a new key: the server refuses a key reused with a different body.
 */
export interface RetryKeyKeeper {
  keyFor(body: unknown): string;
  succeeded(): void;
}

function randomKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function createRetryKeyKeeper(newKey: () => string = randomKey): RetryKeyKeeper {
  let last: { fingerprint: string; key: string } | null = null;
  return {
    keyFor(body: unknown): string {
      const fingerprint = JSON.stringify(body);
      if (last && last.fingerprint === fingerprint) return last.key;
      last = { fingerprint, key: newKey() };
      return last.key;
    },
    succeeded(): void {
      last = null;
    },
  };
}
