import { describe, it, expect, vi } from 'vitest';
import { prepareFreshReload, type RegistrationLike, type WorkerLike } from './swUpdate.js';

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
