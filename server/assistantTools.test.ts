import { readFileSync } from 'node:fs';
import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from './db/connection.ts';
import type { DB } from './db/types.ts';
import { cfgFrom, type AssistantData } from '../src/shared/assistantFacts.ts';
import { capResult, loadAssistantData, runTool, SEARCH_TOOL, TABLES_READ, TOOL_NAMES, TOOLS } from './assistantTools.ts';
import { startTestDatabase } from './test/postgres.ts';

// The privacy line of the assistant (ADR 162): every tool reads, none writes, none reads outside the three workout tables, and the rows come from the caller only.
const data: AssistantData = { cfg: cfgFrom({}), programs: {}, logs: { legext: [{ d: '2026-12-01', ph: 'strength', w: 100, r: 5, s: 4 }] }, today: '2026-12-20' };

describe('the tool list', () => {
  it('is exactly the read-only tools, each named get_ or list_, with no write, delete, save or user id', () => {
    expect(TOOL_NAMES).toEqual(['get_program', 'list_exercises', 'get_exercise_history', 'get_stalled_exercises', 'get_weekly_sets_by_muscle', 'get_recent_personal_bests', 'get_training_frequency']);
    for (const t of TOOLS) {
      expect(t.name).toMatch(/^(get|list)_/);
      expect(JSON.stringify(t.input_schema)).not.toMatch(/user|email|account/i);
    }
  });
  it('reads only the program, the settings, the log and the public exercise catalog: no recipe, food, nutrition or grocery table', () => {
    expect([...TABLES_READ]).toEqual(['config', 'programs', 'log_entries', 'catalog_items']);
    for (const t of TOOLS) expect(`${t.name} ${t.description}`).not.toMatch(/recipe|food|meal|nutrition|grocery|supplement/i);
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
  }, 120_000);
  afterAll(async () => { await app.destroy(); await stop?.(); });

  it('returns this person\'s log and program, without a deleted row, another person\'s rows or a note', async () => {
    const d = await loadAssistantData(app, a, '2026-12-20');
    expect(Object.keys(d.logs)).toEqual(['legext']);
    expect(d.logs.legext).toHaveLength(1);
    expect(d.logs.legext![0]).toMatchObject({ d: '2026-12-01', ph: 'strength', w: 100, s: 4, r: 6 });
    expect(JSON.stringify(d)).not.toContain('private');
    expect(d.programs.A?.days[0]?.title).toBe('A day');
    const other = await loadAssistantData(app, b, '2026-12-20');
    expect(Object.keys(other.logs)).toEqual(['bench-of-b']);
    expect(other.programs.A?.days[0]?.title).toBe('B day');
  });
  it('reads nothing for a person with no rows', async () => {
    const d = await loadAssistantData(app, '999999', '2026-12-20');
    expect(d.logs).toEqual({});
    expect(d.programs).toEqual({});
  });
});
