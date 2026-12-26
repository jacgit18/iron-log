import { describe, expect, it } from 'vitest';
import type { Stretch } from '../types.ts';
import { canMoveStretch, movePhaseLabel, otherPhase, programDayName, programStretches, weekdayOfProgramDay } from './programStretches.js';
import { todayCol } from './logic.js';

const S = (id: string, group: string, extra: Partial<Stretch> = {}): Stretch => ({ id, n: id, group, tier: 'primary', ...extra });
const ids = (gs: { items: Stretch[] }[]) => gs.flatMap(g => g.items.map(i => i.id));

describe('weekday of a Program day', () => {
  it('Day n is weekday n - 1, the Board column of the same number (Sunday first)', () => {
    for (let n = 1; n <= 7; n++) expect(weekdayOfProgramDay(n)).toBe(new Date(2026, 11, 20 + n - 1).getDay()); // 2026-12-20 is a Sunday
    for (let n = 1; n <= 7; n++) expect(todayCol(new Date(2026, 11, 19 + n))).toBe(n);
    expect(programDayName(1)).toBe('Sunday'); expect(programDayName(7)).toBe('Saturday');
  });
});

describe('programStretches', () => {
  const items = [
    S('cat', 'Back'), S('twist', 'Back', { phase: 'dynamic' }), S('mon', 'Back', { days: [1] }),
    S('legs', 'Warm-up'), S('occ', 'Standing', { tier: 'secondary' }), S('occpre', 'Standing', { tier: 'secondary', phase: 'dynamic' }),
  ];
  it('splits Pre and Post by phase, Warm-up first, a missing phase reads from its group', () => {
    const [pre, post] = programStretches(items, 2); // Monday
    expect(pre!.head).toBe('Pre-workout'); expect(post!.head).toBe('Post-workout');
    expect(ids(pre!.groups)).toEqual(['legs', 'twist']);
    expect(ids(post!.groups)).toEqual(['cat', 'mon']);
  });
  it('shows a Pick days stretch only on its weekday', () => {
    expect(ids(programStretches(items, 1)[1]!.groups)).toEqual(['cat']);
    expect(ids(programStretches(items, 2)[1]!.groups)).toContain('mon');
  });
  it('shows Occasional on every day, in its own phase', () => {
    for (let n = 1; n <= 7; n++) { const [pre, post] = programStretches(items, n); expect(ids(pre!.occasional)).toEqual(['occpre']); expect(ids(post!.occasional)).toEqual(['occ']); }
  });
  it('an empty section has its line', () => {
    const [pre] = programStretches([S('cat', 'Back')], 1);
    expect(pre!.groups).toEqual([]); expect(pre!.empty).toBe('Nothing pre-workout on Sunday');
    expect(programStretches(items, 1)[0]!.empty).toBeNull();
  });
});

describe('row helpers', () => {
  it('other phase and its label', () => {
    expect(otherPhase(S('a', 'Back'))).toBe('dynamic'); expect(movePhaseLabel(S('a', 'Back'))).toBe('Move to pre-workout');
    expect(otherPhase(S('a', 'Warm-up'))).toBe('static'); expect(movePhaseLabel(S('a', 'Warm-up'))).toBe('Move to post-workout');
    expect(otherPhase(S('a', 'Back', { phase: 'dynamic' }))).toBe('static');
  });
  it('canMoveStretch follows the form rule', () => {
    const l = [S('a', 'Back'), S('b', 'Back')];
    expect(canMoveStretch(l, 'a', -1)).toBe(false); expect(canMoveStretch(l, 'a', 1)).toBe(true); expect(canMoveStretch(l, 'b', 1)).toBe(false);
  });
});
