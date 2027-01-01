import { readFileSync } from 'node:fs';
import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from './db/connection.ts';
import type { DB } from './db/types.ts';
import { cfgFrom, type AssistantData } from '../src/shared/assistantFacts.ts';
import { loadDietData, loadGroceryHistory, loadShopping, PLAN_TOOL, runPlanTool, capResult, FIND_FOODS_TOOL, loadAssistantConfig, loadAssistantData, loadSavedFoods, NUTRITION_TOOLS, PROPOSE_MEAL_TOOL, PROPOSE_RECIPE_TOOL, PROPOSE_WEEK_TOOL, runNutritionTool, runTool, SEARCH_TOOL, TABLES_READ, TOOL_NAMES, TOOLS } from './assistantTools.ts';
import { startTestDatabase } from './test/postgres.ts';
import type { Recipe } from '../src/types.ts';

// The privacy line of the assistant (ADR 162): every tool reads, none writes, none reads outside the three workout tables, and the rows come from the caller only.
const data: AssistantData = { cfg: cfgFrom({}), programs: {}, logs: { legext: [{ d: '2026-12-01', ph: 'strength', w: 100, r: 5, s: 4 }] }, today: '2026-12-20' };

describe('the tool list', () => {
  it('is exactly the read-only tools, each named get_ or list_, with no write, delete, save or user id', () => {
    expect(TOOL_NAMES).toEqual(['get_program', 'compare_programs', 'list_exercises', 'get_exercise_history', 'get_stalled_exercises', 'get_weekly_sets_by_muscle', 'get_recent_personal_bests', 'get_training_frequency']);
    for (const t of TOOLS) {
      expect(t.name).toMatch(/^(get|list|compare)_/);
      expect(JSON.stringify(t.input_schema)).not.toMatch(/user|email|account/i);
    }
  });
  it('reads only the program, the settings, the log, the public exercise catalog, the saved foods, (for a nutrition question) the diet log and the weights and (for a plan question) the Shopping list: no supplement table', () => {
    expect([...TABLES_READ]).toEqual(['config', 'programs', 'library_items', 'log_entries', 'catalog_items', 'list_items', 'body_entries', 'grocery_months']);
    for (const t of TOOLS) expect(`${t.name} ${t.description}`).not.toMatch(/recipe|food|meal|nutrition|grocery|supplement/i);
  });
});

describe('the two meal tools (brief meal-assistant-draft, ADR 196)', () => {
  const source = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  it('take no user id; a lookup takes only name words, a draft only ids and amounts, a name, a meal, a day and names not saved', () => {
    expect(Object.keys((FIND_FOODS_TOOL.input_schema as { properties: object }).properties)).toEqual(['words']);
    expect(Object.keys((PROPOSE_MEAL_TOOL.input_schema as { properties: object }).properties)).toEqual(['items', 'name', 'slot', 'day', 'notSaved']);
    for (const t of [FIND_FOODS_TOOL, PROPOSE_MEAL_TOOL]) expect(JSON.stringify(t.input_schema)).not.toMatch(/user|email|account|kcal|calorie|protein/i);
    expect(TOOL_NAMES).not.toContain('find_saved_foods'); // the data tools stay the workout list; these two run inside assistant.ts like the catalog search and the draft
  });
  it('are named and read in one place: the foods come only through loadSavedFoods, from list_items rows of one list, and no write or food-log table appears', () => {
    expect(source('./assistantTools.ts')).toMatch(/selectFrom\('list_items'\)\.select\(\['data'\]\)\.where\('user_id', '=', userId\)\.where\('list', '=', 'recipe'\)/);
    for (const f of ['./assistant.ts', './assistantTools.ts']) expect(source(f), f).not.toMatch(/insertInto|updateTable|deleteFrom|from diet|selectFrom\('(?!config|programs|library_items|log_entries|list_items|body_entries|grocery_months)/);
    expect(source('./assistant.ts')).not.toContain('diet_entry'); // the diet log is read in one place only (loadDietData)
  });
});

describe('the exercise catalog is the one shared table the assistant reads (ADR 176)', () => {
  const source = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  it('is read only through the three functions in server/catalog.ts, never by the assistant files themselves', () => {
    for (const f of ['./assistant.ts', './assistantTools.ts', './assistantDraft.ts', './claudeApi.ts']) expect(source(f), f).not.toMatch(/selectFrom\(['"]catalog_items['"]\)|from catalog_items|catalog_items\./);
    const catalog = source('./catalog.ts');
    for (const fn of ['searchExercises', 'readCatalogExercises', 'findCatalogExercisesByKey']) expect(catalog).toContain(`export async function ${fn}(`);
    // Each reads exercise rows and selects only the id, name and data columns (never instructions, a user id or another kind).
    const section = catalog.slice(catalog.indexOf("// The assistant's exercise lookups"));
    expect([...section.matchAll(/\.select\(\[([^\]]*)\]\)/g)].map(m => m[1])).toEqual(["'id', 'name', 'data'", "'id', 'name', 'data'", "'id', 'name', 'data'"]);
    expect([...section.matchAll(/where\('kind', '=', '(\w+)'\)/g)].map(m => m[1])).toEqual(['exercise', 'exercise', 'exercise']);
  });
  it('has a search tool that takes no user id, only name words, an equipment and a muscle from fixed lists', () => {
    expect(Object.keys((SEARCH_TOOL.input_schema as { properties: object }).properties)).toEqual(['q', 'equipment', 'muscle']);
    expect(JSON.stringify(SEARCH_TOOL.input_schema)).not.toMatch(/user|email|account/i);
    expect(runTool('search_exercise_catalog', { q: 'pull up' }, data)).toMatchObject({ ok: false }); // it is not a read tool: assistant.ts runs it, runTool does not know it
  });
});

describe('runTool', () => {
  it('refuses a tool that does not exist and an exercise id the person does not have', () => {
    expect(runTool('delete_everything', {}, data)).toMatchObject({ ok: false });
    expect(runTool('get_exercise_history', { exercise_id: 'someone-elses' }, data)).toMatchObject({ ok: false });
    expect(runTool('get_exercise_history', {}, data)).toMatchObject({ ok: false });
    expect(runTool('get_exercise_history', { exercise_id: 'legext' }, data)).toMatchObject({ ok: true });
  });
  it('ignores a user id passed as an argument', () => {
    const r = runTool('get_program', { user_id: '2' }, data);
    expect(r.ok).toBe(true);
  });
  it('cuts a result that is too large', () => {
    const big = capResult({ rows: 'x'.repeat(500) }, 300);
    expect(big.length).toBeLessThanOrEqual(300);
    expect(JSON.parse(big)).toMatchObject({ truncated: true });
  });
});

describe('the program tools through runTool', () => {
  const withLibrary: AssistantData = { ...data, programs: { A: { key: 'A', days: [{ title: 'Legs', slots: [{ id: 's', items: [{ ex: 'legext', ph: 'strength', w: 100 }] }] }] } }, library: [{ id: 'v1', name: 'Plan 2027', at: '2026-12-01', prog: { days: [{ title: 'Legs', slots: [{ id: 't', items: [{ ex: 'legext', ph: 'hyp', w: null }, { ex: 'curl', ph: 'hyp', w: null }] }] }] } }] };
  it('get_program lists every program without a key and reads one with its key', () => {
    const list = runTool('get_program', {}, withLibrary);
    expect(list.ok).toBe(true);
    expect(JSON.parse(list.text).programs.map((p: { key: string }) => p.key)).toEqual(['A', 'v1']);
    expect(JSON.parse(runTool('get_program', { key: 'v1' }, withLibrary).text)).toMatchObject({ name: 'Plan 2027', exerciseCount: 2 });
    expect(runTool('get_program', { key: 'nope' }, withLibrary)).toMatchObject({ ok: false });
  });
  it('compare_programs returns the difference, and refuses a missing, unknown or repeated key', () => {
    const r = runTool('compare_programs', { first: 'A', second: 'v1' }, withLibrary);
    expect(r.ok).toBe(true);
    expect(JSON.parse(r.text).counts).toMatchObject({ onlyInSecond: 1, changed: 1, exerciseCountDifference: 1 });
    expect(runTool('compare_programs', { first: 'A' }, withLibrary)).toMatchObject({ ok: false });
    expect(runTool('compare_programs', { first: 'A', second: 'A' }, withLibrary)).toMatchObject({ ok: false });
  });
  it('declares the new tool with only the two keys', () => {
    expect(Object.keys((TOOLS.find(t => t.name === 'compare_programs')!.input_schema as { properties: object }).properties)).toEqual(['first', 'second']);
  });
});

describe('loadAssistantData reads the caller\'s own rows only', () => {
  let owner: Kysely<DB>;
  let app: Kysely<DB>;
  let stop: () => Promise<void>;
  let a = '';
  let b = '';
  beforeAll(async () => {
    let appUrl: string;
    ({ db: owner, stop, appUrl } = await startTestDatabase());
    app = createDb(appUrl); // the restricted role the API runs as, so row-level security is really in force
    a = String((await sql<{ id: string }>`insert into users (auth_user_id) values ('assistant-a') returning id`.execute(owner)).rows[0]!.id);
    b = String((await sql<{ id: string }>`insert into users (auth_user_id) values ('assistant-b') returning id`.execute(owner)).rows[0]!.id);
    await owner.insertInto('log_entries').values([
      { user_id: a, seq: 1, client_id: 'a1', exercise_id: 'legext', d: '2026-12-01', phase: 'strength', weight_lb: 100, sets_count: 4, reps: 6, note: 'a private note' },
      { user_id: a, seq: 2, client_id: 'a2', exercise_id: 'legext', d: '2026-12-08', phase: 'strength', weight_lb: 105, sets_count: 4, reps: 6, deleted_at: new Date() },
      { user_id: b, seq: 3, client_id: 'b1', exercise_id: 'bench-of-b', d: '2026-12-02', phase: 'strength', weight_lb: 200, sets_count: 3, reps: 5 },
    ]).execute();
    await owner.insertInto('programs').values([{ user_id: a, seq: 4, key: 'A', data: JSON.stringify({ days: [{ title: 'A day', slots: [] }] }) }, { user_id: b, seq: 5, key: 'A', data: JSON.stringify({ days: [{ title: 'B day', slots: [] }] }) }]).execute();
    const item = (id: string, name: string) => JSON.stringify({ id, name, at: '2026-12-01', prog: { days: [{ title: 'D', slots: [{ id: 's1', items: [{ ex: 'legext', ph: 'strength', w: 100 }] }] }, ...Array.from({ length: 6 }, (_, i) => ({ title: `Rest ${i}`, slots: [] }))] } }); // a saved program always has six or seven days
    await owner.insertInto('library_items').values([
      { user_id: a, seq: 6, client_id: 'v-a', data: item('v-a', 'Plan 2027') },
      { user_id: a, seq: 7, client_id: 'v-gone', data: item('v-gone', 'Deleted'), deleted_at: new Date() },
      { user_id: a, seq: 9, client_id: 'v-short', data: JSON.stringify({ id: 'v-short', name: 'Too short', at: '2026-12-02', prog: { days: [{ title: 'D', slots: [] }] } }) },
      { user_id: b, seq: 8, client_id: 'v-b', data: item('v-b', 'B only') },
    ]).execute();
  }, 120_000);
  afterAll(async () => { await app.destroy(); await stop?.(); });

  it('returns this person\'s log and program, without a deleted row, another person\'s rows or a note', async () => {
    const d = await loadAssistantData(app, a, '2026-12-20');
    expect(Object.keys(d.logs)).toEqual(['legext']);
    expect(d.logs.legext).toHaveLength(1);
    expect(d.logs.legext![0]).toMatchObject({ d: '2026-12-01', ph: 'strength', w: 100, s: 4, r: 6 });
    expect(JSON.stringify(d)).not.toContain('private');
    expect(d.programs.A?.days[0]?.title).toBe('A day');
    expect((d.library ?? []).map(l => l.name)).toEqual(['Plan 2027']);
    expect(d.libraryUnreadable).toBe(1); // the one-day program is dropped by the app's own check and counted; a saved program, not a deleted one or another person's
    const other = await loadAssistantData(app, b, '2026-12-20');
    expect(Object.keys(other.logs)).toEqual(['bench-of-b']);
    expect(other.programs.A?.days[0]?.title).toBe('B day');
  });
  it('loadSavedFoods returns this person\'s saved foods only: not a deleted one, another list\'s row or another person\'s', async () => {
    const food = (id: string, n: string) => JSON.stringify({ id, n, cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 100, p: 5 });
    await owner.insertInto('list_items').values([
      { user_id: a, seq: 20, client_id: 'milk', list: 'recipe', position: 0, data: food('milk', 'Whole milk') },
      { user_id: a, seq: 21, client_id: 'bad', list: 'recipe', position: 1, data: JSON.stringify({ nonsense: true }) },
      { user_id: a, seq: 22, client_id: 'old', list: 'recipe', position: 2, data: food('old', 'Old food'), deleted_at: new Date() },
      { user_id: a, seq: 23, client_id: 'g1', list: 'grocery_item', position: 0, data: JSON.stringify({ id: 'g1', n: 'Dish soap' }) },
      { user_id: b, seq: 24, client_id: 'bfood', list: 'recipe', position: 0, data: food('bfood', 'B only food') },
    ]).execute();
    expect((await loadSavedFoods(app, a)).map(r => r.n)).toEqual(['Whole milk']);
    expect((await loadSavedFoods(app, b)).map(r => r.n)).toEqual(['B only food']);
    expect(await loadSavedFoods(app, '999999')).toEqual([]);
  });
  it('loadShopping returns this person\'s grocery items and the asked month only, in order: not a deleted item, another list, another month or another person\'s; and says when the read was cut off', async () => {
    const g = (id: string, n: string) => JSON.stringify({ id, n, store: 's', qty: 1, cents: null, every: false, out: false });
    await owner.insertInto('list_items').values([
      { user_id: a, seq: 50, client_id: 'gi1', list: 'grocery_item', position: 1, data: g('gi1', 'Rice') },
      { user_id: a, seq: 51, client_id: 'gi2', list: 'grocery_item', position: 0, data: g('gi2', 'Chicken') },
      { user_id: a, seq: 52, client_id: 'gi3', list: 'grocery_item', position: 2, data: g('gi3', 'Deleted item'), deleted_at: new Date() },
      { user_id: a, seq: 53, client_id: 'gi4', list: 'recipe', position: 3, data: JSON.stringify({ id: 'gi4', n: 'Not grocery' }) },
      { user_id: a, seq: 54, client_id: 'gi5', list: 'grocery_item', position: 4, data: JSON.stringify({ nonsense: true }) },
      { user_id: b, seq: 55, client_id: 'bgi', list: 'grocery_item', position: 0, data: g('bgi', 'B only item') },
    ]).execute();
    const line = JSON.stringify({ lines: { gi1: { have: true } }, pulled: [] });
    await owner.insertInto('grocery_months').values([
      { user_id: a, seq: 56, month: '2026-12', data: line },
      { user_id: a, seq: 57, month: '2026-11', data: JSON.stringify({ lines: { gi2: { have: true } }, pulled: [] }) },
      { user_id: b, seq: 58, month: '2026-12', data: JSON.stringify({ lines: { bgi: { have: true } }, pulled: [] }) },
    ]).execute();
    const mine = await loadShopping(app, a, '2026-12');
    const names = mine.grocery.items.map(i => i.n); // earlier tests also left a valid grocery row or two for this person
    expect(names).toEqual(expect.arrayContaining(['Chicken', 'Rice']));
    expect(names.indexOf('Chicken')).toBeLessThan(names.indexOf('Rice')); // ordered by position
    for (const x of ['Deleted item', 'Not grocery', 'B only item']) expect(names).not.toContain(x);
    expect(Object.keys(mine.month.lines)).toEqual(['gi1']);
    expect(mine.capped).toBe(false);
    expect((await loadShopping(app, b, '2026-12')).grocery.items.map(i => i.n)).toEqual(['B only item']);
    expect(Object.keys((await loadShopping(app, a, '2027-01')).month.lines)).toEqual([]); // no row for that month
    await owner.insertInto('list_items').values(Array.from({ length: 500 }, (_, k) => ({ user_id: b, seq: 1000 + k, client_id: `cap${k}`, list: 'grocery_item', position: 10 + k, data: g(`cap${k}`, `Item ${k}`) }))).execute(); // b now has 501
    const big = await loadShopping(app, b, '2026-12');
    expect(big.capped).toBe(true);
    expect(big.grocery.items).toHaveLength(500);
    expect(big.grocery.items[0]!.n).toBe('B only item'); // the lowest position is kept, the cut is at the end
  });
  it('loadGroceryHistory reads this person\u2019s stores, a removed one as retired', async () => {
    await owner.insertInto('list_items').values([
      { user_id: a, seq: 70, client_id: 'Aldi', list: 'grocery_store', position: 0, data: JSON.stringify({ id: 'Aldi', n: 'Aldi' }) },
      { user_id: a, seq: 71, client_id: 'Old', list: 'grocery_store', position: 1, data: JSON.stringify({ id: 'Old', n: 'Old', retired: true }) },
      { user_id: b, seq: 72, client_id: 'Bmart', list: 'grocery_store', position: 0, data: JSON.stringify({ id: 'Bmart', n: 'Bmart' }) },
    ]).execute();
    await owner.insertInto('list_items').values([
      { user_id: a, seq: 73, client_id: 'gs1', list: 'grocery_item', position: 90, data: JSON.stringify({ id: 'gs1', n: 'Oats', store: 'aldi', qty: 1 }) },
      { user_id: a, seq: 74, client_id: 'gs2', list: 'grocery_item', position: 91, data: JSON.stringify({ id: 'gs2', n: 'Tea', store: 'Lidl', qty: 1 }) },
    ]).execute();
    const { grocery } = await loadGroceryHistory(app, a);
    expect(grocery.stores).toEqual(expect.arrayContaining(['Aldi', 'Lidl'])); // as the app loads it: an item's unlisted store is a store
    expect(grocery.stores).not.toContain('aldi');
    expect(grocery.retired).toEqual(['Old']);
    expect(grocery.items.filter(i => i.id === 'gs1' || i.id === 'gs2').map(i => i.store)).toEqual(['Aldi', 'Lidl']);
  });
  it('loadGroceryHistory returns this person\'s grocery items and every saved month, never another person\'s', async () => {
    const mine = await loadGroceryHistory(app, a);
    expect(mine.grocery.items.map(i => i.n)).toEqual(expect.arrayContaining(['Chicken', 'Rice']));
    expect(mine.grocery.items.map(i => i.n)).not.toContain('B only item');
    expect(Object.keys(mine.months).sort()).toEqual(['2026-11', '2026-12']);
    expect(Object.keys(mine.months['2026-12']!.lines)).toEqual(['gi1']);
  });
  it('loadAssistantConfig reads the settings alone: the same settings as the full read, and no program, library or log', async () => {
    const cfgOnly = await loadAssistantConfig(app, a, '2026-12-20');
    const full = await loadAssistantData(app, a, '2026-12-20');
    expect(cfgOnly.cfg).toEqual(full.cfg);
    expect(cfgOnly).toMatchObject({ programs: {}, logs: {}, today: '2026-12-20' });
    expect(cfgOnly.library).toBeUndefined();
    expect(Object.keys(full.logs).length).toBeGreaterThan(0); // the full read does carry the log
  });
  it('loadDietData returns this person\'s diet entries and latest weights only: not a deleted row, another list or another person\'s', async () => {
    const e = (id: string, d: string, n: string) => JSON.stringify({ id, d, n, kcal: 300, p: 20 });
    await owner.insertInto('list_items').values([
      { user_id: a, seq: 30, client_id: 'de1', list: 'diet_entry', position: 0, data: e('de1', '2026-12-20', 'A lunch') },
      { user_id: a, seq: 31, client_id: 'de2', list: 'diet_entry', position: 1, data: e('de2', '2026-12-19', 'Deleted'), deleted_at: new Date() },
      { user_id: a, seq: 32, client_id: 'de3', list: 'diet_entry', position: 2, data: JSON.stringify({ nonsense: true }) },
      { user_id: a, seq: 33, client_id: 'g2', list: 'grocery_item', position: 0, data: JSON.stringify({ id: 'g2', n: 'Soap' }) },
      { user_id: b, seq: 34, client_id: 'be1', list: 'diet_entry', position: 0, data: e('be1', '2026-12-20', 'B lunch') },
    ]).execute();
    await owner.insertInto('body_entries').values([
      { user_id: a, seq: 35, wk: '2026-12-14', d: '2026-12-15', weight_lb: 190 },
      { user_id: b, seq: 36, wk: '2026-12-14', d: '2026-12-15', weight_lb: 250 },
    ]).execute();
    const mine = await loadDietData(app, a);
    expect(mine.entries.map(x => x.n)).toEqual(['A lunch']);
    expect(mine.body).toEqual([{ wk: '2026-12-14', d: '2026-12-15', w: 190 }]);
    expect((await loadDietData(app, b)).entries.map(x => x.n)).toEqual(['B lunch']);
    expect(await loadDietData(app, '999999')).toEqual({ entries: [], body: [] });
  });
  it('reads nothing for a person with no rows', async () => {
    const d = await loadAssistantData(app, '999999', '2026-12-20');
    expect(d.logs).toEqual({});
    expect(d.programs).toEqual({});
    expect(d.library).toEqual([]);
    expect(d.libraryUnreadable).toBe(0);
  });
});

describe('the three nutrition tools (brief assistant-nutrition-read, ADR 198)', () => {
  const source = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  it('are read-only, take no user id, and are not in the workout tool list', () => {
    expect(NUTRITION_TOOLS.map(t => t.name)).toEqual(['get_nutrition_day', 'get_nutrition_week', 'foods_for_remaining']);
    for (const t of NUTRITION_TOOLS) {
      expect(t.name).toMatch(/^(get|foods)_/);
      expect(JSON.stringify(t.input_schema)).not.toMatch(/user|email|account|kcal|protein/i);
    }
    expect(Object.keys((NUTRITION_TOOLS[0]!.input_schema as { properties: object }).properties)).toEqual(['day']);
    expect(Object.keys((NUTRITION_TOOLS[2]!.input_schema as { properties: object }).properties)).toEqual(['day', 'slot']);
    for (const t of NUTRITION_TOOLS) expect(TOOL_NAMES).not.toContain(t.name);
  });
  it('read the diet log in one place: own rows, an explicit user filter, inside the person\'s own transaction', () => {
    const src = source('./assistantTools.ts');
    expect(src).toMatch(/selectFrom\('list_items'\)\.select\(\['data'\]\)\.where\('user_id', '=', userId\)\.where\('list', '=', 'diet_entry'\)\.where\('deleted_at', 'is', null\)/);
    expect(src).toMatch(/selectFrom\('body_entries'\)\.select\(\['wk', 'd', 'weight_lb'\]\)\.where\('user_id', '=', userId\)/);
    expect(src).toMatch(/loadDietData[\s\S]{0,200}inUserTransaction\(db, userId/);
  });
  it('answer from the data given: a day, a week and a ranked list, and refuse an unknown name', () => {
    const d: AssistantData = { cfg: cfgFrom({ diet: { kcal: 2000, protein: 150 } }), programs: {}, logs: {}, today: '2026-12-20', diet: { entries: [{ id: 'a', d: '2026-12-20', n: 'Secret', kcal: 500, p: 40 }], body: [] } };
    const food: Recipe = { id: 'y', n: 'Yogurt', cat: 'ready', uses: ['meal'], ing: [], steps: [], kcal: 100, p: 20 };
    const day = runNutritionTool('get_nutrition_day', {}, d, [food]);
    expect(JSON.parse(day.text)).toMatchObject({ eaten: { kcal: 500, protein: 40 }, left: { kcal: 1500, protein: 110 } });
    expect(day.text).not.toContain('Secret');
    expect(JSON.parse(runNutritionTool('get_nutrition_week', { weeks: 2 }, d, [food]).text).days).toHaveLength(14);
    const rest = runNutritionTool('foods_for_remaining', {}, d, [food]);
    expect(rest.shown).toEqual(['y']);
    expect(JSON.parse(rest.text).foods[0]).toEqual({ id: 'y', name: 'Yogurt', unit: 'none (servings)', usualAmount: 1, why: 'a light fit for the calories left' });
    expect(runNutritionTool('get_nutrition_day', { day: 'nope' }, d, [])).toMatchObject({ ok: false });
    expect(runNutritionTool('delete_everything', {}, d, [])).toMatchObject({ ok: false });
  });
});

describe('the plan tool (brief assistant-plan-read, ADR 202)', () => {
  const source = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  it('is a read-only get_ tool that takes only a day count and no user id', () => {
    expect(PLAN_TOOL.name).toMatch(/^get_/);
    expect(Object.keys((PLAN_TOOL.input_schema as { properties: object }).properties)).toEqual(['days']);
    expect(JSON.stringify(PLAN_TOOL.input_schema)).not.toMatch(/user|email|account/i);
    expect(TOOL_NAMES).not.toContain('get_week_plan'); // runs inside assistant.ts like the nutrition tools
  });
  it('reads the Shopping list in one place, own rows only, and writes nothing', () => {
    const src = source('./assistantTools.ts');
    expect(src).toMatch(/selectFrom\('list_items'\)\.select\(\['data'\]\)\.where\('user_id', '=', userId\)\.where\('list', '=', 'grocery_item'\)/);
    expect(src).toMatch(/selectFrom\('grocery_months'\)\.select\(\['data'\]\)\.where\('user_id', '=', userId\)/);
    expect(src).not.toMatch(/insertInto|updateTable|deleteFrom/);
  });
  it('answers from planFacts and sends no id or ingredient amount', () => {
    const d = { cfg: { diet: { plan: { '2026-12-23': [{ k: 'r', id: 'r1', p: true }] } } }, programs: {}, logs: {}, today: '2026-12-23' } as never;
    const r1 = { id: 'r1', n: 'Chicken bowl', cat: 'protein', ing: [{ n: 'chicken breast', amt: '500 g' }], steps: [], kcal: 500, p: 40 } as never;
    const out = runPlanTool({ days: 3 }, d, [r1], { entries: [] }, { grocery: { stores: [], items: [] }, month: { lines: {}, pulled: [] } });
    expect(out.ok).toBe(true);
    const f = JSON.parse(out.text);
    expect(f.days[0]).toMatchObject({ day: '2026-12-23', plannedKcal: 500, plannedProtein: 40 });
    expect(f.toBuy.names).toEqual(['chicken breast']);
    expect(out.text).not.toMatch(/500 g|"id"/);
    expect(typeof loadShopping).toBe('function');
  });
});

describe('the week draft tool (brief assistant-week-draft, ADR 203)', () => {
  it('takes only items of day, meal, id and portion, a name and names not saved; no user id and no number about a food', () => {
    expect(Object.keys((PROPOSE_WEEK_TOOL.input_schema as { properties: object }).properties)).toEqual(['items', 'name', 'notSaved']);
    expect(JSON.stringify(PROPOSE_WEEK_TOOL.input_schema)).not.toMatch(/user|email|account|kcal|calorie|protein/i);
    expect(PROPOSE_WEEK_TOOL.description).toMatch(/writes nothing/);
    // brief recipe-draft, ADR 205: the recipe draft takes a name, servings, ingredient lines, steps and minutes and never a number about the food; it writes nothing
    expect(Object.keys((PROPOSE_RECIPE_TOOL.input_schema as { properties: object }).properties)).toEqual(['name', 'servings', 'category', 'lines', 'unit', 'plural', 'usual', 'steps', 'minutes']);
    const { category: _category, ...fields } = (PROPOSE_RECIPE_TOOL.input_schema as { properties: Record<string, unknown> }).properties; // the category names are "protein" and "carbs": labels, not numbers
    expect(JSON.stringify(fields)).not.toMatch(/user|email|account|kcal|calorie|protein|carb|fat/i);
    expect(PROPOSE_RECIPE_TOOL.description).toMatch(/writes nothing/);
    expect(TOOL_NAMES).not.toContain('propose_recipe');
    expect(TOOL_NAMES).not.toContain('propose_week'); // like the meal tools, it runs inside assistant.ts
  });
});
