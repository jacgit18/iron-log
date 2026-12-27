import { describe, it, expect } from 'vitest';
import type { Stretch, StretchWeek } from '../types.ts';
import { mergedDay, weekdayOfCol } from './mergedDay.js';
import { groupsOf } from './stretches.js';

const s = (id: string, extra: Partial<Stretch> = {}): Stretch => ({ id, n: id, group: 'Hips', tier: 'primary', ...extra });
const wk = (extra: StretchWeek['extra'] = [], more: Partial<StretchWeek> = {}): StretchWeek => ({ done: {}, skipped: {}, extra, ...more });
const names = (g: { name: string }[]) => g.map(x => x.name);

describe('weekday of a Board column', () => {
  it('is the column minus one: Day 1 is Sunday, Day 7 is Saturday', () => {
    expect([1, 2, 7].map(weekdayOfCol)).toEqual([0, 1, 6]);
  });
  it('is nothing for a column that is not a day', () => {
    expect([0, 8, -1, 1.5, NaN].map(weekdayOfCol)).toEqual([null, null, null, null, null]);
  });
});

describe('mergedDay', () => {
  it('is nothing for an empty list with no extras that day, and for a bad column', () => {
    expect(mergedDay([], wk(), 3)).toBeNull();
    expect(mergedDay([s('a')], wk(), 0)).toBeNull();
  });
  it('draws both sections once the list has a stretch, even on a day with nothing', () => {
    const d = mergedDay([s('a', { days: [2] })], wk(), 1)!; // Sunday: the only stretch is Tuesday's
    expect(d.sections).toBe(true);
    expect(d.groups.dynamic).toEqual([]);
    expect(d.groups.static).toEqual([]);
  });
  it('shows an extra on an empty list, and only on its own weekday', () => {
    const extra = [{ id: 'x', n: 'Frog', day: 4 }];
    expect(mergedDay([], wk(extra), 5)!.extras.map(x => x.id)).toEqual(['x']); // column 5 is Thursday, weekday 4
    expect(mergedDay([], wk(extra), 5)!.sections).toBe(false);
    expect(mergedDay([], wk(extra), 4)).toBeNull();
  });
  it('splits groups by phase, Every day before Occasional, and reads days from the column minus one', () => {
    const items = [
      s('warm', { group: 'Warm-up', phase: 'dynamic' }),
      s('hip', { group: 'Hips', phase: 'static', days: [1] }),
      s('neck', { group: 'Neck', phase: 'static', tier: 'secondary' }),
      s('old', { group: 'Back' }), // no phase: reads by group, Back is Post-workout
    ];
    const mon = mergedDay(items, wk(), 2)!; // Monday
    expect(names(mon.groups.dynamic)).toEqual(['Warm-up']);
    expect(names(mon.groups.static)).toEqual(['Hips', 'Back', 'Neck']);
    expect(mon.groups.static.map(g => g.tier)).toEqual(['primary', 'primary', 'secondary']);
    const sun = mergedDay(items, wk(), 1)!;
    expect(names(sun.groups.static)).toEqual(['Back', 'Neck']); // Hips is Monday only
  });
  it('uses the same groups the Stretches page uses for that weekday', () => {
    const items = [s('a', { phase: 'static', days: [3] }), s('b', { group: 'Back', phase: 'static' })];
    for (let col = 1; col <= 7; col++) expect(names(mergedDay(items, wk(), col)!.groups.static)).toEqual(names(groupsOf(items, 'primary', col - 1, 'static')));
  });
  it('ignores ticks and a skipped day left in an older week', () => {
    const items = [s('a', { phase: 'static' })];
    const old = wk([], { done: { '2:a': true }, skipped: { 2: true } });
    expect(mergedDay(items, old, 3)).toEqual(mergedDay(items, wk(), 3));
  });
  it('keeps a stretch on its weekday however the workouts are arranged (a swap never reaches here)', () => {
    const items = [s('tue', { phase: 'static', days: [2] })];
    const before = [1, 2, 3, 4, 5, 6, 7].map(c => names(mergedDay(items, wk(), c)!.groups.static));
    expect(before).toEqual([[], [], ['Hips'], [], [], [], []]); // column 3 is Tuesday
  });
});
