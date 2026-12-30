// Brief cardio-skip (ADR 186): a cardio card is skipped for this week through the cards' own skipCard, with the usual Undo notice and the Skipped mark; Undo puts back its tick and logged minutes; the next week is untouched.
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

let useAppStore: any, BUILTIN: any, DEFAULT_CFG: any, normSupplements: any, cardioRowsOf: any;
const st = () => useAppStore.getState();
const blank = () => ({
  cfg: { ...structuredClone(DEFAULT_CFG), rxOverride: { cardio: '30 min, effort 6' } }, logs: {}, week: { prog: null, done: {}, skipped: {}, moved: {}, ph: {}, warm: {} }, weekHist: {},
  body: [], library: [], experiments: [], stretches: [], stretchExps: [], supp: normSupplements(null), grocery: { stores: [], items: [] }, groceryMonths: {}, programs: { A: BUILTIN.A, B: BUILTIN.B }, modal: null,
  importDraft: null, importBusy: false, importError: '', importCount: 0, saveFlag: '', uncheckNote: null, moveNote: null, skipNote: null,
});

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0));
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  ({ DEFAULT_CFG } = await import('../lib/logic.js'));
  ({ normSupplements } = await import('../lib/water.js'));
  ({ cardioRowsOf } = await import('../lib/cardioBoard.js'));
  await st().init();
});
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => { clearStorage(); useAppStore.setState(blank()); st().setPhase('A-d3s1', 0, 'cardio'); });

const SLOT = 'A-d3s1';
const exOf = () => st().slotById(SLOT).items[0].ex as string;
const marks = () => (st().logs[exOf()] || []).filter((e: any) => e.auto && e.n === 'Skipped');
const rows = () => { const s = st().activeSlots(); const w = st().week; const wk = st().weekKey(); return ['pre', 'post'].flatMap(part => cardioRowsOf(st().cfg, w, st().logs, wk, s, 3, part)); };

describe('skipping a cardio card', () => {
  it('flags the row skipped (it stays), writes one Skipped mark and shows the Undo notice', () => {
    expect(rows().map((r: any) => r.skipped)).toEqual([false]);
    st().skipCard(SLOT);
    expect(rows().map((r: any) => [r.skipped, r.done])).toEqual([[true, false]]);
    expect(marks()).toHaveLength(1);
    expect(st().skipNote.text).toMatch(/^Skipped .* for this week\.$/);
  });
  it('Undo (the notice) brings the row back with its tick and logged minutes, and removes the mark', () => {
    st().checkItem(SLOT, 0, true);
    const before = structuredClone(st().logs[exOf()]);
    expect(before).toHaveLength(1);
    st().skipCard(SLOT);
    expect(st().week.done[SLOT]).toBeFalsy(); expect(marks()).toHaveLength(1);
    st().undoSkip();
    expect(rows().map((r: any) => [r.skipped, r.done])).toEqual([[false, true]]);
    expect(marks()).toHaveLength(0);
    expect(st().logs[exOf()].map((e: any) => ({ ph: e.ph, sec: e.sec, auto: e.auto }))).toEqual(before.map((e: any) => ({ ph: e.ph, sec: e.sec, auto: e.auto })));
  });
  it('Undo from the row while the notice is still up restores the tick and its entry (the row calls undoSkip)', () => {
    st().checkItem(SLOT, 0, true);
    const before = st().logs[exOf()].map((e: any) => ({ ph: e.ph, sec: e.sec, auto: e.auto }));
    st().skipCard(SLOT); expect(marks()).toHaveLength(1);
    st().undoSkip();
    expect(rows().map((r: any) => [r.skipped, r.done])).toEqual([[false, true]]);
    expect(st().logs[exOf()].map((e: any) => ({ ph: e.ph, sec: e.sec, auto: e.auto }))).toEqual(before);
  });
  it('Undo from the row (skipCard again) takes the skip back after the notice is gone, the row but not the tick', () => {
    st().checkItem(SLOT, 0, true);
    st().skipCard(SLOT); st().dismissSkip();
    st().skipCard(SLOT);
    expect(rows().map((r: any) => [r.skipped, r.done])).toEqual([[false, false]]); expect(marks()).toHaveLength(0); // the tick was cleared by the skip and is not kept once the notice is gone
  });
  it('a ticked row whose session was edited in the Log sheet keeps its details through Skip and Undo', () => {
    st().checkItem(SLOT, 0, true);
    const e = st().logs[exOf()][0];
    const edited = { ...e, auto: undefined, sec: 2700, sets: [{ sec: 2700, dist: 12, hr: 150 }] }; delete (edited as any).auto; // the sheet drops `auto` on save
    useAppStore.setState({ logs: { [exOf()]: [edited] } });
    st().skipCard(SLOT); st().undoSkip();
    expect(st().logs[exOf()]).toEqual([edited]);
  });
  it('a session already logged by hand that week keeps its entry and gets no mark', () => {
    const wk = st().weekKey();
    const real = { id: 'L-real', d: '2026-12-22', ph: 'cardio', s: 1, sec: 1500, sets: [{ sec: 1500 }], slot: SLOT, wk };
    useAppStore.setState({ logs: { [exOf()]: [real] } });
    st().skipCard(SLOT);
    expect(st().logs[exOf()]).toEqual([real]);
  });
  it('is for this week only: another week\'s document has no skip', () => {
    st().skipCard(SLOT);
    const other = { ...structuredClone(st().week), skipped: {}, done: {} }; // the next week's document: the same card and phase, no skip
    expect(cardioRowsOf(st().cfg, other, {}, '2026-12-27', st().activeSlots(), 3, 'post').map((r: any) => r.skipped)).toEqual([false]);
  });
});
