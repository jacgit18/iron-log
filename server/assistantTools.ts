import type { Kysely } from 'kysely';
import { inUserTransaction } from './auth.ts';
import type { DB } from './db/types.ts';
import { cfgFrom, compareFacts, exerciseHistory, exerciseList, knownIds, programDetail, programList, recentPersonalBests, stalledExercises, trainingFrequency, weeklySetsByMuscle, type AssistantData } from '../src/shared/assistantFacts.ts';
import { EQUIPMENT_KEYS, MUSCLE_KEYS } from '../src/shared/programDraft.ts';
import { MAX_DRAFT_LINES, MAX_FIND_WORDS, MAX_MATCHES, MAX_NOT_SAVED, MEAL_SLOTS } from '../src/shared/mealDraft.ts';
import { normRecipe } from '../src/shared/recipes.ts';
import { normLibrary } from '../src/shared/validate.ts';
import type { LogEntry, LogSet, Program, Recipe } from '../src/types.ts';

// The assistant's tools (brief ai-assistant, ADR 162). Every tool reads, none writes; each reads only the signed-in person's own rows, inside their
// own database transaction (row-level security) and with an explicit user_id filter besides. The model never chooses whose data: no tool takes a user id.
// The tables read are the ones below. `list_items` is read only for the signed-in person's saved foods (rows with `list = 'recipe'`, `loadSavedFoods`, ADR 196) and only to look foods up by name; nothing here reads the food log, the nutrition board or any number about a food.

/** The tables the tools read. A test fails if a tool reads another (the privacy line is this list). `catalog_items` is the shared public exercise list (ADR 176): no personal data, read only by the three
 *  functions in `server/catalog.ts` (`searchExercises`, `readCatalogExercises`, `findCatalogExercisesByKey`), which a test checks. */
export const TABLES_READ = ['config', 'programs', 'library_items', 'log_entries', 'catalog_items', 'list_items'] as const;

/** How far back the log is loaded (days); the tools answer from this window. */
export const LOG_WINDOW_DAYS = 400;
const MAX_LOG_ROWS = 20_000;

/** A tool's result is cut to this many characters (about 30,000 tokens at 3 characters a token), so a message cannot reach Haiku's 100,000-token price cliff. */
export const MAX_RESULT_CHARS = 90_000;

export interface ToolDef { name: string; description: string; input_schema: Record<string, unknown> }
const none = { type: 'object', additionalProperties: false, properties: {} };
const withNumber = (key: string, description: string) => ({ type: 'object', additionalProperties: false, properties: { [key]: { type: 'integer', description } } });

export const TOOLS: ToolDef[] = [
  { name: 'get_program', description: 'The person\'s workout programs: the two rotation programs (A and B) and every saved program in their Program library (for example a program named for a year). With no key it lists each one compactly: key, name, days, exercise counts. With a key from that list it returns that one program in full: each day, its cards and exercises with phase, prescription (sets × reps) and planned weight in lb.', input_schema: { type: 'object', additionalProperties: false, properties: { key: { type: 'string', description: 'A key from the list (A, B or a saved program\'s id). Leave out to list every program.' } } } },
  { name: 'compare_programs', description: 'Compare two programs by their keys from get_program. The differences are worked out by the app: exercises only in one, exercises in both whose day, phase, planned weight or custom sets × reps differ, each day\'s exercise count and the totals. Quote the result; never compare by yourself.', input_schema: { type: 'object', additionalProperties: false, required: ['first', 'second'], properties: { first: { type: 'string', description: 'Key of the first program.' }, second: { type: 'string', description: 'Key of the second program.' } } } },
  { name: 'list_exercises', description: 'The exercises in the person\'s library and log: id, name, equipment, primary and secondary muscles, sessions logged, last logged date, progression step. Use it to find an exercise id.', input_schema: none },
  { name: 'get_exercise_history', description: 'The most recent logged sessions of one exercise, newest first: date, phase, and each set\'s weight (lb), reps or seconds.', input_schema: { type: 'object', additionalProperties: false, required: ['exercise_id'], properties: { exercise_id: { type: 'string', description: 'An id from list_exercises or get_program.' }, limit: { type: 'integer', description: 'How many sessions, 1 to 30 (default 10).' } } } },
  { name: 'get_stalled_exercises', description: 'Lifts the app itself flags as stalled (same rule as the Board). The numbers come from the app, not from you.', input_schema: none },
  { name: 'get_weekly_sets_by_muscle', description: 'Total sets and average sets per week for each muscle over the last N weeks (primary muscle counts every set, secondary half).', input_schema: withNumber('weeks', 'How many weeks back, 1 to 26 (default 4).') },
  { name: 'get_recent_personal_bests', description: 'Sessions in the last N days whose top set beat the exercise\'s earlier best.', input_schema: withNumber('days', 'How many days back, 1 to 365 (default 30).') },
  { name: 'get_training_frequency', description: 'Training days and logged entries for each of the last N weeks, and the average training days a week.', input_schema: withNumber('weeks', 'How many weeks back, 1 to 52 (default 8).') },
];
export const TOOL_NAMES: readonly string[] = TOOLS.map(t => t.name);

/** The one tool that makes something (ADR 163): it only asks the server for a draft to show; nothing is written. It has no run function here: assistant.ts handles it, makes the draft in a separate checked call and sends it to the page as its own event. The model never writes the program. */
/** The one tool that reads the shared exercise catalog (ADR 176). It has no run function here: assistant.ts runs it through the catalog reader, clamps its input and remembers the ids it returned, so a draft may use them (the server re-reads every one). */
export const SEARCH_TOOL: ToolDef = {
  name: 'search_exercise_catalog',
  description: 'Search the public exercise catalog by name words, equipment or main muscle (any of them). Returns up to 20 exercises: id, name, equipment, muscles. Use it before drafting a program when the person asks for movements that are not in their library (for example pull-ups, farmer\'s walks, Pallof presses). An exercise you find can be used in a draft by its id; it is added to their library only if they save the draft.',
  input_schema: { type: 'object', additionalProperties: false, properties: {
    q: { type: 'string', description: 'Words in the exercise name, for example pull up or kettlebell swing. Up to 6 words.' },
    equipment: { type: 'string', enum: [...EQUIPMENT_KEYS], description: 'Only exercises that use this equipment.' },
    muscle: { type: 'string', enum: [...MUSCLE_KEYS], description: 'Only exercises whose main muscles include this one.' },
  } },
};

export const DRAFT_TOOL: ToolDef = {
  name: 'draft_program',
  description: 'Draft a new workout program for the person to look at, made of exercises in their own library, exercises you found with search_exercise_catalog, and (only when neither has what the request needs) a few new exercises the draft proposes. Call it when they ask for a program, a split or a plan, ask for a change to the draft already shown, or ask to change their Program A or B (give base). The draft is shown to them as a card; you never see its exercises, so write one short sentence after it and do not list or describe the program. Ask first if the goal or days a week are missing.',
  input_schema: { type: 'object', additionalProperties: false, required: ['goal', 'daysPerWeek'], properties: {
    goal: { type: 'string', description: 'What they want, in a few words: for example build muscle, a push/pull/legs split, strength.' },
    daysPerWeek: { type: 'integer', description: 'Training days a week, 2 to 6.' },
    minutes: { type: 'integer', description: 'Minutes a session, 20 to 120 (default 60).' },
    equipment: { type: 'array', items: { type: 'string' }, description: 'Equipment ids they have, for example barbell, dumbbell, machine, cable, bodyweight. Leave empty for all of it.' },
    avoid: { type: 'string', description: 'Things to avoid (an injury, a movement), in their words, up to 200 characters.' },
    changes: { type: 'string', description: 'Only when changing the draft already shown: what to change, for example make Day 3 shorter.' },
    base: { type: 'string', enum: ['A', 'B'], description: 'Only to change the person\'s own Program A or B: then goal is what should change (for example swap barbell bench for dumbbell press, drop the third set of curls) and daysPerWeek is ignored. The result is a changed copy; their program is not touched. Leave out for a new program.' },
  } },
};

/** The tool that looks up the person's own saved foods by name (ADR 196). It has no run function here: assistant.ts runs it on `findSavedFoods` (src/shared/mealDraft.ts), which returns names, units and usual amounts and never a calorie or other number, and remembers the ids it showed. */
export const FIND_FOODS_TOOL: ToolDef = {
  name: 'find_saved_foods',
  description: `Look up the person's own saved foods by name words. Give up to ${MAX_FIND_WORDS} words (a food from the sentence, singular, for example milk, oat, toast). For each word you get up to ${MAX_MATCHES} saved foods whose name contains it: id, name, unit (what one amount counts, for example slice or cup; "none (servings)" means servings) and usual amount. The result has no calories or other numbers. Search again with another spelling or a shorter word when a word finds nothing.`,
  input_schema: { type: 'object', additionalProperties: false, required: ['words'], properties: { words: { type: 'array', maxItems: MAX_FIND_WORDS, items: { type: 'string' } } } },
};

/** The tool that makes a meal draft (ADR 196): it only asks the server for a card to show; nothing is written and nothing is logged. It has no run function here: assistant.ts checks it with `cleanMealDraft` (an id find_saved_foods did not show is dropped) and sends the page a `meal` event of ids and amounts. */
export const PROPOSE_MEAL_TOOL: ToolDef = {
  name: 'propose_meal',
  description: `Show the person a draft meal to review in Combine foods. It writes nothing. Use only ids that find_saved_foods returned. Each amount is in that food's own unit, 0.5 to 100 in steps of 0.5. At most ${MAX_DRAFT_LINES} foods. List foods you could not match in notSaved. Call it once per question. You never see or give calories: the app adds them up.`,
  input_schema: { type: 'object', additionalProperties: false, required: ['items'], properties: {
    items: { type: 'array', maxItems: MAX_DRAFT_LINES, items: { type: 'object', additionalProperties: false, required: ['food_id', 'amount'], properties: { food_id: { type: 'string' }, amount: { type: 'number' } } } },
    name: { type: 'string', description: 'A short name for the meal, optional.' },
    slot: { type: 'string', enum: [...MEAL_SLOTS], description: 'Only when the person said which meal.' },
    day: { type: 'string', description: 'YYYY-MM-DD, only when the person named a day (today or up to 7 days back).' },
    notSaved: { type: 'array', maxItems: MAX_NOT_SAVED, items: { type: 'string' } },
  } },
};

/** The signed-in person's saved foods, read once for a question that looks one up. Own rows only: `list_items` rows with `list = 'recipe'`, an explicit user filter inside their own database transaction (row-level security); a row that does not clean is skipped. No food log, no number is sent on from here (`findSavedFoods` keeps only id, name, unit and usual amount). */
export async function loadSavedFoods(db: Kysely<DB>, userId: string): Promise<Recipe[]> {
  return inUserTransaction(db, userId, async trx => {
    const rows = await trx.selectFrom('list_items').select(['data']).where('user_id', '=', userId).where('list', '=', 'recipe').where('deleted_at', 'is', null).limit(MAX_FOOD_ROWS).execute();
    return rows.map(r => normRecipe(r.data)).filter((r): r is Recipe => r !== null);
  });
}
const MAX_FOOD_ROWS = 2000;

/** The person's data for one message, read once. `userId` is the session's, never a request field. */
export async function loadAssistantData(db: Kysely<DB>, userId: string, today: string, since = ymdBack(today, LOG_WINDOW_DAYS)): Promise<AssistantData> {
  return inUserTransaction(db, userId, async trx => {
    const config = await trx.selectFrom('config').select('data').where('user_id', '=', userId).where('deleted_at', 'is', null).executeTakeFirst();
    const progRows = await trx.selectFrom('programs').select(['key', 'data']).where('user_id', '=', userId).where('deleted_at', 'is', null).execute();
    const libRows = await trx.selectFrom('library_items').select(['data']).where('user_id', '=', userId).where('deleted_at', 'is', null).execute();
    const rows = await trx.selectFrom('log_entries')
      .select(['exercise_id', 'd', 'phase', 'weight_lb', 'sets_count', 'reps', 'hold_sec', 'sets', 'wk', 'step_name', 'auto'])
      .where('user_id', '=', userId).where('deleted_at', 'is', null).where('d', '>=', since)
      .orderBy('d', 'desc').limit(MAX_LOG_ROWS).execute();
    const programs: AssistantData['programs'] = {};
    for (const r of progRows) {
      const data = r.data as { days?: unknown } | null;
      if ((r.key === 'A' || r.key === 'B') && data && Array.isArray(data.days)) programs[r.key] = { ...(data as unknown as Program), key: r.key };
    }
    const logs: AssistantData['logs'] = {};
    for (const r of rows) (logs[r.exercise_id] ??= []).push(entryOf(r));
    for (const list of Object.values(logs)) list.sort((a, b) => a.d.localeCompare(b.d)); // sort-ok: ISO dates, oldest first as the app keeps them
    const library = normLibrary(libRows.map(r => r.data));
    return { cfg: cfgFrom(config?.data), programs, library, libraryUnreadable: libRows.length - library.length, logs, today };
  });
}

const ymdBack = (today: string, days: number): string => {
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d - days));
  return t.toISOString().slice(0, 10);
};

const n = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
function entryOf(r: { d: string; phase: string | null; weight_lb: unknown; sets_count: number | null; reps: unknown; hold_sec: unknown; sets: unknown; wk: string | null; step_name: string | null; auto: boolean }): LogEntry {
  const e: LogEntry = { d: String(r.d) };
  if (r.phase) e.ph = r.phase as LogEntry['ph'];
  const w = n(r.weight_lb); if (w !== undefined) e.w = w;
  if (r.sets_count !== null) e.s = r.sets_count;
  const reps = n(r.reps); if (reps !== undefined) e.r = reps;
  const sec = n(r.hold_sec); if (sec !== undefined) e.sec = sec;
  if (Array.isArray(r.sets) && r.sets.length) e.sets = r.sets as LogSet[];
  if (r.wk) e.wk = r.wk;
  if (r.step_name) e.stepName = r.step_name;
  if (r.auto) e.auto = true;
  return e; // the note is never read: Phase 1 sends what a question needs, and a note is free text
}

export type ToolResult = { ok: true; text: string } | { ok: false; text: string };

export const capResult = (value: unknown, max = MAX_RESULT_CHARS): string => {
  const text = JSON.stringify(value);
  return text.length <= max ? text : JSON.stringify({ truncated: true, note: 'The result was too large; ask about a shorter period or one exercise.', partial: text.slice(0, max - 200) });
};

const int = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : undefined);

/** Runs one tool the model asked for. A name that is not in TOOLS, or an exercise id the person does not have, is refused (ADR 133: ids the model was not shown are dropped). */
export function runTool(name: string, input: unknown, d: AssistantData): ToolResult {
  const args = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  switch (name) {
    case 'get_program': {
      const key = typeof args.key === 'string' ? args.key.slice(0, 80) : '';
      if (!key) return { ok: true, text: capResult(programList(d)) };
      const out = programDetail(d, key);
      return 'error' in out ? { ok: false, text: JSON.stringify(out) } : { ok: true, text: capResult(out) };
    }
    case 'compare_programs': {
      const out = compareFacts(d, typeof args.first === 'string' ? args.first.slice(0, 80) : '', typeof args.second === 'string' ? args.second.slice(0, 80) : '');
      return 'error' in out ? { ok: false, text: JSON.stringify(out) } : { ok: true, text: capResult(out) };
    }
    case 'list_exercises': return { ok: true, text: capResult(exerciseList(d)) };
    case 'get_exercise_history': {
      const id = typeof args.exercise_id === 'string' ? args.exercise_id : '';
      if (!knownIds(d).has(id)) return { ok: false, text: JSON.stringify({ error: 'unknown exercise id; call list_exercises and use an id from it' }) };
      return { ok: true, text: capResult(exerciseHistory(d, id, int(args.limit) ?? 10)) };
    }
    case 'get_stalled_exercises': return { ok: true, text: capResult(stalledExercises(d)) };
    case 'get_weekly_sets_by_muscle': return { ok: true, text: capResult(weeklySetsByMuscle(d, int(args.weeks) ?? 4)) };
    case 'get_recent_personal_bests': return { ok: true, text: capResult(recentPersonalBests(d, int(args.days) ?? 30)) };
    case 'get_training_frequency': return { ok: true, text: capResult(trainingFrequency(d, int(args.weeks) ?? 8)) };
    default: return { ok: false, text: JSON.stringify({ error: 'no such tool' }) };
  }
}
