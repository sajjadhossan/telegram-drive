import { describe, expect, it, vi } from 'vitest';
import {
  computeBackoffMs,
  isTransientNetworkError,
  parseFloodWaitSeconds,
  withFloodWaitRetry,
} from '../src/core/floodWait';
import { TgDriveError } from '../src/core/types';

describe('FloodWait parser and retry engine', () => {
  it('parses seconds field from GramJS RPCError object', () => {
    expect(parseFloodWaitSeconds({ seconds: 42, errorMessage: 'FLOOD' })).toBe(42);
    expect(parseFloodWaitSeconds({ seconds: 7.2 })).toBe(8);
  });

  it('parses FLOOD_WAIT_XX and FLOOD_PREMIUM_WAIT_XX strings', () => {
    expect(parseFloodWaitSeconds({ errorMessage: 'FLOOD_WAIT_15' })).toBe(15);
    expect(parseFloodWaitSeconds(new Error('420 FLOOD_PREMIUM_WAIT_99'))).toBe(99);
    expect(parseFloodWaitSeconds('A wait of 12 seconds is required')).toBe(12);
    expect(parseFloodWaitSeconds(new Error('OTHER_ERROR'))).toBeNull();
  });

  it('detects transient network errors', () => {
    expect(isTransientNetworkError({ errorMessage: 'RPC_CALL_FAIL' })).toBe(true);
    expect(isTransientNetworkError(new Error('ETIMEDOUT'))).toBe(true);
    expect(isTransientNetworkError(new Error('PHONE_CODE_INVALID'))).toBe(false);
  });

  it('computes bounded exponential backoff', () => {
    const d1 = computeBackoffMs(1, 500, 10_000);
    const d5 = computeBackoffMs(5, 500, 10_000);
    expect(d1).toBeGreaterThanOrEqual(500);
    expect(d5).toBeLessThanOrEqual(10_000);
  });

  it('retries automatically after FloodWait and resolves', async () => {
    let calls = 0;
    const onFloodWait = vi.fn();
    const sleeps: number[] = [];

    const result = await withFloodWaitRetry(
      async () => {
        calls += 1;
        if (calls === 1) throw { errorMessage: 'FLOOD_WAIT_5', seconds: 5 };
        return 'ok';
      },
      {
        maxRetries: 3,
        onFloodWait,
        sleepFn: async (ms) => {
          sleeps.push(ms);
        },
      }
    );

    expect(result).toBe('ok');
    expect(calls).toBe(2);
    expect(onFloodWait).toHaveBeenCalledWith(6, 1); // 5s + 1s safety buffer
    expect(sleeps).toEqual([6000]);
  });

  it('throws typed flood_wait error when retries are exhausted', async () => {
    await expect(
      withFloodWaitRetry(
        async () => {
          throw { errorMessage: 'FLOOD_WAIT_10', seconds: 10 };
        },
        {
          maxRetries: 2,
          sleepFn: async () => {},
        }
      )
    ).rejects.toMatchObject({
      name: 'TgDriveError',
      code: 'flood_wait',
      retryAfterSeconds: 10,
    });
  });

  it('aborts immediately when signal is aborted', async () => {
    const ac = new AbortController();
    ac.abort();
    await expect(
      withFloodWaitRetry(async () => 'never', { signal: ac.signal })
    ).rejects.toBeInstanceOf(TgDriveError);
  });
});
