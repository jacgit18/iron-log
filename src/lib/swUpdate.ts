// Gets the newest app version running for the Terms screen's "out of date" case. The service worker is in "prompt" mode (ADR 018): a new version
// installs and then WAITS for a SKIP_WAITING message, so `update()` plus `reload()` alone shows the same old cached app again, the old bundle
// posts the old Terms version again, and the screen loops. This looks for the new version, waits for it to install, tells it to take over, waits
// for it to control the page, and only then lets the caller reload. Pure over the pieces it is given, so a node test can drive it.
export interface WorkerLike { state: string; postMessage(m: unknown): void; addEventListener(t: 'statechange', fn: () => void): void; removeEventListener(t: 'statechange', fn: () => void): void }
export interface RegistrationLike { update(): Promise<unknown>; waiting: WorkerLike | null; installing: WorkerLike | null }
export interface SwUpdateDeps {
  registration: RegistrationLike | undefined;
  /** Resolves on the next change of the controlling worker (navigator.serviceWorker 'controllerchange'). */
  nextControllerChange: () => Promise<void>;
  /** Last resort when no newer worker exists: drop the worker and its caches so the next load comes from the network. */
  wipe: () => Promise<void>;
  timeoutMs?: number;
}

const wait = (ms: number) => new Promise<'timeout'>(r => setTimeout(() => r('timeout'), ms));

async function installed(w: WorkerLike, ms: number): Promise<void> {
  if (w.state === 'installed' || w.state === 'activated') return;
  await Promise.race([
    new Promise<void>(res => {
      const on = () => { if (w.state !== 'installing') { w.removeEventListener('statechange', on); res(); } };
      w.addEventListener('statechange', on);
    }),
    wait(ms),
  ]);
}

/** Resolves when the page can be reloaded onto the newest version. Never rejects. */
export async function prepareFreshReload(d: SwUpdateDeps): Promise<'activated' | 'wiped' | 'none'> {
  const ms = d.timeoutMs ?? 8000;
  const reg = d.registration;
  if (!reg) return 'none';
  try {
    // Wipe only on a clear answer: the check finished, nothing is installing and nothing waits. A timeout, a slow install or a failed install
    // proves nothing about the worker, so the offline copy is left alone and the caller just reloads.
    const checked = await Promise.race([reg.update().then(() => 'done' as const), wait(ms)]);
    const installing = reg.installing;
    if (installing) await installed(installing, ms);
    const w = reg.waiting;
    if (w) {
      const took = d.nextControllerChange();
      w.postMessage({ type: 'SKIP_WAITING' });
      await Promise.race([took, wait(ms)]);
      return 'activated';
    }
    if (checked !== 'done' || reg.installing || installing) return 'none'; // an install that was under way and did not reach waiting (slow, or failed and gone redundant) says nothing about the working copy
    // Nothing newer to install: the worker is current yet the page is old (an http-cached shell). Start clean from the network.
    await d.wipe();
    return 'wiped';
  } catch {
    return 'none';
  }
}

/** Whether the Terms screen may fetch the new version and reload by itself: not twice within a minute, and never while a timer runs or a refused write is held only in memory. */
export function mayAutoReload(i: { lastMs: number; nowMs: number; timing: boolean; unsavedCount: number }): boolean {
  return i.nowMs - i.lastMs > 60_000 && !i.timing && i.unsavedCount === 0;
}

/** Browser wiring: the real registration, controllerchange and a wipe of workers and caches. */
export function browserSwUpdateDeps(): Promise<SwUpdateDeps> {
  const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
  return (async () => ({
    registration: (await sw?.getRegistration()) as unknown as RegistrationLike | undefined,
    nextControllerChange: () => new Promise<void>(res => sw?.addEventListener('controllerchange', () => res(), { once: true })),
    wipe: async () => {
      const regs = (await sw?.getRegistrations?.()) ?? [];
      await Promise.all(regs.map(r => r.unregister()));
      if (typeof caches !== 'undefined') await Promise.all((await caches.keys()).map(k => caches.delete(k)));
    },
  }))();
}
