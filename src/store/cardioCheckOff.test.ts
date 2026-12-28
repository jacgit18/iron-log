// ADR 182: a card's phase changed to Cardio redoes its check-off as one planned set of minutes, and removes it when the target names no minutes.
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

let useAppStore: any, BUILTIN: any, DEFAULT_CFG: any, normSupplements: any;
const st = () => useAppStore.getState();
const tick = () => new Promise(r => setTimeout(r, 0));
const blank = () => ({
  cfg: structuredClone(DEFAULT_CFG), logs: {}, week: { prog: null, done: {}, skipped: {}, moved: {}, ph: {}, warm: {} }, weekHist: {},
  body: [], library: [], experiments: [], stretches: [], stretchExps: [], supp: normSupplements(null), grocery: { stores: [], items: [] }, groceryMonths: {}, programs: { A: BUILTIN.A, B: BUILTIN.B }, modal: null,
  importDraft: null, importBusy: false, importError: '', importCount: 0, saveFlag: '', uncheckNote: null, moveNote: null,
});

// The check-off dates depend on today's weekday (on the first day of a week, `defaultLogDate` also counts the week before as containing today), so the clock is pinned to a Wednesday.
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0));
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  ({ DEFAULT_CFG } = await import('../lib/logic.js'));
  ({ normSupplements } = await import('../lib/water.js'));
  await st().init();
});
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => { clearStorage(); useAppStore.setState(blank()); });

const exOf = (slotId: string) => st().slotById(slotId).items[0].ex as string;
const withCardioTarget = (rx: string) => useAppStore.setState({ cfg: { ...structuredClone(DEFAULT_CFG), rxOverride: rx ? { cardio: rx } : {} } });

describe('a card changed to Cardio', () => {
  it('redoes its check-off as one set of the planned minutes, and a tick on it adds one entry and an untick removes it', () => {
    const ex = exOf('A-d3s1'); withCardioTarget('30 min, effort 6');
    st().checkCard('A-d3s1', true);
    st().setPhase('A-d3s1', 0, 'cardio');
    const auto = st().logs[ex].filter((e: any) => e.auto);
    expect(auto).toHaveLength(1);
    expect(auto[0]).toMatchObject({ ph: 'cardio', s: 1, sec: 1800, sets: [{ sec: 1800, eff: 6 }], slot: 'A-d3s1' });
    st().checkCard('A-d3s1', false);
    expect(st().logs[ex] || []).toEqual([]);
    st().checkCard('A-d3s1', true); // ticked again in the cardio phase: one entry, not two
    expect(st().logs[ex].filter((e: any) => e.auto)).toHaveLength(1);
  });

  it('with no minutes in the target the old check-off goes and nothing is logged in its place', () => {
    const ex = exOf('A-d3s1'); withCardioTarget('');
    st().checkCard('A-d3s1', true);
    expect(st().logs[ex].filter((e: any) => e.auto)).toHaveLength(1);
    st().setPhase('A-d3s1', 0, 'cardio');
    expect(st().logs[ex] || []).toEqual([]);
  });

  it('a hand-logged session on another card is untouched by it', () => {
    const ex = exOf('A-d3s1'); withCardioTarget('30 min');
    const real = { d: '2026-12-01', ph: 'hyp', w: 100, s: 1, r: 5, id: 'L-real' };
    useAppStore.setState({ logs: { [ex]: [real] } });
    st().checkCard('A-d3s1', true);
    st().setPhase('A-d3s1', 0, 'cardio');
    expect(st().logs[ex]).toContainEqual(real);
    expect(st().logs[ex]).toHaveLength(2);
  });
});
