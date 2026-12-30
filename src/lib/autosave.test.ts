import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAutosave, Rejected, type SaveState } from './autosave.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** A server that answers only when told to. */
function slowServer() {
  const calls: { key: string; value: string; finish(): void; fail(): void }[] = [];
  const send = (key: string, value: string) =>
    new Promise<void>((resolve, reject) => {
      calls.push({ key, value, finish: resolve, fail: () => reject(new Error('offline')) });
    });
  return { calls, send };
}

describe('createAutosave', () => {
  it('sends one request at a time, so an older answer cannot land last', async () => {
    const { calls, send } = slowServer();
    const saver = createAutosave(send, () => {});
    saver.set('q1', 'A');
    await vi.advanceTimersByTimeAsync(0);
    saver.set('q1', 'B');
    saver.set('q2', 'C');
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.map((c) => c.value)).toEqual(['A']);

    calls[0].finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.map((c) => `${c.key}=${c.value}`)).toEqual(['q1=A', 'q1=B']);
    calls[1].finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls[2]).toMatchObject({ key: 'q2', value: 'C' });
  });

  it('waits for a pause in typing and sends only the last text', async () => {
    const sent: string[] = [];
    const saver = createAutosave(
      (_key: string, value: string) => {
        sent.push(value);
        return Promise.resolve();
      },
      () => {},
    );
    saver.set('q1', 'h', 600);
    await vi.advanceTimersByTimeAsync(300);
    saver.set('q1', 'hi', 600);
    await vi.advanceTimersByTimeAsync(599);
    expect(sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent).toEqual(['hi']);
  });

  it('keeps a value that failed, says so, and tries again', async () => {
    const { calls, send } = slowServer();
    const states: SaveState[] = [];
    const saver = createAutosave(send, (s) => states.push(s));
    saver.set('q1', 'A');
    await vi.advanceTimersByTimeAsync(0);
    calls[0].fail();
    await vi.advanceTimersByTimeAsync(0);
    expect(states).toEqual(['saving', 'failed']);

    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(2);
    calls[1].finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(states.at(-1)).toBe('saved');
  });

  it('gives up on a value the server rejects', async () => {
    let calls = 0;
    const states: SaveState[] = [];
    const saver = createAutosave(
      () => {
        calls++;
        return Promise.reject(new Rejected('the exam is over'));
      },
      (s) => states.push(s),
    );
    saver.set('q1', 'A');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toBe(1);
    expect(states).toEqual(['saving', 'failed']);
    await expect(saver.flush()).resolves.toBe(true); // nothing left that could still be saved
  });

  it('tells whether everything was saved when flushed before handing in', async () => {
    const { calls, send } = slowServer();
    const saver = createAutosave(send, () => {});
    await expect(saver.flush()).resolves.toBe(true); // nothing waiting

    saver.set('q1', 'A', 600);
    const first = saver.flush(); // does not wait for the pause
    expect(calls).toHaveLength(1);
    calls[0].fail();
    await expect(first).resolves.toBe(false);

    const second = saver.flush();
    calls[1].finish();
    await expect(second).resolves.toBe(true);
  });
});
