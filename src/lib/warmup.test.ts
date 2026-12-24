import { describe, expect, it } from 'vitest';
import { normConfigDoc, normWarmDays } from '../shared/config.js';
import { toggleWarmDay, warmDaysLabel, warmDaysOf, warmKey, warmOnDay, warmShownDone } from './stretches.js';
import type { StretchWeek } from '../types.ts';
import { WARMUP, warmupOf } from './data.js';

const item = (days?: number[]) => ({ id: 'w1', n: 'Shadow box', rx: 'as you feel', ...(days ? { days } : {}) });

describe('warm-up days', () => {
  it('a new account has no warm-up, and a stored list is used as it is', () => {
    expect(WARMUP).toEqual([]);
    expect(warmupOf({})).toEqual([]);
    expect(warmupOf({ warmup: [item()] })).toEqual([item()]);
    expect(warmupOf({ warmup: [] })).toEqual([]);
  });
  it('no days means every day; a list means those days only', () => {
    expect([0, 1, 2, 3, 4, 5, 6].every(d => warmOnDay(item(), d))).toBe(true);
    expect([0, 1, 2, 3, 4, 5, 6].filter(d => warmOnDay(item([1, 3]), d))).toEqual([1, 3]);
    expect(warmDaysOf(item())).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('ticking a day off the every-day list leaves the other six; the last day cannot be unticked; all seven is stored as nothing', () => {
    expect(toggleWarmDay(item(), 3)).toEqual([0, 1, 2, 4, 5, 6]);
    expect(toggleWarmDay(item([2]), 2)).toEqual([2]);
    expect(toggleWarmDay(item([2]), 5)).toEqual([2, 5]);
    expect(toggleWarmDay(item([0, 1, 2, 3, 4, 5]), 6)).toBeUndefined();
  });
  it('labels', () => {
    expect(warmDaysLabel(item())).toBe('Every day');
    expect(warmDaysLabel(item([1, 3, 5]))).toBe('Mon, Wed, Fri');
  });
  it('the stored days are cleaned: whole numbers 0 to 6, sorted, no repeats; nothing usable or all seven becomes no field', () => {
    expect(normWarmDays([5, 1, 1, 9, -1, 2.5, 'x'])).toEqual([1, 5]);
    expect(normWarmDays([])).toBeUndefined();
    expect(normWarmDays([0, 1, 2, 3, 4, 5, 6])).toBeUndefined();
    expect(normWarmDays('mon')).toBeUndefined();
    const doc = normConfigDoc({ warmup: [{ id: 'a', n: ' Jump rope ', rx: '', days: [3, 1] }, { id: 'b', n: 'Shadow box', rx: 'x', days: [] }] });
    expect(doc?.warmup).toEqual([{ id: 'a', n: 'Jump rope', rx: '', days: [1, 3] }, { id: 'b', n: 'Shadow box', rx: 'x' }]);
  });
});

describe('a skipped day shows its warm-up done', () => {
  const week = (done: Record<string, true>, skipped: Record<string, true> = {}): StretchWeek => ({ done, skipped, extra: [] }) as StretchWeek;
  it('shows the stored tick on a day that is not skipped', () => {
    const w = week({ [`1:${warmKey('a')}`]: true });
    expect(warmShownDone(w, 1, 'a')).toBe(true);
    expect(warmShownDone(w, 1, 'b')).toBe(false);
    expect(warmShownDone(w, 2, 'a')).toBe(false);
  });
  it('shows every item done on a skipped day, and only that day', () => {
    const w = week({}, { 1: true });
    expect(warmShownDone(w, 1, 'a')).toBe(true);
    expect(warmShownDone(w, 2, 'a')).toBe(false);
  });
  it('writes nothing, so Undo skip brings back exactly the stored ticks', () => {
    const done = { [`1:${warmKey('a')}`]: true as const };
    const skipped = week(done, { 1: true });
    expect(skipped.done).toEqual(done);
    const undone = week(done);
    expect(warmShownDone(undone, 1, 'a')).toBe(true);
    expect(warmShownDone(undone, 1, 'b')).toBe(false);
  });
});
