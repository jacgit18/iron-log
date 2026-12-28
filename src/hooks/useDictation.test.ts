import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DICTATION_MESSAGES, START_GUARD_MS } from '../lib/dictation.js';

// useDictation is effects and refs, which need a browser to run for real. There is no component-test layer here (no jsdom, no Testing Library), so React's hooks are replaced by a few lines of
// hand-made state (one slot per call, effects run after every render), a fake recogniser stands in for the browser's, and `render()` reads what the hook would hand a component. This proves the
// hook's own logic: start and stop, words appended to the box, the permission-state branch of the start guard, the first service-not-allowed. It does not prove a real browser's recogniser.
const rt = vi.hoisted(() => ({ slots: [] as unknown[], idx: 0, effects: [] as Array<() => unknown> }));
vi.mock('react', () => ({
  useState: (init: unknown) => { const i = rt.idx++; if (!(i in rt.slots)) rt.slots[i] = typeof init === 'function' ? (init as () => unknown)() : init; return [rt.slots[i], (v: unknown) => { rt.slots[i] = typeof v === 'function' ? (v as (p: unknown) => unknown)(rt.slots[i]) : v; }]; },
  useRef: (init: unknown) => { const i = rt.idx++; if (!(i in rt.slots)) rt.slots[i] = { current: init }; return rt.slots[i]; },
  useCallback: (fn: unknown) => fn,
  useEffect: (fn: () => unknown) => { rt.effects.push(fn); },
}));

class Fake {
  static all: Fake[] = [];
  lang = ''; continuous = false; interimResults = false; maxAlternatives = 1;
  onstart: (() => void) | null = null; onaudiostart: (() => void) | null = null; onend: (() => void) | null = null; onspeechstart: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null; onresult: ((e: SpeechRecognitionResultEventLike) => void) | null = null;
  calls: string[] = [];
  constructor() { Fake.all.push(this); }
  start() { this.calls.push('start'); }
  stop() { this.calls.push('stop'); }
  abort() { this.calls.push('abort'); }
  say(parts: Array<[string, boolean]>) { this.onresult?.({ resultIndex: 0, results: Object.assign(parts.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f })), { length: parts.length }) as unknown as SpeechRecognitionResultsLike }); }
}

async function setup(opts: { engine?: boolean; permission?: 'prompt' | 'granted' | 'throws' | 'none'; text?: string; enabled?: boolean } = {}) {
  const { engine = true, permission = 'granted', text = '', enabled = true } = opts;
  Fake.all = []; rt.slots = [];
  const box = { text, max: 1000 };
  vi.stubGlobal('window', engine ? { SpeechRecognition: Fake } : {});
  vi.stubGlobal('document', { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' });
  vi.stubGlobal('navigator', {
    language: 'en-US',
    ...(permission === 'none' ? {} : { permissions: { query: () => (permission === 'throws' ? Promise.reject(new Error('unsupported')) : Promise.resolve({ state: permission })) } }),
  });
  const { useDictation } = await import('./useDictation.js');
  const useRender = () => {
    rt.idx = 0; rt.effects = [];
    const d = useDictation({ getText: () => box.text, setText: t => { box.text = t; }, max: () => box.max, enabled: () => enabled, screen: 'board' });
    for (const e of rt.effects) e();
    return d;
  };
  return { render: useRender, box, rec: () => Fake.all[Fake.all.length - 1]! };
}

beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('useDictation', () => {
  it('starts, appends the words after what is typed, and stops', async () => {
    const h = await setup({ text: 'Hello' });
    expect(h.render().supported).toBe(true);
    h.render().start('tap');
    expect(h.render().listening).toBe(true);
    expect(h.rec().calls).toEqual(['start']);
    expect(h.rec().lang).toBe('en-US');
    h.rec().onaudiostart?.();
    h.rec().say([['how is', false]]);
    expect(h.box.text).toBe('Hello how is');
    h.rec().say([['how is my bench', true]]);
    expect(h.box.text).toBe('Hello how is my bench');
    h.render().stop('tap');
    const after = h.render();
    expect(after.listening).toBe(false);
    expect(h.rec().calls).toEqual(['start', 'stop']);
  });

  it('typing since the last write wins: the result is dropped and the session aborted', async () => {
    const h = await setup();
    h.render().start('tap'); h.rec().onaudiostart?.();
    h.rec().say([['one', false]]);
    h.box.text = 'one!'; // typed
    h.rec().say([['one two', true]]);
    expect(h.box.text).toBe('one!');
    expect(h.rec().calls).toContain('abort');
  });

  it('says dictation is off when the chat cannot take a question, and does not start', async () => {
    const h = await setup({ enabled: false });
    h.render().start('tap');
    expect(h.render().problem).toBe(DICTATION_MESSAGES.disabled);
    expect(Fake.all.length).toBe(0);
  });

  it('where there is no recogniser it is not supported', async () => {
    const h = await setup({ engine: false });
    const d = h.render();
    expect(d.supported).toBe(false);
    d.start('tap');
    expect(h.render().problem).toBe(DICTATION_MESSAGES.unsupported);
  });

  it('a permission state of prompt arms no start guard: 20 s later it is still waiting, with no message', async () => {
    const h = await setup({ permission: 'prompt' });
    h.render().start('tap');
    await vi.advanceTimersByTimeAsync(START_GUARD_MS + 5000);
    const d = h.render();
    expect(d.listening).toBe(true); expect(d.problem).toBeNull();
    h.rec().onaudiostart?.(); // the prompt was answered
    h.rec().say([['hi', true]]);
    expect(h.box.text).toBe('hi');
  });

  for (const permission of ['granted', 'throws', 'none'] as const) {
    it(`with the permission ${permission === 'none' ? 'API missing' : permission === 'throws' ? 'query failing' : 'granted'} a microphone that never opens ends after 15 s with the neutral message`, async () => {
      const h = await setup({ permission });
      h.render().start('tap');
      await vi.advanceTimersByTimeAsync(START_GUARD_MS - 1);
      expect(h.render().listening).toBe(true);
      await vi.advanceTimersByTimeAsync(2);
      const d = h.render();
      expect(d.listening).toBe(false);
      expect(d.problem).toBe(DICTATION_MESSAGES.noStart);
      expect(h.rec().calls).toContain('abort');
    });
  }

  it('the silence clock starts when the microphone opens, not when start is called', async () => {
    const h = await setup({ permission: 'prompt' });
    h.render().start('tap');
    await vi.advanceTimersByTimeAsync(12_000);
    h.rec().onaudiostart?.();
    await vi.advanceTimersByTimeAsync(7900);
    expect(h.render().problem).toBeNull();
    await vi.advanceTimersByTimeAsync(200);
    expect(h.render().problem).toBe(DICTATION_MESSAGES.nothing);
  });

  it('the first service-not-allowed hides the mic and keeps the blocked message; a later one does not hide it', async () => {
    const first = await setup();
    first.render().start('tap');
    first.rec().onerror?.({ error: 'service-not-allowed' });
    const d = first.render();
    expect(d.supported).toBe(false);
    expect(d.problem).toBe(DICTATION_MESSAGES.permission);

    vi.resetModules();
    const later = await setup();
    later.render().start('tap'); later.rec().onaudiostart?.(); later.rec().say([['hello', true]]);
    later.render().stop('tap');
    later.render().start('tap');
    later.rec().onerror?.({ error: 'service-not-allowed' });
    const d2 = later.render();
    expect(d2.supported).toBe(true);
    expect(d2.problem).toBe(DICTATION_MESSAGES.permission);
  });

  it('a start that throws hides the mic for the session', async () => {
    const h = await setup();
    const boom = Fake.prototype.start;
    Fake.prototype.start = () => { throw new Error('no'); };
    try { h.render().start('tap'); } finally { Fake.prototype.start = boom; }
    const d = h.render();
    expect(d.supported).toBe(false);
    expect(d.problem).toBe(DICTATION_MESSAGES.unsupported);
  });
});
