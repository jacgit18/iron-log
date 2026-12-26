import { describe, expect, it } from 'vitest';
import { normStretchItem } from '../shared/listItems.js';
import type { Stretch, StretchWeek } from '../types.ts';
import { PHASE_HEAD, emptyPhaseNote, groupsOf, moveStretchIn, normStretches, occasionalTally, orderPosition, phaseOf, phaseTally, shownPhase, sitTogether, stretchMoveTarget } from './stretches.js';

const S = (id: string, group: string, extra: Partial<Stretch> = {}): Stretch => ({ id, n: id.toUpperCase(), group, tier: 'primary', ...extra });
const ids = (l: Stretch[]) => l.map(i => i.id);
const wk = (done: string[] = []): StretchWeek => ({ done: Object.fromEntries(done.map(k => [k, true as const])), skipped: {}, extra: [] });

describe('phaseOf: the read-time default', () => {
  it('the Warm-up group (any spelling) reads Dynamic, every other group Static', () => {
    expect(phaseOf(S('a', 'Warm-up'))).toBe('dynamic');
    expect(phaseOf(S('a', ' warm-UP '))).toBe('dynamic');
    expect(phaseOf(S('a', 'Hips'))).toBe('static');
  });
  it('a stored phase wins over the group', () => {
    expect(phaseOf(S('a', 'Warm-up', { phase: 'static' }))).toBe('static');
    expect(phaseOf(S('a', 'Hips', { phase: 'dynamic' }))).toBe('dynamic');
  });
  it('the board words are Pre-workout and Post-workout', () => {
    expect(PHASE_HEAD).toEqual({ dynamic: 'Pre-workout', static: 'Post-workout' });
    expect(emptyPhaseNote('dynamic', 'Monday')).toBe('Nothing pre-workout on Monday');
    expect(emptyPhaseNote('static', 'Monday')).toBe('Nothing post-workout on Monday');
  });
});

describe('normStretchItem keeps phase', () => {
  it('keeps a valid phase and drops anything else', () => {
    expect(normStretchItem({ id: 'a', n: 'A', tier: 'primary', phase: 'static' })).toMatchObject({ phase: 'static' });
    expect(normStretchItem({ id: 'a', n: 'A', tier: 'primary', phase: 'dynamic' })).toMatchObject({ phase: 'dynamic' });
    for (const bad of ['Dynamic', 'both', '', 1, null, {}]) expect(normStretchItem({ id: 'a', n: 'A', tier: 'primary', phase: bad })).not.toHaveProperty('phase');
  });
  it('an old document round trips byte for byte (nothing gains a phase); a new one keeps it', () => {
    const old = { items: [{ id: 'a', n: 'A', group: 'Hips', tier: 'primary' }, { id: 'warm:w', n: 'W', group: 'Warm-up', tier: 'primary', days: [1, 2] }], experiments: [] };
    expect(JSON.stringify(normStretches(old))).toBe(JSON.stringify(old));
    const fresh = { items: [{ id: 'a', n: 'A', group: 'Hips', tier: 'primary', phase: 'dynamic' }], experiments: [] };
    expect(JSON.stringify(normStretches(fresh))).toBe(JSON.stringify(fresh));
  });
});

describe('groups by phase', () => {
  const items = [S('w', 'Warm-up'), S('h1', 'Hips'), S('h2', 'Hips', { phase: 'dynamic' }), S('b', 'Back')];
  it('splits a day into the two sections; a group in both phases shows in both', () => {
    expect(groupsOf(items, 'primary', 1, 'dynamic').map(g => [g.name, ids(g.items)])).toEqual([['Warm-up', ['w']], ['Hips', ['h2']]]);
    expect(groupsOf(items, 'primary', 1, 'static').map(g => [g.name, ids(g.items)])).toEqual([['Hips', ['h1']], ['Back', ['b']]]);
  });
  it('without a phase it is the whole tier, as before', () => {
    expect(groupsOf(items, 'primary', 1).map(g => g.name)).toEqual(['Warm-up', 'Hips', 'Back']);
  });
  it('the Warm-up group is first of Pre-workout', () => {
    const l = [S('x', 'Hips', { phase: 'dynamic' }), S('w', 'warm-up')];
    expect(groupsOf(l, 'primary', 0, 'dynamic').map(g => g.name)).toEqual(['Warm-up', 'Hips']);
  });
});

describe('move rules never cross a phase', () => {
  const l = [S('a', 'Hips'), S('b', 'Hips', { phase: 'dynamic' }), S('c', 'Hips')];
  it('the same group in two phases is two cards: a and c sit together, b does not', () => {
    expect(sitTogether(l[0]!, l[2]!)).toBe(true);
    expect(sitTogether(l[0]!, l[1]!)).toBe(false);
  });
  it('Down on a passes c, not b; b has nowhere to go', () => {
    expect(ids(moveStretchIn(l, 'a', 1))).toEqual(['c', 'b', 'a']);
    expect(stretchMoveTarget(l, 'b', 1)).toBe(-1);
    expect(stretchMoveTarget(l, 'b', -1)).toBe(-1);
  });
  it('position counts only the same phase', () => {
    expect(orderPosition(l, 'c')).toEqual({ pos: 2, total: 2 });
    expect(orderPosition(l, 'b')).toEqual({ pos: 1, total: 1 });
  });
});

describe('the Warm-up spelling merge in the move rules', () => {
  it('Warm-up and warm-up items sit together, as their one card shows them', () => {
    const l = [S('a', 'Warm-up'), S('b', 'warm-up')];
    expect(sitTogether(l[0]!, l[1]!)).toBe(true);
    expect(ids(moveStretchIn(l, 'b', -1))).toEqual(['b', 'a']);
    expect(orderPosition(l, 'b')).toEqual({ pos: 2, total: 2 });
  });
});

describe('tallies with phases', () => {
  const items = [S('w', 'Warm-up'), S('h', 'Hips'), S('o', 'Hips', { tier: 'secondary' }), S('p', 'Hips', { tier: 'secondary', phase: 'dynamic' }), S('d', 'Back', { days: [2] })];
  it("a section's count covers its own every-day stretches on that day", () => {
    expect(phaseTally(items, wk(['1:w']), 1, 'dynamic')).toMatchObject({ ids: ['w'], done: 1, total: 1, all: true });
    expect(phaseTally(items, wk(['1:w']), 1, 'static')).toMatchObject({ ids: ['h'], done: 0, total: 1, all: false });
    expect(phaseTally(items, wk(), 2, 'static').ids).toEqual(['h', 'd']);
    expect(phaseTally([S('h', 'Hips')], wk(), 1, 'dynamic')).toMatchObject({ total: 0, all: false });
  });
  it("a section's Occasional fold counts its own occasional stretches", () => {
    expect(occasionalTally(items, wk(['1:p']), 1, 'dynamic')).toEqual({ done: 1, total: 1, all: true });
    expect(occasionalTally(items, wk(['1:p']), 1, 'static')).toEqual({ done: 0, total: 1, all: false });
    expect(occasionalTally(items, wk(), 1).total).toBe(2);
  });
});

describe('shownPhase: what the form shows for an old stretch', () => {
  it('a stored phase is shown as it is', () => {
    expect(shownPhase('static', 'Warm-up')).toBe('static');
    expect(shownPhase('dynamic', 'Hips')).toBe('dynamic');
  });
  it('none stored shows what the group reads as, and is a read, not a value to save', () => {
    expect(shownPhase(undefined, 'warm-UP')).toBe('dynamic');
    expect(shownPhase(undefined, 'Hips')).toBe('static');
  });
});
