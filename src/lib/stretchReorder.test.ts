import { describe, expect, it } from 'vitest';
import type { Stretch } from '../types.ts';
import { DEFAULT_STRETCHES, groupsOf, moveStretchIn, orderPosition, sitTogether, stretchMoveTarget } from './stretches.js';

const S = (id: string, tier: Stretch['tier'], group = 'G', extra: Partial<Stretch> = {}): Stretch => ({ id, n: id.toUpperCase(), group, tier, ...extra });
const ids = (l: Stretch[]) => l.map(i => i.id);

describe('moving a stretch among the ones it sits with', () => {
  it('passes the nearest neighbour in the same tier and group, skipping other groups and tiers', () => {
    const l = [S('a', 'primary'), S('x', 'primary', 'Other'), S('y', 'secondary'), S('b', 'primary')];
    expect(ids(moveStretchIn(l, 'b', -1))).toEqual(['b', 'x', 'y', 'a']); // only a and b trade places; x and y keep their indexes
    expect(ids(moveStretchIn(l, 'a', 1))).toEqual(['b', 'x', 'y', 'a']);
  });
  it('review example: Down on a never lifts the Other group above G', () => {
    const l = [S('a', 'primary', 'G'), S('x', 'primary', 'Other'), S('b', 'primary', 'G')];
    const out = moveStretchIn(l, 'a', 1);
    expect(ids(out)).toEqual(['b', 'x', 'a']);
    expect(groupsOf(out, 'primary').map(g => g.name)).toEqual(['G', 'Other']);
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
  const TABLE: Stretch[][] = [
    [S('a', 'primary', 'G', { days: [1, 3] }), S('m', 'primary', 'G', { days: [2] }), S('n', 'primary', 'G', { days: [2, 5] }), S('b', 'primary', 'G', { days: [3, 4] }), S('x', 'primary', 'H'), S('c', 'primary')],
    [S('a', 'primary', 'G'), S('x', 'primary', 'Other'), S('b', 'primary', 'G'), S('y', 'secondary', 'G'), S('z', 'secondary', 'Other'), S('c', 'primary', 'G')],
    [S('x', 'primary', 'H'), S('a', 'secondary', 'G'), S('y', 'primary', 'I', { days: [0] }), S('b', 'secondary', 'G'), S('z', 'primary', 'H', { days: [6] }), S('c', 'secondary', 'G'), S('w', 'primary', 'I', { days: [0, 1] })],
  ];
  it('over mixed tier, group and day lists: group order, other groups and every other pair of the group never change', () => {
    const groupOrder = (l: Stretch[]) => (['primary', 'secondary'] as const).map(tier => groupsOf(l, tier).map(g => g.name));
    for (const l of TABLE) for (const me of l) for (const dir of [-1, 1]) {
      const out = moveStretchIn(l, me.id, dir); const label = `${me.id} ${dir}`;
      expect([...ids(out)].sort(), label).toEqual([...ids(l)].sort());
      expect(groupOrder(out), label).toEqual(groupOrder(l)); // the board orders group cards by first appearance
      l.forEach((y, k) => { if (y.tier !== me.tier || y.group !== me.group) expect(out[k]!.id, label).toBe(y.id); }); // other tiers and groups keep every index (a same-group stretch may hop over one of them in the array, which no column shows)
      const pos = (list: Stretch[], id: string) => ids(list).indexOf(id);
      for (const p of l) for (const q of l) if (p.id < q.id && p.id !== me.id && q.id !== me.id && p.tier === me.tier && p.group === me.group && q.tier === me.tier && q.group === me.group) expect(pos(out, p.id) < pos(out, q.id), `${label} ${p.id}/${q.id}`).toBe(pos(l, p.id) < pos(l, q.id));
      if (stretchMoveTarget(l, me.id, dir) < 0) expect(out).toBe(l);
      else expect(sitTogether(me, l[stretchMoveTarget(l, me.id, dir)]!)).toBe(true);
    }
  });
  it('a move that would swap two group cards on one Pick days day is refused, so no card jumps', () => {
    // Monday shows G (a) then H (b); Tuesday shows H (b) then G (c). Up on c would put c above a, and G would jump above H on Tuesday.
    const l = [S('a', 'primary', 'G', { days: [1] }), S('b', 'primary', 'H'), S('c', 'primary', 'G')];
    const dayOrder = (list: Stretch[], d: number) => groupsOf(list, 'primary', d).map(g => g.name);
    expect(dayOrder(l, 1)).toEqual(['G', 'H']);
    expect(dayOrder(l, 2)).toEqual(['H', 'G']);
    expect(stretchMoveTarget(l, 'c', -1)).toBe(-1); // Up is off, so the form disables the button
    expect(moveStretchIn(l, 'c', -1)).toBe(l);
    expect(stretchMoveTarget(l, 'a', 1)).toBe(-1); // the same pair from the other end
    expect(moveStretchIn(l, 'a', 1)).toBe(l);
  });
  it('a move inside one group that keeps every day\'s group order still happens', () => {
    const l = [S('a', 'primary', 'G', { days: [1] }), S('c', 'primary', 'G'), S('b', 'primary', 'H')];
    expect(ids(moveStretchIn(l, 'c', -1))).toEqual(['c', 'a', 'b']);
  });
  it('over the tables, no move changes the group card order of any single day', () => {
    const perDay = (l: Stretch[]) => [0, 1, 2, 3, 4, 5, 6].map(d => groupsOf(l, 'primary', d).map(g => g.name)).concat([groupsOf(l, 'secondary').map(g => g.name)]);
    for (const l of TABLE) for (const me of l) for (const dir of [-1, 1]) expect(perDay(moveStretchIn(l, me.id, dir)), `${me.id} ${dir}`).toEqual(perDay(l));
  });
  it('orderPosition is the place shown on every day the stretch appears, or null when it differs', () => {
    const l = [S('a', 'primary', 'G', { days: [1] }), S('m', 'primary', 'G', { days: [2] }), S('b', 'primary', 'G', { days: [1, 2] }), S('z', 'primary', 'H'), S('s', 'secondary', 'G'), S('t', 'secondary', 'G')];
    expect(orderPosition(l, 'b')).toEqual({ pos: 2, total: 2 }); // 2nd of 2 on Monday and on Tuesday, not 3 of 3
    expect(orderPosition(l, 'a')).toEqual({ pos: 1, total: 2 });
    expect(orderPosition(l, 'z')).toEqual({ pos: 1, total: 1 });
    expect(orderPosition(l, 't')).toEqual({ pos: 2, total: 2 });
    expect(orderPosition(l, 'none')).toBeNull();
    const diff = [S('a', 'primary', 'G', { days: [1] }), S('p', 'primary', 'G', { days: [2] }), S('q', 'primary', 'G', { days: [2] }), S('b', 'primary', 'G', { days: [1, 2] })];
    expect(orderPosition(diff, 'b')).toBeNull(); // 2nd of 2 on Monday, 3rd of 3 on Tuesday
  });
});
