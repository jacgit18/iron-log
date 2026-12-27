import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findCatalogExercisesByKey, readCatalogExercises, searchExercises, searchWords } from './catalog.ts';
import { createDb } from './db/connection.ts';
import type { DB } from './db/types.ts';
import { startTestDatabase } from './test/postgres.ts';
import { DRAFT_LIMITS } from '../src/shared/programDraft.ts';

// The assistant's three catalog readers (brief ai-assistant-any-exercise, ADR 176), on a scratch database and as the restricted role the API runs as.
let owner: Kysely<DB>;
let app: Kysely<DB>;
let stop: () => Promise<void>;
let uid = '';
const row = (id: string, name: string, data: object = {}, extra: object = {}) => ({ id, kind: 'exercise', source: 'fedb', license: 'Unlicense', name, data: JSON.stringify({ instructions: ['Long text that must not be returned.'], ...data }), ...extra });

beforeAll(async () => {
  let appUrl: string;
  ({ db: owner, stop, appUrl } = await startTestDatabase());
  app = createDb(appUrl);
  uid = String((await sql<{ id: string }>`insert into users (auth_user_id) values ('catalog-ex') returning id`.execute(owner)).rows[0]!.id);
  await owner.deleteFrom('catalog_items').execute();
  await owner.insertInto('catalog_items').values([
    row('c:fedb:PullUp', 'Pull-Up', { eq: 'bodyweight', muscles: { p: ['lats'], s: ['biceps'] } }),
    row('c:fedb:PullUps', 'Pull-Ups', { eq: 'bodyweight', muscles: { p: ['lats'] } }),
    row('c:fedb:WidePullUp', 'Wide-Grip Pull-Up With A Long Name', { eq: 'bodyweight', muscles: { p: ['lats'] } }),
    row('c:fedb:Press', 'Press', { eq: 'barbell', muscles: { p: ['chest'], s: ['triceps'] } }),
    row('c:fedb:Pallof', 'Pallof Press', { eq: 'cable', muscles: { p: ['obliques'] } }),
    row('c:fedb:Farmer', 'Farmer\'s Walk', { eq: 'kettlebell', muscles: { p: ['forearms', 'traps'] } }),
    row('c:fedb:NoEq', 'Mystery Move', { eq: null }),
    row('c:fedb:Old', 'Pull-Up Retired', { eq: 'bodyweight' }, { retired_at: '2026-10-01T00:00:00Z' }),
    { ...row('c:fedb:Stretch', 'Pull-Up Stretch', { eq: 'bodyweight' }), kind: 'stretch' },
  ]).execute();
}, 120_000);
afterAll(async () => { await app?.destroy(); await stop?.(); });

describe('searchExercises', () => {
  it('finds live exercises by name words in any case and punctuation, phrase first then shorter names, without instructions', async () => {
    const r = await searchExercises(app, uid, { words: searchWords('pull up') });
    expect(r.map(x => x.id)).toEqual(['c:fedb:PullUp', 'c:fedb:PullUps', 'c:fedb:WidePullUp']); // retired and stretch rows are not exercises
    expect(r[0]).toEqual({ id: 'c:fedb:PullUp', name: 'Pull-Up', data: { eq: 'bodyweight', muscles: { p: ['lats'], s: ['biceps'] } } });
    expect(JSON.stringify(r)).not.toContain('instructions');
  });
  it('needs every word, and matches an apostrophe name from words without it', async () => {
    expect((await searchExercises(app, uid, { words: ['pull', 'up', 'pallof'] }))).toEqual([]);
    expect((await searchExercises(app, uid, { words: searchWords('farmers walk') })).map(x => x.id)).toEqual(['c:fedb:Farmer']);
  });
  it('filters by equipment (other includes an exercise with none) and by a main muscle, alone or with words', async () => {
    expect((await searchExercises(app, uid, { words: [], equipment: 'cable' })).map(x => x.id)).toEqual(['c:fedb:Pallof']);
    expect((await searchExercises(app, uid, { words: [], equipment: 'other' })).map(x => x.id)).toEqual(['c:fedb:NoEq']);
    expect((await searchExercises(app, uid, { words: [], muscle: 'forearms' })).map(x => x.id)).toEqual(['c:fedb:Farmer']);
    expect((await searchExercises(app, uid, { words: [], muscle: 'biceps' }))).toEqual([]); // a helping muscle is not a main one
    expect((await searchExercises(app, uid, { words: ['press'], equipment: 'cable' })).map(x => x.id)).toEqual(['c:fedb:Pallof']);
  });
  it('returns nothing for no words and no filter, and treats a % or _ typed as a letter, not a wildcard', async () => {
    expect(await searchExercises(app, uid, { words: [] })).toEqual([]);
    expect(await searchExercises(app, uid, { words: ['%'] })).toEqual([]);
    expect(await searchExercises(app, uid, { words: ['_'] })).toEqual([]);
  });
  it('returns at most DRAFT_LIMITS.searchResults', async () => {
    await owner.insertInto('catalog_items').values(Array.from({ length: 30 }, (_, i) => row(`c:fedb:Many${i}`, `Zzbulk lift ${i}`, { eq: 'machine' }))).execute();
    expect(await searchExercises(app, uid, { words: ['zzbulk'] })).toHaveLength(DRAFT_LIMITS.searchResults);
    await owner.deleteFrom('catalog_items').where('id', 'like', 'c:fedb:Many%').execute();
  });
});

describe('readCatalogExercises', () => {
  it('reads live exercise rows by id and skips an unknown, retired or non-exercise id', async () => {
    const r = await readCatalogExercises(app, uid, ['c:fedb:Farmer', 'c:fedb:Ghost', 'c:fedb:Old', 'c:fedb:Stretch', 'c:fedb:Farmer', 'c:fedb:Pallof']);
    expect(r.map(x => x.id)).toEqual(['c:fedb:Farmer', 'c:fedb:Pallof']);
    expect(r[0]).toEqual({ id: 'c:fedb:Farmer', name: 'Farmer\'s Walk', data: { eq: 'kettlebell', muscles: { p: ['forearms', 'traps'] } } });
  });
  it('answers nothing for no ids, and reads at most DRAFT_LIMITS.catalogIds of a long list', async () => {
    expect(await readCatalogExercises(app, uid, [])).toEqual([]);
    const ids = [...Array.from({ length: DRAFT_LIMITS.catalogIds }, (_, i) => `c:fedb:None${i}`), 'c:fedb:Farmer'];
    expect(await readCatalogExercises(app, uid, ids)).toEqual([]); // the real id was past the limit
  });
  it('gives an exercise with no equipment an empty data object', async () => {
    expect(await readCatalogExercises(app, uid, ['c:fedb:NoEq'])).toEqual([{ id: 'c:fedb:NoEq', name: 'Mystery Move', data: { eq: null } }]);
  });
});

describe('findCatalogExercisesByKey', () => {
  it('finds a live exercise whose folded name is the key, with or without a trailing s, and no longer name', async () => {
    expect((await findCatalogExercisesByKey(app, uid, ['pullup'])).map(x => x.id)).toEqual(['c:fedb:PullUp', 'c:fedb:PullUps']);
    expect((await findCatalogExercisesByKey(app, uid, ['pres', 'farmerswalk'])).map(x => x.id)).toEqual(['c:fedb:Farmer', 'c:fedb:Press']);
  });
  it('skips retired and non-exercise rows, an empty key and an unknown name', async () => {
    expect(await findCatalogExercisesByKey(app, uid, ['pullupretired', 'pullupstretch', '', 'nothinglikeit'])).toEqual([]);
    expect(await findCatalogExercisesByKey(app, uid, [])).toEqual([]);
  });
});
