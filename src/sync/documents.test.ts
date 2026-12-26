import { describe, expect, it } from 'vitest';
import { BUILTIN } from '../lib/data.js';
import { normBody, normEntries, normLibrary } from '../shared/validate.js';
import { normWeek } from '../shared/week.js';
import { desiredRows, documentFor, parsePath, pathsOf, scopeRows, type PathKind } from './documents.js';
import { asRow, mirrorOf } from './testing.js';

const kind = (path: string) => parsePath(path) as PathKind;

describe('parsePath', () => {
  it.each([
    ['logs/squat', { kind: 'logs', exerciseId: 'squat' }],
    ['weeks/2026-10-04', { kind: 'weeks', weekStart: '2026-10-04' }],
    ['stretchweeks/2026-10-04', { kind: 'stretchweeks', weekStart: '2026-10-04' }],
    ['programs/A', { kind: 'programs', key: 'A' }],
    ['programs/B', { kind: 'programs', key: 'B' }],
    ['body/main', { kind: 'body' }],
    ['library/main', { kind: 'library' }],
    ['experiments/main', { kind: 'experiments' }],
    ['stretches/main', { kind: 'stretches' }],
    ['supplements/main', { kind: 'supplements' }],
    ['config/main', { kind: 'config' }],
    ['grocery/main', { kind: 'grocery' }],
    ['grocery/2026-10', { kind: 'grocerymonths', month: '2026-10' }],
  ])('%s', (path, expected) => {
    expect(parsePath(path)).toEqual(expected);
  });

  it.each(['', 'logs', 'logs/', 'weeks/nope', 'weeks/2026-13-40', 'programs/C', 'body/other', 'view/main', 'logs/a/b', `logs/${'x'.repeat(101)}`, 'grocery/2026-13', 'grocery/2026-10-01', 'grocery/other', 'grocery/2026-10/x'])('is not a synced path: %j', path => {
    expect(parsePath(path)).toBeNull();
  });
});

// The entries a user might have: with sets, a hold, a note, a check-off, and one saved before ids existed.
const entries = [
  { id: 'L1', d: '2026-10-05', ph: 'strength', w: 135, s: 3, r: 5, sets: [{ w: 135, r: 5 }, { w: 135, r: 5 }, { w: 135, r: 4 }], n: 'felt heavy', slot: 'A-d1s1', wk: '2026-10-04', updatedAt: '2026-10-05T12:00:00.000Z' },
  { id: 'L2', d: '2026-10-06', ph: 'iso', sec: 30, s: 3, slot: 'A-d2s1', wk: '2026-10-04', auto: true },
  { d: '2026-10-01', ph: 'hyp', w: 95, s: 4, r: 12 },
] as never[];

describe('rows to document and back', () => {
  // Writes a document, turns it into rows as the server would hold them, reads it back.
  const roundTrip = (path: string, doc: unknown, mirror = new Map()) => {
    const k = kind(path);
    const m = new Map([...mirror, ...mirrorOf(desiredRows(k, doc, mirror))]);
    return documentFor(k, m);
  };

  it('logs: every entry comes back, sorted by date, a legacy entry under its derived id', () => {
    const back = roundTrip('logs/squat', { entries }) as { entries: Record<string, unknown>[] };
    expect(back.entries.map(e => e.d)).toEqual(['2026-10-01', '2026-10-05', '2026-10-06']);
    const want = normEntries(entries).map(e => ({ ...e }));
    expect(back.entries.find(e => e.id === 'L1')).toEqual(want.find(e => e.id === 'L1'));
    expect(back.entries.find(e => e.id === 'L2')).toEqual(want.find(e => e.id === 'L2'));
    expect(String(back.entries[0]!.id)).toMatch(/^k[a-z0-9]+$/);
  });

  it('logs: a path with no entries has no document', () => {
    expect(roundTrip('logs/squat', { entries: [] })).toBeNull();
  });

  it('weeks and stretch weeks', () => {
    const week = { prog: 'A', done: { 'A-d1s1:0': true }, skipped: {}, moved: { 'A-d2s1': 3 }, ph: { 'A-d1s1:0': 'hyp' }, warm: { 1: { w1: true } }, rest: [7], extra: [{ id: 'X-1', day: 2, ex: 'squat', ph: null, note: '' }] };
    expect(roundTrip('weeks/2026-10-04', week)).toEqual(normWeek(week));
    const sw = { done: { '0:scarecrow': true }, skipped: { 2: true }, extra: [{ id: 'e1', day: 3, n: 'Pigeon' }] };
    expect(roundTrip('stretchweeks/2026-10-04', sw)).toEqual(sw);
  });

  it('a week keeps a superset exercise moved to another day, sets and weight included', () => {
    const split = [{ id: 'S-1m', from: 'A-d1s2', rest: 'S-1r', k: 0, day: 3, item: { ex: 'squat', ph: 'hyp', w: 22.5, rx: '3×10' } }];
    const week = { prog: 'A', done: { 'S-1m': true }, skipped: {}, moved: {}, ph: {}, warm: {}, split };
    expect(roundTrip('weeks/2026-10-04', week)).toEqual(normWeek(week));
    expect((roundTrip('weeks/2026-10-04', week) as { split: unknown }).split).toEqual(split);
  });

  it('programs: the body without its key, padded to seven days', () => {
    const body = (({ key: _k, ...b }) => b)(structuredClone(BUILTIN.A));
    expect(roundTrip('programs/A', structuredClone(BUILTIN.A))).toEqual(body);
    expect((roundTrip('programs/B', { days: structuredClone(BUILTIN.B.days).slice(0, 6) }) as { days: unknown[] }).days).toHaveLength(7);
  });

  it('body weight, one entry per week, sorted by week', () => {
    const doc = { entries: [{ wk: '2026-10-11', d: '2026-10-12', w: 181.2 }, { wk: '2026-10-04', d: '2026-10-07', w: 180.5 }] };
    expect(roundTrip('body/main', doc)).toEqual({ schema: 1, entries: normBody(doc.entries).sort((a, b) => a.wk.localeCompare(b.wk)) });
  });

  it('the library, oldest saved first, programs padded', () => {
    const items = [
      { id: 'v2', name: 'Bulk', at: '2026-10-06T10:00:00Z', prog: structuredClone(BUILTIN.B) },
      { id: 'v1', name: 'Cut', from: 'A', at: '2026-10-05T10:00:00Z', auto: true, prog: structuredClone(BUILTIN.A) },
    ];
    const back = roundTrip('library/main', { items }) as { items: { id: string }[] };
    expect(back.items.map(i => i.id)).toEqual(['v1', 'v2']);
    expect(back.items[0]).toEqual(normLibrary(items).find(i => i.id === 'v1'));
  });

  it('experiments keep their order', () => {
    const items = [{ id: 'x2', ex: 'bench', ph: 'hyp', note: '' }, { id: 'x1', ex: 'squat', ph: null, note: 'try' }];
    expect(roundTrip('experiments/main', { items })).toEqual({ schema: 1, items });
  });

  it('stretches and stretch experiments keep their order, in one document', () => {
    const doc = { items: [{ id: 's2', n: 'Reach', group: 'Standing', tier: 'secondary' }, { id: 's1', n: 'Scarecrow', group: 'Bands', tier: 'primary', url: 'https://youtu.be/x' }], experiments: [{ id: 'e1', n: 'Pigeon' }] };
    expect(roundTrip('stretches/main', doc)).toEqual(doc);
  });

  it('stretches keep their picked days, and a try card keeps its moved-from-Library tag, through a sync round trip', () => {
    const doc = { items: [{ id: 'a', n: 'Reach', group: 'Standing', tier: 'primary', days: [1, 3, 5] }], experiments: [{ id: 'e1', n: 'Pigeon', group: 'Hips', fromLibrary: true }] };
    expect(roundTrip('stretches/main', doc)).toEqual(doc);
  });

  it('stretches keep their progression steps, links and current step through a sync round trip; old string steps come back as objects', () => {
    const steps = [{ n: 'Box Elevated Lowering' }, { n: 'Hand-on-wall', url: 'https://youtu.be/wall' }, { n: 'Barbell' }];
    const doc = { items: [{ id: 'pistol', n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps, step: 2 }], experiments: [] };
    expect(roundTrip('stretches/main', doc)).toEqual(doc);
    const old = { items: [{ ...doc.items[0], steps: ['One', 'Two'] }], experiments: [] };
    expect((roundTrip('stretches/main', old) as typeof old).items[0]).toMatchObject({ steps: [{ n: 'One' }, { n: 'Two' }], step: 2 });
  });

  it('stretches: an emptied routine is an empty document, not "never saved"', () => {
    const m = mirrorOf(desiredRows(kind('stretches/main'), { items: [{ id: 's1', n: 'A', group: 'Other', tier: '' }], experiments: [] }, new Map()));
    const gone = new Map([...m].map(([k, r]) => [k, { ...r, deleted: true, version: 2 }]));
    expect(documentFor(kind('stretches/main'), gone as never)).toEqual({ items: [], experiments: [] });
  });

  it('supplements: days, items and the goal and mode, from three kinds of row', () => {
    const doc = {
      waterGoal: 80, waterMode: 'fixed',
      water: { '2026-10-07': [16, 8], '2026-10-08': [12] }, boost: { '2026-10-07': { hot: true, mins: 45 } },
      items: [{ id: 'zinc', n: 'Zinc', slot: 'night' }, { id: 'creatine', n: 'Creatine', slot: 'morning', dose: '5 g' }],
      taken: { '2026-10-07': { creatine: true } },
    };
    expect(roundTrip('supplements/main', doc)).toEqual(doc);
  });

  it('supplements: a fresh account saving only defaults has no config row', () => {
    const rows = desiredRows(kind('supplements/main'), { waterGoal: 64, waterMode: 'weight', water: {}, boost: {}, items: [], taken: {} }, new Map());
    expect(rows).toEqual([]);
  });

  it('config: round-trips, and the water goal and mode stay out of it', () => {
    const cfg = { mode: 2, m2Even: 'B', rest: 90, rm: { bench: 225 }, pct: { strength: 85, iso: 75, hyp: 70, exp: 45 }, ex: {} };
    expect(roundTrip('config/main', { ...cfg, backup: { repo: 'me/x', branch: 'main', hashes: {} } })).toMatchObject(cfg);
    expect(roundTrip('config/main', { ...cfg, backup: { repo: 'me/x' } })).not.toHaveProperty('backup');
    const withWater = mirrorOf([{ table: 'config', key: 'config', config: { mode: 1, waterGoal: 90, waterMode: 'fixed' } }]);
    expect(documentFor(kind('config/main'), withWater)).toEqual({ mode: 1 });
    // saving the config document keeps the server's water settings
    expect(desiredRows(kind('config/main'), { mode: 3 }, withWater)).toEqual([{ table: 'config', key: 'config', config: { mode: 3, waterGoal: 90, waterMode: 'fixed' } }]);
  });

  it('nothing in the mirror means no document', () => {
    for (const p of ['logs/squat', 'weeks/2026-10-04', 'stretchweeks/2026-10-04', 'programs/A', 'body/main', 'library/main', 'experiments/main', 'stretches/main', 'supplements/main', 'config/main']) {
      expect(documentFor(kind(p), new Map()), p).toBeNull();
    }
  });

  it('a deleted week or program has no document', () => {
    const w = new Map([[`weeks|2026-10-04`, asRow({ table: 'weeks', key: '2026-10-04', week: normWeek(null) }, { deleted: true, version: 2 })]]);
    expect(documentFor(kind('weeks/2026-10-04'), w)).toBeNull();
  });
});

describe('scope and affected paths', () => {
  it('a path owns only its own rows; the config row belongs to neither config nor supplements', () => {
    const m = mirrorOf([
      { table: 'log_entries', key: 'a', exerciseId: 'squat', entry: { d: '2026-10-05', id: 'a' } },
      { table: 'log_entries', key: 'b', exerciseId: 'bench', entry: { d: '2026-10-05', id: 'b' } },
      { table: 'config', key: 'config', config: {} },
    ]);
    expect(scopeRows(kind('logs/squat'), m).map(r => r.key)).toEqual(['a']);
    expect(scopeRows(kind('config/main'), m)).toEqual([]);
    expect(scopeRows(kind('supplements/main'), m)).toEqual([]);
  });

  it('pathsOf names the documents a row feeds', () => {
    const r = (row: Parameters<typeof asRow>[0]) => pathsOf(asRow(row));
    expect(r({ table: 'log_entries', key: 'a', exerciseId: 'squat', entry: { d: '2026-10-05' } })).toEqual(['logs/squat']);
    expect(r({ table: 'config', key: 'config', config: {} })).toEqual(['config/main', 'supplements/main']);
    expect(r({ table: 'list_items', key: 'experiment/x', list: 'experiment', position: 0, item: { id: 'x', ex: 'squat', ph: null, note: '' } })).toEqual(['experiments/main']);
    expect(r({ table: 'list_items', key: 'stretch_experiment/x', list: 'stretch_experiment', position: 0, item: { id: 'x', n: 'X' } })).toEqual(['stretches/main']);
    expect(r({ table: 'list_items', key: 'supplement_item/x', list: 'supplement_item', position: 0, item: { id: 'x', n: 'X', slot: '' } })).toEqual(['supplements/main']);
    expect(r({ table: 'supplement_days', key: '2026-10-07', day: '2026-10-07', record: { water: [], boost: null, taken: {} } })).toEqual(['supplements/main']);
    expect(r({ table: 'stretch_weeks', key: '2026-10-04', week: { done: {}, skipped: {}, extra: [] } })).toEqual(['stretchweeks/2026-10-04']);
  });
});

// ADR 039: the grocery list. The catalogue is grocery_item and grocery_store list rows; a month is one grocery_months row.
describe('the grocery list', () => {
  const g = {
    stores: ['Veg market', 'Costco'],
    items: [
      { id: 'kale', n: 'Kale', store: 'Veg market', qty: 2, cents: 250, every: true, out: false },
      { id: 'saffron', n: 'Saffron', store: 'Costco', qty: 1, cents: null, every: false, out: true },
      { id: 'salt', n: 'Salt', store: '', qty: 1, cents: null, every: false, out: false },
    ],
  };
  const month = { lines: { kale: { got: true, qty: 2, cents: 250 } }, pulled: ['salt'] };

  it('the catalogue is one row per store and per item, in order, and comes back as it went', () => {
    const rows = desiredRows(kind('grocery/main'), g, new Map());
    expect(rows.map(r => [r.key, r.table === 'list_items' && r.position])).toEqual([
      ['grocery_store/Veg market', 0], ['grocery_store/Costco', 1], ['grocery_item/kale', 0], ['grocery_item/saffron', 1], ['grocery_item/salt', 2],
    ]);
    expect(rows[0]).toMatchObject({ list: 'grocery_store', item: { id: 'Veg market', n: 'Veg market' } });
    expect(documentFor(kind('grocery/main'), mirrorOf(rows))).toEqual(g);
  });

  it('cleans the catalogue as the app reads it: a store an item names becomes a row, an old `once` item is When out', () => {
    const rows = desiredRows(kind('grocery/main'), { stores: [], items: [{ id: 'rice', n: 'Rice', store: 'Aldi', qty: 1, cents: null, once: true }] }, new Map());
    expect(rows.map(r => r.key)).toEqual(['grocery_store/Aldi', 'grocery_item/rice']);
    expect(rows[1]).toMatchObject({ item: { every: false, out: false } });
  });

  it('a catalogue with no rows has no document; one whose rows were all deleted is the empty list', () => {
    expect(documentFor(kind('grocery/main'), new Map())).toBeNull();
    const gone = new Map([...mirrorOf(desiredRows(kind('grocery/main'), g, new Map()))].map(([id, r]) => [id, { ...r, deleted: true }]));
    expect(documentFor(kind('grocery/main'), gone)).toEqual({ stores: [], items: [] });
  });

  it('a month is one row keyed by the month; an empty month is no row', () => {
    const rows = desiredRows(kind('grocery/2026-10'), month, new Map());
    expect(rows).toEqual([{ table: 'grocery_months', key: '2026-10', record: month }]);
    expect(documentFor(kind('grocery/2026-10'), mirrorOf(rows))).toEqual(month);
    expect(documentFor(kind('grocery/2026-11'), mirrorOf(rows))).toBeNull();
    expect(desiredRows(kind('grocery/2026-10'), { lines: {}, pulled: [] }, new Map())).toEqual([]);
  });

  it('scopes and paths: the catalogue owns only its two lists, a month only its row', () => {
    const m = mirrorOf([...desiredRows(kind('grocery/main'), g, new Map()), ...desiredRows(kind('grocery/2026-10'), month, new Map()), ...desiredRows(kind('supplements/main'), { items: [{ id: 'zinc', n: 'Zinc' }] }, new Map())]);
    expect(scopeRows(kind('grocery/main'), m)).toHaveLength(5);
    expect(scopeRows(kind('grocery/2026-10'), m).map(r => r.key)).toEqual(['2026-10']);
    expect(scopeRows(kind('supplements/main'), m).map(r => r.key)).toEqual(['supplement_item/zinc']);
    const paths = [...m.values()].flatMap(pathsOf);
    expect([...new Set(paths)].sort()).toEqual(['grocery/2026-10', 'grocery/main', 'supplements/main']);
  });
});

describe('diet/main (the food log)', () => {
  const e = (id: string, d: string) => ({ id, d, n: 'Rice', kcal: 200, p: 4 });
  const positions = (items: unknown[]) => new Map(desiredRows(kind('diet/main'), { items }, mirrorOf([])).flatMap(r => (r.table === 'list_items' ? [[r.key, r.position] as [string, number]] : [])));
  it('is a synced path', () => { expect(kind('diet/main')).toEqual({ kind: 'diet' }); });
  it('keeps the meal s on an entry through the row map, and drops one that is not a meal', () => {
    const rows = (items: unknown[]) => desiredRows(kind('diet/main'), { items }, mirrorOf([])).flatMap(r => (r.table === 'list_items' && r.list === 'diet_entry' ? [r.item] : []));
    expect(rows([{ ...e('a', '2026-10-27'), s: 'lunch' }])).toEqual([{ ...e('a', '2026-10-27'), s: 'lunch' }]);
    expect(rows([{ ...e('a', '2026-10-27'), s: 'brunch' }])).toEqual([e('a', '2026-10-27')]);
  });
  it('positions an entry by its day, so deleting one never moves the others', () => {
    const all = [e('a', '2026-10-27'), e('b', '2026-10-28'), e('c', '2026-10-29')];
    const before = positions(all);
    const after = positions([all[0], all[2]]);
    expect(after.get('diet_entry/a')).toBe(before.get('diet_entry/a'));
    expect(after.get('diet_entry/c')).toBe(before.get('diet_entry/c'));
    expect(before.get('diet_entry/b')).toBe(before.get('diet_entry/a')! + 1);
  });
  it('gives entries of one day the same position', () => {
    expect(new Set(positions([e('a', '2026-10-29'), e('b', '2026-10-29')]).values()).size).toBe(1);
  });
});
