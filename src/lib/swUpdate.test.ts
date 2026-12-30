import { describe, it, expect, vi } from 'vitest';
import { mayAutoReload, prepareFreshReload, type RegistrationLike, type WorkerLike } from './swUpdate.js';

function worker(state: string): WorkerLike & { fire(next: string): void; posted: unknown[] } {
  const fns = new Set<() => void>();
  const w = {
    state, posted: [] as unknown[],
    postMessage(m: unknown) { w.posted.push(m); },
    addEventListener(_t: 'statechange', fn: () => void) { fns.add(fn); },
    removeEventListener(_t: 'statechange', fn: () => void) { fns.delete(fn); },
    fire(next: string) { w.state = next; [...fns].forEach(f => f()); },
  };
  return w;
}

describe('prepareFreshReload', () => {
  it('does nothing without a registration', async () => {
    expect(await prepareFreshReload({ registration: undefined, nextControllerChange: async () => {}, wipe: async () => {} })).toBe('none');
  });

  it('tells a waiting worker to take over and waits for the page to change hands', async () => {
    const waiting = worker('installed');
    const reg: RegistrationLike = { update: async () => {}, waiting, installing: null };
    const changed = vi.fn(async () => {});
    expect(await prepareFreshReload({ registration: reg, nextControllerChange: changed, wipe: async () => {} })).toBe('activated');
    expect(waiting.posted).toEqual([{ type: 'SKIP_WAITING' }]);
    expect(changed).toHaveBeenCalled();
  });

  it('waits for an installing worker to finish before asking it to take over', async () => {
    const w = worker('installing');
    const reg: RegistrationLike = { update: async () => {}, waiting: null, installing: w };
    const p = prepareFreshReload({ registration: reg, nextControllerChange: async () => {}, wipe: async () => {} });
    await Promise.resolve(); await Promise.resolve();
    reg.waiting = w; reg.installing = null; w.fire('installed');
    expect(await p).toBe('activated');
    expect(w.posted).toEqual([{ type: 'SKIP_WAITING' }]);
  });

  it('wipes the worker and caches when nothing newer exists, so the reload comes from the network', async () => {
    const wipe = vi.fn(async () => {});
    const reg: RegistrationLike = { update: async () => {}, waiting: null, installing: null };
    expect(await prepareFreshReload({ registration: reg, nextControllerChange: async () => {}, wipe })).toBe('wiped');
    expect(wipe).toHaveBeenCalled();
  });

  it('gives up without throwing when the update check fails', async () => {
    const reg: RegistrationLike = { update: async () => { throw new Error('offline'); }, waiting: null, installing: null };
    expect(await prepareFreshReload({ registration: reg, nextControllerChange: async () => {}, wipe: async () => {} })).toBe('none');
  });

  it('does not hang when the new worker never takes control', async () => {
    const reg: RegistrationLike = { update: async () => {}, waiting: worker('installed'), installing: null };
    expect(await prepareFreshReload({ registration: reg, nextControllerChange: () => new Promise(() => {}), wipe: async () => {}, timeoutMs: 20 })).toBe('activated');
  });
});

describe('prepareFreshReload keeps the offline copy unless the answer is clear', () => {
  it('does not wipe when the update check times out', async () => {
    const wipe = vi.fn(async () => {});
    const reg: RegistrationLike = { update: () => new Promise(() => {}), waiting: null, installing: null };
    expect(await prepareFreshReload({ registration: reg, nextControllerChange: async () => {}, wipe, timeoutMs: 20 })).toBe('none');
    expect(wipe).not.toHaveBeenCalled();
  });
  it('does not wipe when the new worker is still installing after the wait', async () => {
    const wipe = vi.fn(async () => {});
    const reg: RegistrationLike = { update: async () => {}, waiting: null, installing: worker('installing') };
    expect(await prepareFreshReload({ registration: reg, nextControllerChange: async () => {}, wipe, timeoutMs: 20 })).toBe('none');
    expect(wipe).not.toHaveBeenCalled();
  });
});

describe('a failed install', () => {
  it('does not wipe: the worker goes redundant and leaves installing, yet the offline copy stays', async () => {
    const wipe = vi.fn(async () => {});
    const w = worker('installing');
    const reg: RegistrationLike = { update: async () => {}, waiting: null, installing: w };
    const p = prepareFreshReload({ registration: reg, nextControllerChange: async () => {}, wipe });
    await new Promise(r => setTimeout(r, 0));
    reg.installing = null; w.fire('redundant');
    expect(await p).toBe('none');
    expect(wipe).not.toHaveBeenCalled();
  });
});

describe('mayAutoReload', () => {
  const ok = { lastMs: 0, nowMs: 120_000, timing: false, unsavedCount: 0 };
  it('is true when idle and the last try was over a minute ago', () => expect(mayAutoReload(ok)).toBe(true));
  it.each([
    ['tried under a minute ago', { lastMs: 90_000 }],
    ['a timer is running', { timing: true }],
    ['a refused write is held in memory', { unsavedCount: 1 }],
  ] as [string, Partial<typeof ok>][])('is false when %s', (_, o) => expect(mayAutoReload({ ...ok, ...o })).toBe(false));
});
