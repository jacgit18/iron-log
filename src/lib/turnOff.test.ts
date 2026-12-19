import { describe, expect, it } from 'vitest';
import { BUILTIN, slotsFor } from './data.js';
import { currentLayout, isFinished, normWeek, setCardDone, tally, weekSlots, weekSlotsAll, colOf } from './logic.js';
import { isOff, onBoard, onCount, toggleOff } from './turnOff.js';
import { normProgram } from '../shared/validate.js';
import { splitSuperset } from './programMove.js';
import type { Program, ProgramSlot } from '../types.ts';

const prog = (): Program => structuredClone(BUILTIN.A);
const withOff = (p: Program, day: number, i: number): Program => { p.days[day - 1]!.slots[i]!.off = true; return p; };

describe('turn off an exercise card', () => {
  it('toggleOff sets the key and deletes it when turned on again', () => {
    const s: ProgramSlot = { id: 'x', items: [{ ex: 'hack', ph: null, w: null }] };
    toggleOff(s); expect(s.off).toBe(true); expect(isOff(s)).toBe(true);
    toggleOff(s); expect('off' in s).toBe(false); expect(isOff(s)).toBe(false);
  });
  it('onBoard and onCount leave off cards out; a card with no key is on', () => {
    const xs = [{ id: 'a' }, { id: 'b', off: true as const }, { id: 'c' }];
    expect(onBoard(xs).map(s => s.id)).toEqual(['a', 'c']); expect(onCount(xs)).toBe(2);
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
    const w = normWeek({}); const p = prog(); const day = p.days[0]!.slots.filter(s => s.sec !== 'Home' && s.sec !== 'Optional');
    withOff(p, 1, p.days[0]!.slots.indexOf(day[day.length - 1]!));
    const slots = weekSlots(p, w).filter(s => s.day === 1);
    const first = slotsFor(p).find(s => s.day === 1)!;
    slots.forEach(s => setCardDone(w, s, true));
    expect(isFinished(slots, w)).toBe(true);
    expect(isFinished(weekSlotsAll(p, w).filter(s => s.day === 1), w)).toBe(false); // history still sees the card, undone
    expect(first).toBeTruthy();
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
});
