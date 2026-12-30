// Brief mode-change-notice (ADR 187): a Program mode change or the A / B switch that makes the week show the other program says so with Undo
// when the week holds ticks or moves of the program left; ticks and moves stay stored under that program's card ids, nothing is rewritten.
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

let useAppStore: any, BUILTIN: any, DEFAULT_CFG: any, normSupplements: any;
const st = () => useAppStore.getState();
const blank = (mode: number) => ({
  cfg: { ...structuredClone(DEFAULT_CFG), mode, m2Even: 'B' }, logs: {}, week: { prog: null, done: {}, skipped: {}, moved: {}, ph: {}, warm: {} }, weekHist: {},
  body: [], library: [], experiments: [], stretches: [], stretchExps: [], supp: normSupplements(null), grocery: { stores: [], items: [] }, groceryMonths: {}, programs: { A: BUILTIN.A, B: BUILTIN.B }, modal: null,
  importDraft: null, importBusy: false, importError: '', importCount: 0, saveFlag: '', uncheckNote: null, moveNote: null, skipNote: null, removed: null,
});

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0)); // December: even, so mode 2 with m2Even B shows program B
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  ({ DEFAULT_CFG } = await import('../lib/logic.js'));
  ({ normSupplements } = await import('../lib/water.js'));
  await st().init();
});
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => { clearStorage(); useAppStore.setState(blank(2)); });

const bSlot = () => st().activeSlots().find((s: any) => !s.off)!;
const tickAndMove = () => { const s = bSlot(); st().checkCard(s.id, true); const day = s.day === 7 ? 6 : s.day + 1; st().moveSlot(s.id, day); return { id: s.id, day }; };
const stored = () => structuredClone({ done: st().week.done, skipped: st().week.skipped, moved: st().week.moved, ph: st().week.ph });
const shown = (id: string) => st().slotById(id);

describe('setMode', () => {
  it('hides the ticks and moves made on program B, says so with Undo, and Undo brings them back', () => {
    expect(st().activeProgKey()).toBe('B');
    const { id } = tickAndMove();
    expect(Object.keys(st().week.done).some(k => k.startsWith(id))).toBe(true); expect(st().week.moved[id]).toBeTruthy();
    const kept = stored();
    st().setMode(1);
    expect(st().activeProgKey()).toBe('A'); expect(shown(id)).toBeUndefined();
    expect(stored()).toEqual(kept); // still in the week document, just not owned by a shown card
    const n = st().removed;
    expect(n.scope).toBe('board:' + st().weekKey()); expect(n.verb).toBe('Program mode changed.');
    expect(n.text).toBe('This week now shows Program A; ticks and moves made on Program B are hidden');
    st().undoRemoved();
    expect(st().cfg.mode).toBe(2); expect(st().activeProgKey()).toBe('B'); expect(shown(id)).toBeTruthy(); expect(stored()).toEqual(kept);
  });
  it('gives no notice when the week holds nothing for the program left, or the shown program stays', () => {
    st().setMode(1); expect(st().removed).toBeNull();
    useAppStore.setState(blank(2)); tickAndMove();
    st().mutateCfg((c: any) => { c.m3Start = 7; c.m3First = 'B'; }); // mode 3 shows B in December too
    st().setMode(3); expect(st().activeProgKey()).toBe('B'); expect(st().removed).toBeNull();
  });
  it('Undo does nothing when the mode was changed again since', () => {
    tickAndMove(); st().setMode(1); const n = st().removed; expect(n).toBeTruthy();
    st().setMode(3);
    expect(n.restore()).toBe(false);
    expect(st().cfg.mode).toBe(3);
  });
  it('Undo does nothing once another week is shown', async () => {
    tickAndMove(); st().setMode(1); const n = st().removed;
    useAppStore.setState({ weekStart: new Date(2026, 11, 14) });
    expect(n.restore()).toBe(false); expect(st().cfg.mode).toBe(1);
  });
  it('writes nothing to the logs', () => {
    tickAndMove(); const logs = structuredClone(st().logs); st().setMode(1); st().undoRemoved();
    expect(st().logs).toEqual(logs);
  });
});

describe('setWeekProg (the A / B switch)', () => {
  it('gives the same notice and Undo', () => {
    const { id } = tickAndMove(); const kept = stored();
    st().setWeekProg('A');
    expect(st().activeProgKey()).toBe('A'); expect(shown(id)).toBeUndefined(); expect(stored()).toEqual(kept);
    expect(st().removed.verb).toBe('Program changed for this week.');
    st().undoRemoved();
    expect(st().activeProgKey()).toBe('B'); expect(shown(id)).toBeTruthy(); expect(stored()).toEqual(kept); expect(st().removed).toBeNull();
  });
  it('no notice when nothing is held for the program left', () => { st().setWeekProg('A'); expect(st().removed).toBeNull(); });
});

describe('Undo of the A / B switch', () => {
  it('puts back the week\'s own pick and its record of what it ran', () => {
    tickAndMove(); const ran = structuredClone(st().week.ran);
    st().setWeekProg('A'); expect(st().week.ran?.prog).not.toBe('B');
    st().undoRemoved();
    expect(st().week.prog).toBe(null); expect(st().week.ran).toEqual(ran);
  });
});
