import { describe, expect, it } from 'vitest';
import { createRetryKeyKeeper } from '@/lib/idempotency';

/**
 * Phase 0: a retry of the SAME request must reuse its Idempotency-Key, so a submit whose
 * response was lost on a weak connection is replayed by the server, not run twice.
 */
describe('Phase 0: idempotency key reuse on retry', () => {
  const counter = () => {
    let n = 0;
    return () => `key-${++n}`;
  };

  it('reuses the key when the same body is sent again after a failure', () => {
    const keeper = createRetryKeyKeeper(counter());
    const body = { action: 'submit', periodId: 'p', groupId: 'g', payload: { totalAttendees: 9 } };
    expect(keeper.keyFor(body)).toBe('key-1');
    expect(keeper.keyFor({ ...body, payload: { totalAttendees: 9 } })).toBe('key-1');
  });

  it('issues a new key when the body changed (the server would refuse a reused key)', () => {
    const keeper = createRetryKeyKeeper(counter());
    expect(keeper.keyFor({ a: 1 })).toBe('key-1');
    expect(keeper.keyFor({ a: 2 })).toBe('key-2');
  });

  it('issues a new key after a success, so the next real action is not replayed', () => {
    const keeper = createRetryKeyKeeper(counter());
    const body = { action: 'save_draft' };
    expect(keeper.keyFor(body)).toBe('key-1');
    keeper.succeeded();
    expect(keeper.keyFor(body)).toBe('key-2');
  });

  it('falls back to a random key generator by default', () => {
    const keeper = createRetryKeyKeeper();
    const k = keeper.keyFor({ x: 1 });
    expect(typeof k).toBe('string');
    expect(k.length).toBeGreaterThanOrEqual(16);
  });
});
