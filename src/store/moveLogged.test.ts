import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

// A ticked exercise of a superset is moved to another day for this week, then unticked there. The tick logged a planned entry under the old
// card id (`slot`); the move re-keys the week's ticks to the new id but not the entry. Unticking must still take that entry out, or the board
// reads unchecked while the history keeps the session.
import type { LogEntry as Entry } from '../types.ts';
let useAppStore: typeof import('./useAppStore.js').useAppStore; let DEFAULT_CFG: typeof import('../lib/logic.js').DEFAULT_CFG; let BUILTIN: typeof import('../lib/data.js').BUILTIN;
const st = () => useAppStore.getState();
const slots = () => st().activeSlots();
const superset = () => slots().find(s => s.type === 'superset' && s.day === 1)!;
const split0 = () => st().week.split![0]!;
const thisWeek = (L: Entry[] | undefined, wk: string) => (L || []).filter(e => e.wk === wk);

beforeAll(async () => {
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ DEFAULT_CFG } = await import('../lib/logic.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  await st().init();
});
beforeEach(() => {
  clearStorage();
  useAppStore.setState({ programs: { A: BUILTIN.A, B: BUILTIN.B }, library: [], cfg: structuredClone(DEFAULT_CFG), removed: null, logs: {} });
  useAppStore.setState(x => ({ week: { ...x.week, done: {}, skipped: {}, moved: {}, ph: {}, split: undefined, rest: undefined, order: undefined } }));
});

describe('unticking an exercise that was moved to another day after it was ticked', () => {
  it('removes the entry the tick logged', () => {
    const s = superset(); const ex = s.items[0]!.ex; const wk = st().weekKey();
    st().checkItem(s.id, 0, true);
    expect(thisWeek(st().logs[ex], wk)).toHaveLength(1); // the tick logged it
    expect(st().moveSupersetItem(s.id, 0, 4)).toBe(true);
    const moved = split0();
    expect(st().week.done![moved.id]).toBe(true); // still ticked on its new day
    st().checkCard(moved.id, false);
    expect(st().week.done![moved.id]).toBeFalsy();
    expect(thisWeek(st().logs[ex], wk)).toHaveLength(0); // unticked, so the history entry goes too
  });
});

describe('the entries follow a move and a put back', () => {
  it('Undo of the move puts the entry back on the card, and unticking the card then removes it', () => {
    const s = superset(); const ex = s.items[0]!.ex; const wk = st().weekKey();
    st().checkItem(s.id, 0, true);
    st().moveSupersetItem(s.id, 0, 4);
    const moved = split0();
    expect(thisWeek(st().logs[ex], wk).map(e => e.slot)).toEqual([moved.id]);
    expect(st().unmoveSupersetItem(moved.id)).toBe(true);
    expect(thisWeek(st().logs[ex], wk).map(e => e.slot)).toEqual([s.id]);
    st().checkItem(s.id, 0, false);
    expect(thisWeek(st().logs[ex], wk)).toHaveLength(0);
  });
  it('an exercise that was not ticked logs nothing on the move, and ticking then unticking it on its new day leaves nothing', () => {
    const s = superset(); const ex = s.items[0]!.ex; const wk = st().weekKey();
    st().moveSupersetItem(s.id, 0, 4);
    const moved = split0();
    expect(thisWeek(st().logs[ex], wk)).toHaveLength(0);
    st().checkCard(moved.id, true);
    expect(thisWeek(st().logs[ex], wk).map(e => e.slot)).toEqual([moved.id]);
    st().checkCard(moved.id, false);
    expect(thisWeek(st().logs[ex], wk)).toHaveLength(0);
  });
  it('the exercise left behind keeps its entry under the card that remains, and entries of other weeks stay put', () => {
    const s = superset(); const other = s.items[1]!.ex; const ex = s.items[0]!.ex; const wk = st().weekKey();
    st().checkItem(s.id, 1, true);
    const old = { id: 'Lold', d: '2020-01-06', ph: 'hypertrophy', slot: s.id, wk: '2020-01-06', auto: true, updatedAt: 1 };
    useAppStore.setState(x => ({ logs: { ...x.logs, [ex]: [old as unknown as Entry] } }));
    st().moveSupersetItem(s.id, 0, 4);
    const rest = split0().rest;
    expect(thisWeek(st().logs[other], wk).map(e => e.slot)).toEqual([rest]);
    expect(st().logs[ex]!.find(e => e.id === 'Lold')!.slot).toBe(s.id); // an earlier week is left alone
    st().checkCard(rest, false);
    expect(thisWeek(st().logs[other], wk)).toHaveLength(0);
  });
});
