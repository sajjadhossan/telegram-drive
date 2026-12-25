import { TgDriveError } from './types';

export interface FloodWaitRetryOptions {
  maxRetries?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  signal?: AbortSignal;
  onFloodWait?: (seconds: number, attempt: number) => void;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  /** Injectable sleep for deterministic unit testing. */
  sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

/**
 * Extracts FloodWait duration in seconds from any GramJS / Telegram RPC error.
 * Handles `error.seconds`, `FLOOD_WAIT_42`, `FLOOD_PREMIUM_WAIT_15`, and `SLOWMODE_WAIT_30`.
 */
export function parseFloodWaitSeconds(error: unknown): number | null {
  if (!error) return null;

  if (typeof error === 'object') {
    const record = error as Record<string, unknown>;
    if (typeof record.seconds === 'number' && Number.isFinite(record.seconds) && record.seconds > 0) {
      return Math.ceil(record.seconds);
    }
    const msg = String(record.errorMessage ?? record.message ?? '');
    const match = msg.match(/(?:FLOOD_WAIT_|FLOOD_PREMIUM_WAIT_|SLOWMODE_WAIT_|wait of\s+)(\d+)/i);
    if (match?.[1]) {
      const secs = Number(match[1]);
      if (Number.isFinite(secs) && secs > 0) return Math.ceil(secs);
    }
  } else if (typeof error === 'string') {
    const match = error.match(/(?:FLOOD_WAIT_|FLOOD_PREMIUM_WAIT_|SLOWMODE_WAIT_|wait of\s+)(\d+)/i);
    if (match?.[1]) {
      const secs = Number(match[1]);
      if (Number.isFinite(secs) && secs > 0) return Math.ceil(secs);
    }
  }

  return null;
}

/** Detects transient Telegram network/timeout errors eligible for exponential backoff retry. */
export function isTransientNetworkError(error: unknown): boolean {
  if (!error) return false;
  const text =
    typeof error === 'object'
      ? `${String((error as Record<string, unknown>).errorMessage ?? '')} ${String((error as Record<string, unknown>).message ?? '')}`
      : String(error);

  return /TIMEOUT|RPC_CALL_FAIL|INTERNAL|NETWORK|ECONNRESET|ETIMEDOUT|DISCONNECTED|MSG_WAIT_FAILED|500|502|503/i.test(
    text
  );
}

/** Exponential backoff with bounded jitter to avoid thundering herds. */
export function computeBackoffMs(
  attempt: number,
  baseBackoffMs = 1000,
  maxBackoffMs = 30_000
): number {
  const exp = Math.min(maxBackoffMs, baseBackoffMs * 2 ** Math.max(0, attempt - 1));
  const jitter = Math.floor(Math.random() * Math.min(500, exp * 0.2));
  return Math.min(maxBackoffMs, exp + jitter);
}

/** Abort-aware sleep helper. */
export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new TgDriveError('cancelled', 'Operation cancelled by user.'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new TgDriveError('cancelled', 'Operation cancelled by user.'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Executes an MTProto operation with automatic FloodWait countdown handling
 * and exponential backoff on transient network errors.
 */
export async function withFloodWaitRetry<T>(
  operation: () => Promise<T>,
  options: FloodWaitRetryOptions = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 6;
  const baseBackoffMs = options.baseBackoffMs ?? 1000;
  const maxBackoffMs = options.maxBackoffMs ?? 30_000;
  const sleep = options.sleepFn ?? abortableSleep;

  let attempt = 0;
  while (true) {
    if (options.signal?.aborted) {
      throw new TgDriveError('cancelled', 'Operation cancelled by user.');
    }

    try {
      return await operation();
    } catch (err) {
      if (err instanceof TgDriveError && err.code === 'cancelled') {
        throw err;
      }

      const floodSeconds = parseFloodWaitSeconds(err);
      attempt += 1;

      if (floodSeconds !== null) {
        if (attempt > maxRetries) {
          throw new TgDriveError(
            'flood_wait',
            `Telegram rate limit (FloodWait ${floodSeconds}s) exceeded max retries (${maxRetries}).`,
            { retryAfterSeconds: floodSeconds, details: err }
          );
        }
        // Wait exact FloodWait seconds + 1s safety buffer
        const waitSecs = floodSeconds + 1;
        options.onFloodWait?.(waitSecs, attempt);
        await sleep(waitSecs * 1000, options.signal);
        continue;
      }

      if (isTransientNetworkError(err) && attempt <= maxRetries) {
        const delayMs = computeBackoffMs(attempt, baseBackoffMs, maxBackoffMs);
        options.onRetry?.(attempt, delayMs, err);
        await sleep(delayMs, options.signal);
        continue;
      }

      throw err;
    }
  }
}
