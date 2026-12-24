import { describe, expect, it } from 'vitest';
import type { Stretch } from '../types.ts';
import { DEFAULT_STRETCHES, groupsOf, moveStretchIn, sitTogether, stretchMoveTarget } from './stretches.js';

const S = (id: string, tier: Stretch['tier'], group = 'G', extra: Partial<Stretch> = {}): Stretch => ({ id, n: id.toUpperCase(), group, tier, ...extra });
const ids = (l: Stretch[]) => l.map(i => i.id);

describe('moving a stretch among the ones it sits with', () => {
  it('swaps with the nearest neighbour in the same tier and group, skipping other groups and tiers', () => {
    const l = [S('a', 'primary'), S('x', 'primary', 'Other'), S('y', 'secondary'), S('b', 'primary')];
    expect(ids(moveStretchIn(l, 'b', -1))).toEqual(['b', 'x', 'y', 'a']);
    expect(ids(moveStretchIn(l, 'a', 1))).toEqual(['b', 'x', 'y', 'a']);
  });
  it('does nothing at either end, for an unknown id and for direction 0 (the same list comes back)', () => {
    const l = [S('a', 'primary'), S('b', 'primary')];
    expect(moveStretchIn(l, 'a', -1)).toBe(l);
    expect(moveStretchIn(l, 'b', 1)).toBe(l);
    expect(moveStretchIn(l, 'zz', 1)).toBe(l);
    expect(moveStretchIn(l, 'a', 0)).toBe(l);
    expect(stretchMoveTarget(l, 'a', -1)).toBe(-1);
    expect(stretchMoveTarget(l, 'a', 1)).toBe(1);
  });
  it('picked days: a neighbour that never shares a day is skipped, so a move always shows on some day', () => {
    const l = [S('a', 'primary', 'G', { days: [1, 3] }), S('m', 'primary', 'G', { days: [2] }), S('b', 'primary', 'G', { days: [3, 4] }), S('c', 'primary')];
    expect(sitTogether(l[0]!, l[1]!)).toBe(false);
    expect(ids(moveStretchIn(l, 'b', -1))).toEqual(['b', 'm', 'a', 'c']); // swaps with a (Wed in common), not m
    expect(ids(moveStretchIn(l, 'a', 1))).toEqual(['b', 'm', 'a', 'c']);
    expect(ids(moveStretchIn(l, 'c', -1))).toEqual(['a', 'm', 'c', 'b']); // every day shares a day with b
  });
  it('once in a while ones are not day-bound', () => {
    const l = [S('a', 'secondary'), S('b', 'secondary')];
    expect(ids(moveStretchIn(l, 'b', -1))).toEqual(['b', 'a']);
  });
  it('never loses or doubles a stretch, and the board order follows the array', () => {
    let l = structuredClone(DEFAULT_STRETCHES);
    const before = ids(l).sort();
    for (const id of ['v-raise', 'crab-position', 'twisted-leg-reach', 'scarecrow']) for (const dir of [-1, 1, 1, -1, -1, 1]) l = moveStretchIn(l, id, dir);
    expect(ids(l).sort()).toEqual(before);
    expect(moveStretchIn(DEFAULT_STRETCHES, 'v-raise', -1)).not.toBe(DEFAULT_STRETCHES);
    expect(groupsOf(moveStretchIn(DEFAULT_STRETCHES, 'v-raise', -1), 'primary')[0]!.items.map(i => i.id)).toEqual(['v-raise', 'scarecrow']);
  });
  it('does not touch the list it is given', () => {
    const l = [S('a', 'primary'), S('b', 'primary')];
    moveStretchIn(l, 'b', -1);
    expect(ids(l)).toEqual(['a', 'b']);
  });
});
