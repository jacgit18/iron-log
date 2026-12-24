import { describe, expect, it } from 'vitest';
import type { Stretch } from '../types.ts';
import { DEFAULT_STRETCHES, groupsOf, moveStretchIn, orderPosition, sitTogether, stretchMoveTarget } from './stretches.js';

const S = (id: string, tier: Stretch['tier'], group = 'G', extra: Partial<Stretch> = {}): Stretch => ({ id, n: id.toUpperCase(), group, tier, ...extra });
const ids = (l: Stretch[]) => l.map(i => i.id);

describe('moving a stretch among the ones it sits with', () => {
  it('passes the nearest neighbour in the same tier and group, skipping other groups and tiers', () => {
    const l = [S('a', 'primary'), S('x', 'primary', 'Other'), S('y', 'secondary'), S('b', 'primary')];
    expect(ids(moveStretchIn(l, 'b', -1))).toEqual(['b', 'a', 'x', 'y']); // the others keep their places
    expect(ids(moveStretchIn(l, 'a', 1))).toEqual(['x', 'y', 'b', 'a']);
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
    expect(ids(moveStretchIn(l, 'b', -1))).toEqual(['b', 'a', 'm', 'c']); // passes a (Wed in common), not m
    expect(ids(moveStretchIn(l, 'a', 1))).toEqual(['m', 'b', 'a', 'c']);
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
  it('review example: Up on b (Wed, Thu) leaves Monday as a then m', () => {
    const l = [S('a', 'primary', 'Bands', { days: [1, 3] }), S('m', 'primary', 'Bands', { days: [1] }), S('b', 'primary', 'Bands', { days: [3, 4] })];
    const out = moveStretchIn(l, 'b', -1);
    expect(ids(out)).toEqual(['b', 'a', 'm']);
    const onDay = (list: Stretch[], d: number) => ids(list.filter(i => (i.days ?? []).includes(d)));
    expect(onDay(out, 1)).toEqual(onDay(l, 1)); // Monday: a, m as before
    expect(onDay(out, 3)).toEqual(['b', 'a']); // Wednesday: b now first, which is the move
    expect(onDay(out, 4)).toEqual(['b']);
  });
  it('no other pair changes order: only the moved stretch against the one it passed', () => {
    const l = [S('a', 'primary', 'G', { days: [1, 3] }), S('m', 'primary', 'G', { days: [2] }), S('n', 'primary', 'G', { days: [2, 5] }), S('b', 'primary', 'G', { days: [3, 4] }), S('x', 'primary', 'H'), S('c', 'primary')];
    for (const mover of ids(l)) for (const dir of [-1, 1]) {
      const out = moveStretchIn(l, mover, dir); const t = stretchMoveTarget(l, mover, dir);
      const pos = (list: Stretch[], id: string) => ids(list).indexOf(id);
      for (const p of l) for (const q of l) {
        if (p.id >= q.id) continue;
        const same = (pos(l, p.id) < pos(l, q.id)) === (pos(out, p.id) < pos(out, q.id));
        const moved = (p.id === mover && (t < 0 || q.id === l[t]!.id)) || (q.id === mover && (t < 0 || p.id === l[t]!.id));
        const sat = sitTogether(p, q);
        // a pair that sits together keeps its order unless it is the moved pair; a pair that does not sit together may change only through the mover's rotation
        if (sat && !moved) expect(same, `${mover} ${dir}: ${p.id} vs ${q.id}`).toBe(true);
        if (t < 0) expect(same).toBe(true);
      }
    }
  });
  it('orderPosition counts the stretch among the ones it sits with', () => {
    const l = [S('a', 'primary', 'G', { days: [1] }), S('m', 'primary', 'G', { days: [2] }), S('b', 'primary', 'G', { days: [1, 2] }), S('z', 'primary', 'H')];
    expect(orderPosition(l, 'b')).toEqual({ pos: 3, total: 3 });
    expect(orderPosition(l, 'a')).toEqual({ pos: 1, total: 2 });
    expect(orderPosition(l, 'z')).toEqual({ pos: 1, total: 1 });
    expect(orderPosition(l, 'none')).toEqual({ pos: 0, total: 0 });
  });
});
