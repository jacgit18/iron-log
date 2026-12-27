import { describe, expect, it } from 'vitest';
import { cfgFrom } from './assistantFacts.js';
import { catalogAdded, catalogAllowed, DRAFT_LIMITS, DRAFT_SCHEMA, equipmentFilter, exerciseKey, leftText, libraryByName, noneLeft, validateDraft, type AddedExercise, type DraftContext } from './programDraft.js';

// Drafts may use catalog exercises and a few new ones (brief ai-assistant-any-exercise, ADR 176): what reaches a card is only an id the server read, or a clean new exercise.
const cfg = cfgFrom({ ex: { squat: { n: 'Back squat', eq: 'barbell' }, pullup: { n: 'Pull-up', eq: 'bodyweight' } } });
const lib = new Set(['squat', 'pullup']);
const pushpull: AddedExercise = { source: 'catalog', name: 'Farmer\'s Walk', equipment: 'kettlebell', primary: ['forearms'], secondary: ['traps'] };
const catalog = new Map<string, AddedExercise>([['c:fedb:Farmer', pushpull]]);
const allowed = new Set([...lib, 'c:fedb:Farmer']);
const ctx: DraftContext = { catalog, byName: libraryByName(cfg) };
const item = (ex: string, extra: object = {}) => ({ ex, sets: 3, reps: 8, phase: 'strength', ...extra });
const fresh = (name: string, extra: object = {}) => ({ new: { name, equipment: 'other', primary: ['neck'], secondary: [], ...extra }, sets: 3, reps: 10, phase: 'strength' });
const day = (title: string, ...items: object[]) => ({ title, items });
const one = (...items: object[]) => ({ title: 't', days: [day('A', ...items)] });

describe('exerciseKey', () => {
  it('folds case, spacing, punctuation and one trailing s', () => {
    expect(exerciseKey('Pull-ups')).toBe('pullup');
    expect(exerciseKey('pull up')).toBe('pullup');
    expect(exerciseKey('Farmer\'s Walk')).toBe('farmerswalk');
    expect(exerciseKey('Press')).toBe('pres');
    expect(exerciseKey('abs')).toBe('abs'); // too short to drop an s
    expect(exerciseKey('  ')).toBe('');
  });
});

describe('validateDraft with catalog exercises', () => {
  it('keeps a catalog id that is allowed, and lists it (as the server read it) in `added`', () => {
    const c = validateDraft(one(item('c:fedb:Farmer'), item('squat')), allowed, 1, ctx);
    expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['c:fedb:Farmer', 'squat']);
    expect(c.draft!.added).toEqual({ 'c:fedb:Farmer': pushpull }); // a library exercise has no entry
    expect(c.left.unknown).toBe(0);
  });
  it('drops a catalog id that is not in the allowed set, whatever the browser says in `added`', () => {
    const forged = { ...one(item('c:fedb:Ghost'), item('squat')), added: { 'c:fedb:Ghost': { source: 'catalog', name: 'Ghost', equipment: 'other', primary: ['chest'], secondary: [] } } };
    const c = validateDraft(forged, allowed, 1, ctx);
    expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['squat']);
    expect(c.draft!.added).toBeUndefined();
    expect(c.left.unknown).toBe(1);
  });
  it('takes the catalog entry from the context, never from the draft\'s own `added`', () => {
    const lie = { ...one(item('c:fedb:Farmer')), added: { 'c:fedb:Farmer': { source: 'catalog', name: 'Something else', equipment: 'barbell', primary: ['chest'], secondary: [] } } };
    expect(validateDraft(lie, allowed, 1, ctx).draft!.added!['c:fedb:Farmer']).toEqual(pushpull);
  });
  it('catalogAdded and catalogAllowed read name, equipment and muscles from a row', () => {
    const row = { id: 'c:x', name: 'Pallof Press', data: { eq: 'cable' as const, muscles: { p: ['obliques' as const], s: ['deepcore' as const] } } };
    expect(catalogAdded(row)).toEqual({ source: 'catalog', name: 'Pallof Press', equipment: 'cable', primary: ['obliques'], secondary: ['deepcore'] });
    expect(catalogAllowed([row, { id: 'c:y', name: 'Mystery', data: {} }], [])).toEqual([
      { id: 'c:x', name: 'Pallof Press', equipment: 'cable', muscles: ['Obliques', 'Deep core'] },
      { id: 'c:y', name: 'Mystery', equipment: 'other', muscles: [] },
    ]);
    expect(catalogAllowed([row], ['dumbbell'])).toEqual([]); // the ticked equipment filters the catalog too
    expect(equipmentFilter(['dumbbell'])('bodyweight')).toBe(true);
  });
});

describe('validateDraft with new exercises', () => {
  it('keeps a clean new exercise under a `new:` id, with its fixed-list equipment and muscles in `added`', () => {
    const c = validateDraft(one(fresh('Neck bridge', { equipment: 'bodyweight', primary: ['neck', 'bogus', 'neck'], secondary: ['traps', 'neck'] })), allowed, 1, ctx);
    expect(c.draft!.days[0]!.items[0]!.ex).toBe('new:neckbridge');
    expect(c.draft!.added).toEqual({ 'new:neckbridge': { source: 'new', name: 'Neck bridge', equipment: 'bodyweight', primary: ['neck'], secondary: ['traps'] } });
  });
  it('turns an equipment that is not on the list into other, and refuses a name or muscle list it cannot use', () => {
    expect(validateDraft(one(fresh('Odd thing', { equipment: 'laser' })), allowed, 1, ctx).draft!.added!['new:oddthing']!.equipment).toBe('other');
    for (const bad of [fresh('x'), fresh('123'), fresh('   '), fresh('Fine name', { primary: [] }), fresh('Fine name', { primary: ['bogus'] })]) {
      const c = validateDraft({ title: 't', days: [day('A', bad, item('squat'))] }, allowed, 1, ctx);
      expect(c.left.invalid).toBe(1);
      expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['squat']);
    }
  });
  it('turns a new exercise whose name is a library or catalog exercise into that exercise, never a duplicate', () => {
    const byName = new Map([...libraryByName(cfg), [exerciseKey('Farmer\'s Walk'), 'c:fedb:Farmer']]);
    const c = validateDraft(one(fresh('Pull ups'), fresh('farmers walk')), allowed, 1, { catalog, byName });
    expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['pullup', 'c:fedb:Farmer']);
    expect(Object.keys(c.draft!.added!)).toEqual(['c:fedb:Farmer']);
  });
  it('drops one whose name is the person\'s own exercise that the equipment filter rules out, rather than proposing it again', () => {
    const c = validateDraft(one(fresh('Back squat'), item('pullup')), new Set(['pullup']), 1, ctx);
    expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['pullup']);
    expect(c.left.unknown).toBe(1);
  });
  it('counts two spellings of one name as a repeat within a day, and as one new exercise in the program', () => {
    const c = validateDraft({ title: 't', days: [day('A', fresh('Neck bridge'), fresh('neck bridges')), day('B', fresh('Neck-Bridge'))] }, allowed, 2, ctx);
    expect(c.left.repeats).toBe(1);
    expect(c.draft!.days.map(d => d.items.length)).toEqual([1, 1]);
    expect(Object.keys(c.draft!.added!)).toEqual(['new:neckbridge']);
  });
  it('keeps at most 6 different new exercises in a draft and says so', () => {
    const items = Array.from({ length: 8 }, (_, i) => fresh(`Move number ${'abcdefgh'[i]}`));
    const c = validateDraft({ title: 't', days: [day('A', ...items.slice(0, 4)), day('B', ...items.slice(4))] }, allowed, 2, ctx);
    expect(Object.keys(c.draft!.added!)).toHaveLength(DRAFT_LIMITS.maxNew);
    expect(c.left.extraNew).toBe(2);
    expect(c.problems.join(' ')).toContain('More than 6 new exercises');
    expect(leftText({ ...noneLeft(), extraNew: 2 })).toBe('I left out 2 new exercises past the limit of 6.');
  });
  it('re-checks a draft sent back for a revision: a `new:` id needs its `added` entry, and a forged one is unknown', () => {
    const back = { title: 't', days: [day('A', item('new:neckbridge'), item('new:ghost'), item('squat'))], added: { 'new:neckbridge': { source: 'new', name: 'Neck bridge', equipment: 'bodyweight', primary: ['neck'], secondary: [] }, 'new:other': { source: 'catalog', name: 'x', equipment: 'other', primary: ['neck'], secondary: [] } } };
    const c = validateDraft(back, allowed, 1, ctx);
    expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['new:neckbridge', 'squat']);
    expect(c.left.unknown).toBe(1);
    expect(Object.keys(c.draft!.added!)).toEqual(['new:neckbridge']);
  });
  it('turns a catalog exercise named like a library one into the library exercise, so a day never holds both', () => {
    const catPull: AddedExercise = { source: 'catalog', name: 'Pull Up', equipment: 'bodyweight', primary: ['lats'], secondary: [] };
    const c2: DraftContext = { catalog: new Map([...catalog, ['c:fedb:Pull_Up', catPull]]), byName: libraryByName(cfg) };
    const ids = new Set([...allowed, 'c:fedb:Pull_Up']);
    const c = validateDraft(one(item('c:fedb:Pull_Up'), item('pullup'), item('c:fedb:Farmer')), ids, 1, c2);
    expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['pullup', 'c:fedb:Farmer']);
    expect(c.left.repeats).toBe(1);
    expect(Object.keys(c.draft!.added!)).toEqual(['c:fedb:Farmer']);
    // the library exercise is ruled out by the ticked equipment: not used, not added as a duplicate
    const out = validateDraft(one(item('c:fedb:Pull_Up')), new Set(['squat', 'c:fedb:Pull_Up']), 1, c2);
    expect(out.draft).toBeNull();
    expect(out.left.unknown).toBe(1);
  });
  it('does not fold one catalog row into another with the same name (a different variant that fits)', () => {
    const a: AddedExercise = { source: 'catalog', name: 'Curl', equipment: 'barbell', primary: ['biceps'], secondary: [] };
    const b: AddedExercise = { source: 'catalog', name: 'Curl', equipment: 'dumbbell', primary: ['biceps'], secondary: [] };
    const cat = new Map([['c:a', a], ['c:b', b]]);
    const c2: DraftContext = { catalog: cat, byName: new Map([['curl', 'c:a']]) };
    const c = validateDraft(one(item('c:b')), new Set(['c:b']), 1, c2);
    expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['c:b']);
    expect(c.left.unknown).toBe(0);
  });
  it('keeps a new exercise of the draft on screen when the model repeats its id (its reply has no `added` list)', () => {
    const known = new Map<string, AddedExercise>([['new:neckbridge', { source: 'new', name: 'Neck bridge', equipment: 'bodyweight', primary: ['neck'], secondary: [] }]]);
    const c = validateDraft(one(item('new:neckbridge'), item('new:ghost'), item('squat')), allowed, 1, { ...ctx, known });
    expect(c.draft!.days[0]!.items.map(i => i.ex)).toEqual(['new:neckbridge', 'squat']);
    expect(c.draft!.added).toEqual({ 'new:neckbridge': known.get('new:neckbridge') });
    expect(c.left.unknown).toBe(1); // an id the draft on screen did not have is still unknown
  });
  it('drops a new exercise whose equipment the ticked equipment rules out, and keeps bodyweight and ticked ones', () => {
    const mk = (equipment: string) => fresh('Odd press', { equipment, primary: ['neck'] });
    const eq = { ...ctx, equipment: ['dumbbell'] };
    const out = validateDraft(one(mk('barbell')), allowed, 1, eq);
    expect(out.left.unknown).toBe(1);
    expect(out.draft?.days[0]?.items ?? []).toHaveLength(0);
    expect(validateDraft(one(mk('dumbbell')), allowed, 1, eq).left.unknown).toBe(0);
    expect(validateDraft(one(mk('bodyweight')), allowed, 1, eq).left.unknown).toBe(0);
    expect(validateDraft(one(mk('barbell')), allowed, 1, ctx).left.unknown).toBe(0); // no equipment in the context: none applied
  });
  it('does not take an inherited object key (constructor, toString, __proto__) for an equipment or a muscle', () => {
    const c = validateDraft(one(fresh('Odd thing', { equipment: 'constructor', primary: ['toString', 'neck', '__proto__'], secondary: ['hasOwnProperty'] })), allowed, 1, ctx);
    expect(c.draft!.added!['new:oddthing']).toEqual({ source: 'new', name: 'Odd thing', equipment: 'other', primary: ['neck'], secondary: [] });
    expect(validateDraft(one(fresh('Odd thing', { primary: ['toString'] })), allowed, 1, ctx).left.invalid).toBe(1);
  });
  it('lists in `added` only what the kept days use', () => {
    const c = validateDraft({ title: 't', days: [day('A', item('squat')), day('B', fresh('Neck bridge')), day('C', fresh('Gripper'))] }, allowed, 2, ctx);
    expect(Object.keys(c.draft!.added!)).toEqual(['new:neckbridge']); // day C was past the 2 days asked for
  });
  it('an item with neither ex nor new is unknown, and one with a library ex still works with no context at all', () => {
    expect(validateDraft(one({ sets: 3, reps: 8, phase: 'strength' }, item('squat')), allowed, 1).left.unknown).toBe(1);
    expect(validateDraft(one({ new: 'text', sets: 3, reps: 8, phase: 'strength' }, item('squat')), allowed, 1).left.unknown).toBe(1); // a `new` that is not an object
    expect(validateDraft(one(item('squat')), lib, 1).draft!.added).toBeUndefined();
  });
});

describe('the draft schema: reps or seconds cannot be left out', () => {
  const item = (((DRAFT_SCHEMA.properties as any).days.items.properties.items.items) as any); // oxlint-disable-line no-explicit-any
  it('requires reps and seconds (null for the unused one) and makes every number required with the short phase last', () => {
    expect(item.required).toEqual(expect.arrayContaining(['sets', 'reps', 'seconds', 'suggestedLb', 'phase']));
    expect(item.properties.reps.type).toEqual(['integer', 'null']);
    expect(item.properties.seconds.type).toEqual(['integer', 'null']);
    const keys = Object.keys(item.properties);
    expect(keys.slice(keys.indexOf('sets'))).toEqual(['sets', 'reps', 'seconds', 'suggestedLb', 'phase']); // an optional property listed before a required one can be skipped, and an array can stop after one item when an item ends in an optional property (Claude 5.5 and earlier)
    expect(item.required[item.required.length - 1]).toBe(keys[keys.length - 1]); // the last property is required
  });
  it('avoids the constructs the structured-output API refuses (a keyword check, not a call to the API): no anyOf, oneOf, allOf, $ref or numeric constraints, and a type array is only [X, "null"]', () => {
    const text = JSON.stringify(DRAFT_SCHEMA);
    expect(text).not.toMatch(/"(anyOf|oneOf|allOf|not|\$ref|minimum|maximum|multipleOf)"/);
    const arrays = [...text.matchAll(/"type":(\[[^\]]*\])/g)].map(m => JSON.parse(m[1]!) as string[]);
    for (const a of arrays) expect(a.length === 2 && a.includes('null')).toBe(true);
  });
  it('drops a suggestedLb that is null, 0 or over 1000, and keeps one in range', () => {
    const ids = new Set(['squat']);
    const one = (suggestedLb: number | null) => validateDraft({ title: 'x', days: [{ title: 'A', items: [{ ex: 'squat', phase: 'strength', sets: 3, reps: 8, seconds: null, suggestedLb }] }] }, ids, 1).draft?.days[0]?.items[0];
    for (const v of [null, 0, 1001]) expect(one(v)).not.toHaveProperty('suggestedLb');
    expect(one(135)).toMatchObject({ suggestedLb: 135 });
  });
  it('reads a draft sent back for a revision (null-shaped, as the prompt shows it) the same way', () => {
    const ids = new Set(['squat', 'plank']);
    const back = { title: 'x', days: [{ title: 'A', items: [{ ex: 'squat', phase: 'strength', sets: 3, reps: 8, seconds: null, suggestedLb: null }, { ex: 'plank', phase: 'iso', sets: 3, reps: null, seconds: 30, suggestedLb: null }] }] };
    const out = validateDraft(back, ids, 1);
    expect(out.left.invalid).toBe(0);
    expect(out.draft?.days[0]?.items).toEqual([{ ex: 'squat', sets: 3, phase: 'strength', reps: 8 }, { ex: 'plank', sets: 3, phase: 'iso', seconds: 30 }]);
  });
  it('the checks read null as "not used": a hold with reps null is valid; reps and seconds both null, or both numbers, are not', () => {
    const day = (it: object) => ({ title: 'x', days: [{ title: 'A', items: [{ ex: 'squat', phase: 'strength', sets: 3, ...it }] }] });
    const ids = new Set(['squat']);
    expect(validateDraft(day({ reps: null, seconds: 30 }), ids, 1).draft?.days[0]?.items[0]).toMatchObject({ seconds: 30 });
    expect(validateDraft(day({ reps: 8, seconds: null }), ids, 1).draft?.days[0]?.items[0]).toMatchObject({ reps: 8 });
    expect(validateDraft(day({ reps: null, seconds: null }), ids, 1).left.invalid).toBe(1);
    expect(validateDraft(day({ reps: 8, seconds: 30 }), ids, 1).left.invalid).toBe(1);
  });
});

describe('the draft schema', () => {
  it('lets an item give ex or new, with equipment and muscles from fixed lists and no free text beyond the name', () => {
    const item = (((DRAFT_SCHEMA.properties as any).days.items.properties.items.items) as any); // oxlint-disable-line no-explicit-any
    expect(item.required).toEqual(['sets', 'reps', 'seconds', 'suggestedLb', 'phase']);
    expect(item.properties.new.required).toEqual(['name', 'equipment', 'primary']);
    expect(item.properties.new.properties.equipment.enum).toContain('kettlebell');
    expect(item.properties.new.properties.primary.items.enum).toContain('forearms');
    expect(Object.keys(item.properties.new.properties)).toEqual(['name', 'equipment', 'primary', 'secondary']);
  });
});
