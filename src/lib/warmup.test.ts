import { describe, expect, it } from 'vitest';
import { normConfigDoc, normWarmDays } from '../shared/config.js';
import { HOW_OFTEN, OCCASIONAL, TIERS, occasionalFold, occasionalTally, toggleWarmDay, warmChoiceOf, warmDaysFromChoice, warmDaysLabel, warmDaysOf, warmGroup, warmKey, warmOnDay, warmShownDone } from './stretches.js';
import type { Stretch, StretchWeek } from '../types.ts';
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
});

describe('the Warm-up group card', () => {
  const week = (done: Record<string, true>, skipped: Record<string, true> = {}): StretchWeek => ({ done, skipped, extra: [] }) as StretchWeek;
  const all = [item(), { id: 'w2', n: 'Band pull-aparts', rx: '2 × 15', days: [1] }];
  it('lists the items on that day as rows keyed by their tick key, with the description as the note', () => {
    const g = warmGroup(all, week({}), 1);
    expect(g.rows.map(r => [r.key, r.n, r.note])).toEqual([['warm:w1', 'Shadow box', 'as you feel'], ['warm:w2', 'Band pull-aparts', '2 × 15']]);
    expect(warmGroup(all, week({}), 2).rows.map(r => r.id)).toEqual(['w1']);
  });
  it('counts what is ticked, and is "all" only when every item shown is ticked', () => {
    const w = week({ [`1:${warmKey('w1')}`]: true });
    const g = warmGroup(all, w, 1);
    expect([g.done, g.total, g.all]).toEqual([1, 2, false]);
    expect(warmGroup(all, week({ [`1:${warmKey('w1')}`]: true, [`1:${warmKey('w2')}`]: true }), 1).all).toBe(true);
  });
  it('has no rows and is never "all" when nothing is on that day', () => {
    const g = warmGroup([], week({}), 1);
    expect([g.rows.length, g.total, g.all]).toEqual([0, 0, false]);
  });
  it('a skipped day shows every item done and says so, without any stored tick', () => {
    const g = warmGroup(all, week({}, { 1: true }), 1);
    expect([g.done, g.total, g.all, g.skipped]).toEqual([2, 2, true, true]);
    expect(warmGroup(all, week({}, { 1: true }), 2).skipped).toBe(false);
  });
  it('the sheet saves Every day as no days and Pick days as the sorted list; an item reads back to its choice', () => {
    expect(warmDaysFromChoice('every', [3])).toBeUndefined();
    expect(warmDaysFromChoice('days', [5, 1])).toEqual([1, 5]);
    expect(warmChoiceOf(item())).toEqual({ how: 'every', days: [] });
    expect(warmChoiceOf(item([1, 3]))).toEqual({ how: 'days', days: [1, 3] });
    expect(warmChoiceOf(undefined)).toEqual({ how: 'every', days: [] });
  });
});

describe('Occasional', () => {
  const week = (done: Record<string, true>): StretchWeek => ({ done, skipped: {}, extra: [] }) as StretchWeek;
  const S = (id: string, tier: 'primary' | 'secondary'): Stretch => ({ id, n: id, group: 'G', tier }) as Stretch;
  const items = [S('a', 'primary'), S('b', 'secondary'), S('c', 'secondary'), S('d', 'secondary')];
  it('is the word a person reads for the secondary tier, in the tier list and in How often', () => {
    expect(OCCASIONAL).toBe('Occasional');
    expect(TIERS.map(t => t[1])).toEqual(['Every day', 'Occasional']);
    expect(HOW_OFTEN.map(t => t[1])).toEqual(['Every day', 'Occasional', 'Pick days']);
  });
  it('the fold counts only the occasional stretches ticked on that day', () => {
    const t = occasionalTally(items, week({ '1:b': true, '1:a': true, '2:c': true }), 1);
    expect([t.done, t.total, t.all]).toEqual([1, 3, false]);
    expect(occasionalTally(items, week({ '1:b': true, '1:c': true, '1:d': true }), 1).all).toBe(true);
    expect(occasionalTally([S('a', 'primary')], week({}), 1)).toEqual({ done: 0, total: 0, all: false });
  });
  it('the fold names itself once, with the count apart', () => {
    expect(occasionalFold({ done: 1, total: 3 })).toEqual({ text: 'Occasional', count: '1/3' });
  });
});
