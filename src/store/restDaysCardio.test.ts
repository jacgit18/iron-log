// ADR 182: the rest-day checks count a cardio card too. A cardio row sits in its day's column, so a rest day that pushes the column off the week
// has to say so (and skip the row, which comes back on untick), and a day that holds only a cardio row is not "empty" for a rest placed in its place.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

let useAppStore: any, BUILTIN: any, DEFAULT_CFG: any, currentLayout: any;
const st = () => useAppStore.getState();
let WEEK_START: any;

beforeAll(async () => {
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  ({ DEFAULT_CFG, currentLayout } = await import('../lib/logic.js'));
  await st().init();
  WEEK_START = st().weekStart;
});
beforeEach(() => {
  clearStorage();
  useAppStore.setState({ logs: {}, week: { prog: null, done: {}, skipped: {}, moved: {}, ph: {}, warm: {} }, body: [], library: [], experiments: [], modal: null, cfg: structuredClone(DEFAULT_CFG), programs: { A: structuredClone(BUILTIN.A), B: structuredClone(BUILTIN.B) }, weekHist: null, saveFlag: '', moveNote: null, weekStart: WEEK_START });
});

// Program A has workouts on Days 1 to 6 and Day 7 empty: put one cardio card on Day 7.
const addCardioDay7 = (): string => {
  expect(st().saveSlot({ day: 7, sec: 'Regular', type: 'single', days: [7], items: [{ ex: '__new', nn: 'Zone 2 bike', ph: 'cardio', w: null }] })).toBeNull();
  return st().activeSlots().find((s: any) => s.day === 7).id;
};

describe('a day that holds only a cardio row', () => {
  it('an earlier rest day that pushes it off the week says so and skips the row, instead of dropping it silently', () => {
    const id = addCardioDay7();
    expect(st().restOverflow(2).map((s: any) => s.id)).toEqual([id]);
    expect(st().setRestDay(2)).toBe(true);
    expect(st().week.skipped[id]).toBe(true);
    expect(String(st().saveFlag)).toContain('Zone 2 bike');
    expect(st().setRestDay(2)).toBe(true); // untick: the row is back in a column of the week
    expect(Object.values(currentLayout(st().week, st().activeSlots())).flat().map((s: any) => s.id)).toContain(id);
  });
  it('a rest ticked on it is not placed "in its place": the row is not moved to another weekday', () => {
    const id = addCardioDay7();
    expect(st().restOverflow(7).map((s: any) => s.id)).toEqual([id]); // pushed off, not parked
    expect(st().setRestDay(7)).toBe(true);
    expect(st().week.order).toBeUndefined(); // no reorder that parks the day elsewhere
    expect(st().week.skipped[id]).toBe(true);
  });
});
