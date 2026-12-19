import { describe, expect, it } from 'vitest';
import { BUILTIN } from './data.js';
import { ranFor, currentLayout, isFinished, normWeek, setCardDone, tally, weekSlots, weekSlotsAll, colOf } from './logic.js';
import { isOff, onBoard, toggleOff } from './turnOff.js';
import { normProgram } from '../shared/validate.js';
import { splitSuperset } from './programMove.js';
import { progBody, sameProg } from './entryMerge.js';
import { compareProgram } from './programCompare.js';
import { weekSummary } from './trends.js';
import { DEFAULT_CFG } from './logic.js';
import type { Program, ProgramSlot } from '../types.ts';

const prog = (): Program => structuredClone(BUILTIN.A);
const withOff = (p: Program, day: number, i: number): Program => { p.days[day - 1]!.slots[i]!.off = true; return p; };

describe('turn off an exercise card', () => {
  it('toggleOff sets the key and deletes it when turned on again', () => {
    const s: ProgramSlot = { id: 'x', items: [{ ex: 'hack', ph: null, w: null }] };
    toggleOff(s); expect(s.off).toBe(true); expect(isOff(s)).toBe(true);
    toggleOff(s); expect('off' in s).toBe(false); expect(isOff(s)).toBe(false);
  });
  it('onBoard leaves off cards out; a card with no key is on', () => {
    const xs = [{ id: 'a' }, { id: 'b', off: true as const }, { id: 'c' }];
    expect(onBoard(xs).map(s => s.id)).toEqual(['a', 'c']);
  });
  it('weekSlots (the Board) drops the off card; weekSlotsAll (history) keeps it', () => {
    const w = normWeek({}); const p = prog(); const all = weekSlotsAll(p, w).length;
    withOff(p, 1, 0);
    expect(weekSlotsAll(p, w)).toHaveLength(all);
    expect(weekSlots(p, w)).toHaveLength(all - 1);
    expect(weekSlotsAll(p, w).some(s => s.off)).toBe(true);
  });
  it('the day count drops by one and comes back when switched on (tally over the Board slots)', () => {
    const w = normWeek({}); const p = prog();
    const day1 = (q: Program) => currentLayout(w, weekSlots(q, w))[colOf(w, 1 as never)] || [];
    const before = tally(day1(p), w).total;
    withOff(p, 1, 0);
    expect(tally(day1(p), w).total).toBe(before - 1);
    toggleOff(p.days[0]!.slots[0]!);
    expect(tally(day1(p), w).total).toBe(before);
  });
  it('an off card never blocks isFinished', () => {
    const w = normWeek({}); const p = prog();
    const day1 = p.days[0]!.slots; const last = day1.filter(s => s.sec !== 'Home' && s.sec !== 'Optional').pop()!;
    withOff(p, 1, day1.indexOf(last));
    const board = weekSlots(p, w).filter(s => s.day === 1); const all = weekSlotsAll(p, w).filter(s => s.day === 1);
    expect(all.length).toBe(board.length + 1);
    board.forEach(s => setCardDone(w, s, true)); // every visible card ticked, the off card never is
    expect(isFinished(board, w)).toBe(true);
    expect(isFinished(all, w)).toBe(false); // with the off card counted, the day would not finish
  });
  it('a day with one off card and the rest ticked counts as complete in the weekly summary', () => {
    const w = normWeek({}); const p = prog(); withOff(p, 1, 0);
    weekSlots(p, w).filter(s => s.day === 1).forEach(s => setCardDone(w, s, true));
    const r = weekSummary({ ...DEFAULT_CFG, prog: 'A' } as never, { A: p }, '2026-12-13', w);
    expect(r.days[0]).toBe(2);
  });
  it('the flag survives Saved programs (the saved body) and a saved program differs from one without it', () => {
    const p = withOff(prog(), 3, 0);
    expect(progBody(p).days[2]!.slots[0]!.off).toBe(true);
    expect(sameProg(p, prog())).toBe(false);
  });
  it('Compare is per exercise: a card being off changes none of its rows', () => {
    expect(compareProgram(withOff(prog(), 1, 0), prog()).flat().every(r => r.status === 'same')).toBe(true);
  });
  it('normProgram keeps off and old programs without it load unchanged', () => {
    const p = withOff(prog(), 2, 1);
    const n = normProgram(p, 'A')!;
    expect(n.days[1]!.slots[1]!.off).toBe(true);
    expect(n.days[1]!.slots[0]!.off).toBeUndefined();
    expect(normProgram(prog(), 'A')!.days.every(d => d.slots.every(s => !('off' in s)))).toBe(true);
    expect(normProgram({ ...p, days: p.days.map(d => ({ ...d, slots: d.slots.map(s => ({ ...s, off: 'yes' })) })) }, 'A')!.days[0]!.slots.some(s => 'off' in s)).toBe(false);
  });
  it('splitting a superset keeps the flag on both cards', () => {
    const s: ProgramSlot = { id: 's', type: 'superset', off: true, items: [{ ex: 'a', ph: null, w: null }, { ex: 'b', ph: null, w: null }] };
    const r = splitSuperset(s, 1, 'n')!;
    expect(r.moved.off).toBe(true); expect(r.rest.off).toBe(true);
  });
  it('a card ticked and then switched off stays in the week\'s frozen record; an untouched off card stays off', () => {
    const w = normWeek({}); const p = prog(); const [a, b] = p.days[0]!.slots as [ProgramSlot, ProgramSlot];
    setCardDone(w, weekSlotsAll(p, w).find(s => s.id === a.id)!, true);
    a.off = true; b.off = true;
    const ran = ranFor(p, 'A', w, '2026-12-13').program.days[0]!.slots;
    expect(ran.find(s => s.id === a.id)!.off).toBeUndefined();
    expect(ran.find(s => s.id === b.id)!.off).toBe(true);
  });
});
