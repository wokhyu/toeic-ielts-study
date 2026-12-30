export type SaveState = 'saved' | 'saving' | 'failed';

/** Thrown by `send` when the server will never take the value, so trying again is pointless. */
export class Rejected extends Error {}

export interface Autosave<K, V> {
  /** Keeps the newest value for a key and sends it after `delayMs` without another change. */
  set(key: K, value: V, delayMs?: number): void;
  /** Sends what is waiting now. Resolves to false when something is still waiting to be saved. */
  flush(): Promise<boolean>;
}

const RETRY_MS = 5000;

/**
 * Saves changes in the background, one request at a time, so an older answer can
 * never land after a newer one. A failed value stays waiting and is tried again,
 * unless the server rejected it.
 */
export function createAutosave<K, V>(
  send: (key: K, value: V) => Promise<void>,
  onState: (state: SaveState, error?: unknown) => void,
): Autosave<K, V> {
  const waiting = new Map<K, V>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<boolean> | null = null;

  const schedule = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), ms);
  };

  const drain = async () => {
    let rejected: Rejected | null = null;
    for (let next = waiting.entries().next(); !next.done; next = waiting.entries().next()) {
      const [key, value] = next.value;
      try {
        await send(key, value);
      } catch (e) {
        if (!(e instanceof Rejected)) {
          onState('failed', e);
          schedule(RETRY_MS);
          return false;
        }
        rejected = e;
      }
      // Changed again while it was on its way: the newer value goes in the next round.
      if (Object.is(waiting.get(key), value)) waiting.delete(key);
    }
    if (rejected) onState('failed', rejected);
    else onState('saved');
    return true;
  };

  const flush = () => {
    clearTimeout(timer);
    if (waiting.size === 0 && !running) return Promise.resolve(true);
    running ??= drain().finally(() => {
      running = null;
    });
    return running;
  };

  return {
    set(key, value, delayMs = 0) {
      waiting.set(key, value);
      onState('saving');
      schedule(delayMs);
    },
    flush,
  };
}
