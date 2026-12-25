import { describe, expect, it } from 'vitest';
import { normConfigDoc, normWarmDays } from '../shared/config.js';
import { HOW_OFTEN, OCCASIONAL, TIERS, adoptWarmup, dayTally, doneKey, groupChoices, groupsOf, isStretchDone, newStretchId, normStretchWeek, occasionalFold, occasionalTally, warmStretchId, withoutStretch } from './stretches.js';
import { normStretchItem } from '../shared/listItems.js';
import { mergeStretchWeek3 } from '../sync/merge.js';
import type { Stretch, StretchWeek } from '../types.ts';
import { WARMUP, warmupOf } from './data.js';

const warmKey = (id: string) => `warm:${id}`; // the old tick key, written out here on purpose: it is what is stored

const item = (days?: number[]) => ({ id: 'w1', n: 'Shadow box', rx: 'as you feel', ...(days ? { days } : {}) });

describe('warm-up days', () => {
  it('a new account has no warm-up, and a stored list is used as it is', () => {
    expect(WARMUP).toEqual([]);
    expect(warmupOf({})).toEqual([]);
    expect(warmupOf({ warmup: [item()] })).toEqual([item()]);
    expect(warmupOf({ warmup: [] })).toEqual([]);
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

describe('the warm-up moves into the stretch list (ADR 165)', () => {
  const week = (done: Record<string, true>, skipped: Record<string, true> = {}): StretchWeek => ({ done, skipped, extra: [] }) as StretchWeek;
  const S = (id: string, group = 'Back', extra: Partial<Stretch> = {}): Stretch => ({ id, n: id, group, tier: 'primary', ...extra }) as Stretch;
  const old = [item(), { id: 'w2', n: ' Band pull-aparts ', rx: '2 × 15', days: [1, 3] }];

  it('makes a stretch per item: group Warm-up, tier primary, the description as the note, days kept, put first', () => {
    const next = adoptWarmup([S('scarecrow')], old)!;
    expect(next.map(i => i.id)).toEqual(['warm:w1', 'warm:w2', 'scarecrow']);
    expect(next[0]).toEqual({ id: 'warm:w1', n: 'Shadow box', group: 'Warm-up', tier: 'primary', note: 'as you feel' });
    expect(next[1]).toEqual({ id: 'warm:w2', n: 'Band pull-aparts', group: 'Warm-up', tier: 'primary', days: [1, 3], note: '2 × 15' });
  });
  it('is repeat-safe: a second run, or items already there, add nothing; a partial earlier run adds only what is missing', () => {
    const once = adoptWarmup([], old)!;
    expect(adoptWarmup(once, old)).toBeNull();
    expect(adoptWarmup(once.slice(1), old)!.map(i => i.id)).toEqual(['warm:w1', 'warm:w2']);
    expect(adoptWarmup([S('x')], [])).toBeNull();
    expect(adoptWarmup([], [{ id: 'blank', n: '  ', rx: '' }])).toBeNull();
  });
  it('the stretch tick key is the stored warm-up tick key, so no stored tick is rewritten', () => {
    const [w1] = adoptWarmup([], old)!;
    expect(doneKey(3, w1!.id)).toBe('3:warm:w1');
    expect(doneKey(3, w1!.id)).toBe(`3:${warmKey('w1')}`);
    const w = normStretchWeek({ done: { '3:warm:w1': true } });
    expect(isStretchDone(w, 3, w1!.id)).toBe(true);
    expect(withoutStretch(w, w1!.id).done).toEqual({});
    expect(withoutStretch(w, 'other').done).toEqual({ '3:warm:w1': true });
  });
  it('a migrated item passes the unchanged stretch cleaner as it is (an older app build keeps it) and a made id never holds a colon', () => {
    adoptWarmup([], old)!.forEach(i => expect(normStretchItem(i)).toEqual(i));
    expect(newStretchId([], 'Warm: up!')).not.toContain(':');
  });
  it('merges a tick made on each device on the same key', () => {
    const base = week({}); const a = week({ '3:warm:w1': true }); const b = week({ '3:warm:w2': true });
    expect(mergeStretchWeek3(base, a, b).week.done).toEqual({ '3:warm:w1': true, '3:warm:w2': true });
  });
  it('the Warm-up group is one card first among the daily groups, whatever its spelling or place in the list', () => {
    const items = [S('a', 'Back'), S('b', 'warm-up'), S('c', 'Standing'), S('d', 'Warm-up')];
    const g = groupsOf(items, 'primary', 1);
    expect(g.map(x => x.name)).toEqual(['Warm-up', 'Back', 'Standing']);
    expect(g[0]!.items.map(i => i.id)).toEqual(['b', 'd']);
    expect(groupsOf([S('o', 'Warm-up', { tier: 'secondary' })], 'secondary').map(x => x.name)).toEqual(['Warm-up']);
  });
  it('warm-ups are stretches: they count in the day tally on their days, and a skipped day counts nothing', () => {
    const items = adoptWarmup([S('a')], old)!; // warm:w1 every day, warm:w2 Mon and Wed, a
    expect(dayTally(items, week({ '1:warm:w1': true }), 1)).toMatchObject({ done: 1, total: 3 });
    expect(dayTally(items, week({}), 2).total).toBe(2);
    expect(dayTally(items, week({ '1:warm:w1': true }, { 1: true }), 1)).toMatchObject({ skipped: true, total: 0 });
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

  it('renames an old item whose name another stretch or warm-up item already has, so names stay unique', () => {
    const items = [{ id: 'a', n: 'Band', group: 'Standing', tier: 'primary' }] as Stretch[];
    const out = adoptWarmup(items, [{ id: 'w1', n: 'band', rx: '' }, { id: 'w2', n: 'Band', rx: '' }])!;
    expect(out.slice(0, 2).map(i => i.n)).toEqual(['band (warm-up)', 'Band (warm-up 2)']);
    expect(new Set(out.map(i => i.n.toLowerCase())).size).toBe(out.length);
  });

  it('the stretch id and the stored tick key agree for every old id the app made, and a longer hand-made id never merges with another', () => {
    const real = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    expect(warmStretchId(real)).toBe(`warm:${real}`);
    const fiftyFive = 'x'.repeat(55); // the longest id whose stretch id still fits the 60 characters the cleaner keeps
    expect(warmStretchId(fiftyFive)).toBe(`warm:${fiftyFive}`);
    expect(normStretchItem({ id: warmStretchId(fiftyFive), n: 'A' })?.id).toBe(warmStretchId(fiftyFive));
    const a = 'p'.repeat(70) + 'a'; const b = 'p'.repeat(70) + 'b';
    expect(warmStretchId(a)).not.toBe(warmStretchId(b));
    expect(warmStretchId(a).length).toBeLessThanOrEqual(60);
    const out = adoptWarmup([], [{ id: a, n: 'One', rx: '' }, { id: b, n: 'Two', rx: '' }])!;
    expect(out.map(i => i.n)).toEqual(['One', 'Two']);
    expect(out.every(i => normStretchItem(i)?.id === i.id)).toBe(true);
  });
  it('an id already moved is not added again, and the cleaner keeps a clean list of moved ids', () => {
    expect(adoptWarmup([], [{ id: 'w1', n: 'A', rx: '' }], ['w1'])).toBeNull();
    expect(normConfigDoc({ warmupMoved: ['w1', 'w1', '', 7, 'w2'] })?.warmupMoved).toEqual(['w1', 'w2']);
    expect(normConfigDoc({ warmupMoved: 'x' })?.warmupMoved).toBeUndefined();
    expect(normConfigDoc({ rest: 90, warmup: [], warmupMoved: ['w1'] })?.warmupMoved).toEqual(['w1']); // the key survives with a full config, the way the server cleans it
    expect(normConfigDoc({ warmupMoved: ['p'.repeat(500), 'w1'] })?.warmupMoved).toEqual(['w1']); // an overlong id is dropped, the same rule the drain records by
  });
  it('a long id already moved under the old truncated stretch id is not added a second time', () => {
    const long = 'p'.repeat(70);
    const legacy: Stretch = { id: `warm:${long}`.slice(0, 60), n: 'One', group: 'Warm-up', tier: 'primary' } as Stretch;
    expect(adoptWarmup([legacy], [{ id: long, n: 'One', rx: '' }])).toBeNull();
  });
});

describe('groupChoices (the group names the stretch form offers)', () => {
  it('offers each name once and any spelling of the warm-up group as Warm-up', () => {
    expect(groupChoices(['Hips', 'warm-up', 'Back', 'Hips', ' WARM-UP '])).toEqual(['Hips', 'Warm-up', 'Back']);
  });
  it('always offers Warm-up, even with no stretches yet', () => {
    expect(groupChoices([])).toEqual(['Warm-up']);
  });
});
