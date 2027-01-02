import type { Kysely } from 'kysely';
import { inUserTransaction } from './auth.ts';
import type { DB } from './db/types.ts';
import { cfgFrom, compareFacts, exerciseHistory, exerciseList, knownIds, programDetail, programList, recentPersonalBests, stalledExercises, trainingFrequency, weeklySetsByMuscle, type AssistantData } from '../src/shared/assistantFacts.ts';
import { EQUIPMENT_KEYS, MUSCLE_KEYS } from '../src/shared/programDraft.ts';
import { MAX_DRAFT_LINES, MAX_FIND_WORDS, MAX_MATCHES, MAX_NOT_SAVED, MEAL_SLOTS } from '../src/shared/mealDraft.ts';
import { MAX_PORTION, MAX_REPEAT_DAYS, MAX_WEEK_AHEAD, MAX_WEEK_ITEMS, MIN_PORTION } from '../src/shared/weekDraft.ts';
import { DRAFT_CATEGORIES, MAX_DRAFT_INGREDIENTS, MAX_DRAFT_SERVINGS, MAX_RECIPE_DRAFTS, MAX_DRAFT_STEP, MAX_DRAFT_STEPS } from '../src/shared/recipeDraft.ts';
import { foodsWithBudget, nutritionDay, nutritionWeek, type NutritionInput, type RemainingBudget } from '../src/shared/assistantNutrition.ts';
import { MAX_DIET_ENTRIES, normDietCfg, normDietEntries } from '../src/shared/diet.ts';
import { normGroceryItem, normGroceryMonth, normGroceryStore } from '../src/shared/grocery.ts';
import { asLoaded, groceryAnswer, type GroceryQuestion } from '../src/shared/assistantGrocery.ts';
import type { PriceSet } from '../src/shared/priceDraft.ts';
import { planFacts, type PlanInput } from '../src/shared/assistantPlan.ts';
import { normRecipe } from '../src/shared/recipes.ts';
import { normLibrary } from '../src/shared/validate.ts';
import type { BodyEntry, DietEntry, Grocery, GroceryItem, GroceryMonth, GroceryStore, LogEntry, LogSet, Program, Recipe } from '../src/types.ts';

// The assistant's tools (brief ai-assistant, ADR 162). Every tool reads, none writes; each reads only the signed-in person's own rows, inside their
// own database transaction (row-level security) and with an explicit user_id filter besides. The model never chooses whose data: no tool takes a user id.
// The tables read are the ones below. `list_items` is read for the signed-in person's saved foods (rows with `list = 'recipe'`, `loadSavedFoods`, ADR 196: names, units and usual amounts, never a number about a food) and, only for a question that calls a nutrition tool (ADR 198), their diet log (rows with `list = 'diet_entry'`, `loadDietData`); `body_entries` is read in that same call only for the latest weights, which work out the recommended target the way the Nutrition board does, and no weight is sent on as such (a recommended target worked out from it is sent, and can reveal the goal and latest weight: privacy 1.18 says so). What leaves the server about the food log is day totals and targets, never a food name.

/** The tables the tools read. A test fails if a tool reads another (the privacy line is this list). `catalog_items` is the shared public exercise list (ADR 176): no personal data, read only by the three
 *  functions in `server/catalog.ts` (`searchExercises`, `readCatalogExercises`, `findCatalogExercisesByKey`), which a test checks. */
export const TABLES_READ = ['config', 'programs', 'library_items', 'log_entries', 'catalog_items', 'list_items', 'body_entries', 'grocery_months'] as const;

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
  description: `Show the person a draft meal to review in Combine foods. It writes nothing. Use only ids that find_saved_foods or foods_for_remaining returned. Each amount is in that food's own unit, 0.5 to 100 in steps of 0.5. At most ${MAX_DRAFT_LINES} foods. List foods you could not match in notSaved. Call it once per question. You never see or give calories: the app adds them up.`,
  input_schema: { type: 'object', additionalProperties: false, required: ['items'], properties: {
    items: { type: 'array', maxItems: MAX_DRAFT_LINES, items: { type: 'object', additionalProperties: false, required: ['food_id', 'amount'], properties: { food_id: { type: 'string' }, amount: { type: 'number' } } } },
    name: { type: 'string', description: 'A short name for the meal, optional.' },
    slot: { type: 'string', enum: [...MEAL_SLOTS], description: 'Only when the person said which meal.' },
    day: { type: 'string', description: 'YYYY-MM-DD, only when the person named a day (today or up to 7 days back).' },
    notSaved: { type: 'array', maxItems: MAX_NOT_SAVED, items: { type: 'string' } },
  } },
};

/** The tool that makes a week draft (brief assistant-week-draft, ADR 203): it only asks the server for a card to show; nothing is written. It has no run function here: assistant.ts checks it with `cleanWeekDraft` (an id find_saved_foods did not show is dropped; a meal that already holds something, a full day and a fifth day of one recipe are skipped) and sends the page a `week` event of ids, days, meals and portions. The person's tap on Add to plan is the only write. */
export const PROPOSE_WEEK_TOOL: ToolDef = {
  name: 'propose_week',
  description: `Show the person a draft of meals for several days to review as a card in the chat. It writes nothing: only their tap on Add to plan writes. Use only ids that find_saved_foods or foods_for_remaining returned. Each item is one saved food on one day in one meal (breakfast, lunch, dinner or snack), one item for a meal; portion is ${MIN_PORTION} to ${MAX_PORTION} in steps of 0.5 (the food's usual amount unless they said otherwise). Days run from today to ${MAX_WEEK_AHEAD} days ahead. At most ${MAX_WEEK_ITEMS} items in all, one recipe on at most ${MAX_REPEAT_DAYS} different days, and a day never holds more than 8 planned things. Fill only meals that get_week_plan shows empty: never a meal that already holds a planned or eaten item, never replace, move or remove anything. List foods you could not match in notSaved. Call it once per question. You never see or give calories: the card shows them. The result says how many items were kept and how many were left out.`,
  input_schema: { type: 'object', additionalProperties: false, required: ['items'], properties: {
    items: { type: 'array', maxItems: MAX_WEEK_ITEMS, items: { type: 'object', additionalProperties: false, required: ['day', 'slot', 'food_id', 'portion'], properties: { day: { type: 'string', description: 'YYYY-MM-DD' }, slot: { type: 'string', enum: [...MEAL_SLOTS] }, food_id: { type: 'string' }, portion: { type: 'number' } } } },
    name: { type: 'string', description: 'A short name for the draft, optional.' },
    notSaved: { type: 'array', maxItems: MAX_NOT_SAVED, items: { type: 'string' } },
  } },
};

/** The tool that makes a recipe draft (brief recipe-draft, ADR 205): it only asks the server for a card to show; nothing is written and no number crosses it. It has no run function here: assistant.ts checks it with `cleanRecipeDraft` (the name, servings, ingredient lines and steps are kept, any calorie or nutrient figure the model wrote is removed) and sends the page a `recipe` event. The page prices the lines itself with Fill nutrition (USDA rows), and the person's tap on Save to Recipes is the only write. */
export const PROPOSE_RECIPE_TOOL: ToolDef = {
  name: 'propose_recipe',
  description: `Show the person a new recipe you wrote from their request, as a card to review in the chat. It writes nothing: only their tap on Save to Recipes saves it. Write it as a real, simple recipe: a short name, how many it serves (a whole number from 1 to ${MAX_DRAFT_SERVINGS}; two if they did not say; or the number of pieces when it is counted in pieces), up to ${MAX_DRAFT_INGREDIENTS} ingredient lines written the way a person writes them, each with a quantity and a unit that can be weighed or measured ("2 chicken breasts, 400 g", "1 cup uncooked rice", "1 tbsp olive oil"), up to ${MAX_DRAFT_STEPS} short steps and optionally the minutes it takes. Never put a calorie, protein, carbohydrate or fat figure anywhere in it, in any field: the app works those out from USDA food data and shows them on the card. A line that is one of the person's saved foods carries its id from find_saved_foods as food_id. Call it once for each recipe, at most ${MAX_RECIPE_DRAFTS} in one question (a dish and its sauce). This is a new recipe you wrote, not a recipe from a website or a book: never present it as one.`,
  input_schema: { type: 'object', additionalProperties: false, required: ['name', 'servings', 'lines', 'category'], properties: {
    name: { type: 'string', description: 'A short name for the recipe.' },
    servings: { type: 'integer', description: `How many people or portions it makes, 1 to ${MAX_DRAFT_SERVINGS}.` },
    category: { type: 'string', enum: [...DRAFT_CATEGORIES], description: 'What the recipe is: protein for a meat, fish or main dish, sauces for a sauce or glaze, seasonings for a rub or spice mix.' },
    lines: { type: 'array', minItems: 1, maxItems: MAX_DRAFT_INGREDIENTS, items: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string', description: 'One ingredient with its amount.' }, food_id: { type: 'string', description: 'Only when this ingredient is a saved food find_saved_foods returned: its id exactly.' } } } },
    unit: { type: 'string', description: 'Only when servings are pieces: the word for one piece, for example wing.' },
    plural: { type: 'string', description: 'The plural of unit, for example wings.' },
    usual: { type: 'number', description: 'Only when the person said how many of these they usually eat. Never work it out.' },
    steps: { type: 'array', maxItems: MAX_DRAFT_STEPS, items: { type: 'string', maxLength: MAX_DRAFT_STEP }, description: 'Short method steps.' },
    minutes: { type: 'integer', description: 'Total minutes, optional.' },
  } },
};

/** The three nutrition tools (brief assistant-nutrition-read, ADR 198). They run inside assistant.ts like the food lookup: it loads the diet log lazily, and `runNutritionTool` answers from the pure functions in src/shared/assistantNutrition.ts, which use the app's own diet helpers. Read-only; no tool takes a user id; none returns the name of anything eaten. */
export const NUTRITION_TOOLS: ToolDef[] = [
  { name: 'get_nutrition_day', description: 'The person\'s nutrition for one day, worked out by the app: what was eaten (calories, protein, carbs and fat in grams, number of entries), what is planned and not yet eaten, their targets and what is left. It never gives the names of what was eaten. day is YYYY-MM-DD (default today; up to 400 days back and ahead to the end of their plan). Quote its figures exactly and never add, compare or round them yourself. nothingLogged means no food is logged for that day, not that zero was eaten. targetsFrom none means they have set no target. carbsFatMissing means the carbs and fat figures are partial.', input_schema: { type: 'object', additionalProperties: false, properties: { day: { type: 'string', description: 'YYYY-MM-DD. Leave out for today.' } } } },
  { name: 'get_nutrition_week', description: 'The person\'s nutrition for the current week (Sunday to Saturday) and, with weeks, the weeks before it: each day\'s eaten and planned totals, how many days had food logged, the average eaten over completed days (before today) that have food, how many of those days reached the protein target, and todaySoFar, what today has so far, shown on its own and never in the average. targetsFrom is typed (every target typed), recommended (worked out by the app from their goal and weight), mixed (some typed, some worked out) or none. Every figure is worked out by the app; quote them exactly. Say how many days an average covers.', input_schema: { type: 'object', additionalProperties: false, properties: { weeks: { type: 'integer', description: 'How many weeks, 1 to 8 (default 1).' } } } },
  { name: 'foods_for_remaining', description: 'Foods and meals the person saved that fit what is left of a day, best first, ranked by the app: id, name, unit, usualAmount and a short why. It has no calories or other numbers (get_nutrition_day has the day\'s figures). Use it for "what should I eat" questions, then draft with propose_meal. An empty list comes with a reason: say it in plain words. Only foods in this list may be proposed, and the app drops draft lines that together pass the calories left (propose_meal says which), so say so when it does.', input_schema: { type: 'object', additionalProperties: false, properties: { day: { type: 'string', description: 'YYYY-MM-DD, today or a day ahead. Leave out for today.' }, slot: { type: 'string', enum: [...MEAL_SLOTS], description: 'Only when the person said which meal.' } } } },
];
export const NUTRITION_TOOL_NAMES: readonly string[] = NUTRITION_TOOLS.map(t => t.name);

/** The signed-in person's diet log and latest body weights, read once for a question that calls a nutrition tool. Own rows only, an explicit user filter inside their own database transaction (row-level security); a row that does not clean is skipped. The weights are used by the app to work out the recommended target and are never sent on as such (the target itself is, and can reveal them). */
export async function loadDietData(db: Kysely<DB>, userId: string): Promise<{ entries: DietEntry[]; body: BodyEntry[] }> {
  return inUserTransaction(db, userId, async trx => {
    const rows = await trx.selectFrom('list_items').select(['data']).where('user_id', '=', userId).where('list', '=', 'diet_entry').where('deleted_at', 'is', null).limit(MAX_DIET_ENTRIES).execute();
    const weights = await trx.selectFrom('body_entries').select(['wk', 'd', 'weight_lb']).where('user_id', '=', userId).where('deleted_at', 'is', null).orderBy('wk', 'desc').limit(MAX_BODY_ROWS).execute();
    return { entries: normDietEntries(rows.map(r => r.data)), body: weights.map(w => ({ wk: String(w.wk), d: String(w.d), w: Number(w.weight_lb) })) };
  });
}
const MAX_BODY_ROWS = 200;

/** What a nutrition tool answers, as the person's settings, saved foods and diet data say. The three tools return JSON text; `shown` are the saved-food ids a suggestion returned (they join the ids a meal draft may use). */
export function runNutritionTool(name: string, input: unknown, d: AssistantData, recipes: readonly Recipe[]): ToolResult & { shown?: string[]; budget?: RemainingBudget | null } {
  const args = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const diet = d.diet ?? { entries: [], body: [] };
  const cfg = { diet: normDietCfg(d.cfg.diet, d.today), bwGoal: d.cfg.bwGoal };
  const i: NutritionInput = { cfg, entries: diet.entries, recipes, body: diet.body, today: d.today };
  switch (name) {
    case 'get_nutrition_day': {
      const out = nutritionDay(i, args.day);
      return 'error' in out ? { ok: false, text: JSON.stringify(out) } : { ok: true, text: capResult(out) };
    }
    case 'get_nutrition_week': return { ok: true, text: capResult(nutritionWeek(i, args.weeks)) };
    case 'foods_for_remaining': {
      const { result: out, budget } = foodsWithBudget(i, args.day, args.slot);
      if ('error' in out) return { ok: false, text: JSON.stringify(out) };
      return { ok: true, text: capResult(out), shown: out.foods.map(f => f.id), budget };
    }
    default: return { ok: false, text: JSON.stringify({ error: 'no such tool' }) };
  }
}

/** The tool that reads the meal plan (brief assistant-plan-read, ADR 202): planned items, a batch-cooking view and the ingredients Week to Shopping would add. It runs in assistant.ts through `runPlanTool`; read-only, no user id, no ingredient amounts, prices or eaten food names. */
export const PLAN_TOOL: ToolDef = {
  name: 'get_week_plan',
  description: 'The person\'s Nutrition meal plan for the next days, worked out by the app from the Nutrition board: per day the items the board shows (name, meal, amount, eaten or not, planned or not, via snack or repeat; an eaten item\'s name is hidden as (eaten)) and the day\'s planned calories and protein not yet eaten (only items with planned true count; an item with planned false adds no calories: with no via it is on their available list, with via snack it is one of their daily snacks and with via repeat a repeat the board shows that day); prep, each planned recipe once with its total portions and its days (for batch cooking); and toBuy, the names of ingredients Week to Shopping would add, which also covers items with planned false and daily snacks and repeats, so it can name an ingredient for an item that prep leaves out (names only, with how many were cut off and how many are already on Shopping). days is how many days from today (default 7); past days are never included. Quote the figures and names exactly and never add, round or estimate. nothingShown means nothing at all is shown in the window (no planned, available, snack or repeat item). You cannot add anything to Shopping or change the plan: for buying, tell them to tap Week to Shopping on the Nutrition board.',
  input_schema: { type: 'object', additionalProperties: false, properties: { days: { type: 'integer', minimum: 1, maximum: 14, description: 'How many days from today (default 7).' } } },
};

/** The signed-in person's Shopping list for one month, read once for a question that calls the plan tool: their `grocery_item` rows and that month's `grocery_months` row. Own rows only, explicit user filter inside their own database transaction (row-level security); a row that does not clean is skipped. Used only to work out which plan ingredients are missing; no price, store or quantity is sent on. */
export async function loadShopping(db: Kysely<DB>, userId: string, month: string): Promise<{ grocery: Grocery; month: GroceryMonth; capped: boolean }> {
  return inUserTransaction(db, userId, async trx => {
    const rows = await trx.selectFrom('list_items').select(['data']).where('user_id', '=', userId).where('list', '=', 'grocery_item').where('deleted_at', 'is', null).orderBy('position').orderBy('id').limit(MAX_GROCERY_ROWS + 1).execute();
    const m = await trx.selectFrom('grocery_months').select(['data']).where('user_id', '=', userId).where('month', '=', month).where('deleted_at', 'is', null).executeTakeFirst();
    const items = rows.slice(0, MAX_GROCERY_ROWS).map(r => normGroceryItem(r.data)).filter((x): x is GroceryItem => x !== null);
    return { grocery: { stores: [], items }, month: normGroceryMonth(m?.data), capped: rows.length > MAX_GROCERY_ROWS };
  });
}
const MAX_GROCERY_ROWS = 500;

/** What `get_week_plan` answers, from the person's settings, saved foods, diet log and Shopping list. */
export function runPlanTool(input: unknown, d: AssistantData, recipes: readonly Recipe[], diet: { entries: DietEntry[] }, shopping: { grocery: Grocery; month: GroceryMonth; capped?: boolean }): ToolResult {
  const args = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const i: PlanInput = { diet: normDietCfg(d.cfg.diet, d.today), entries: diet.entries, recipes, grocery: shopping.grocery, month: shopping.month, today: d.today, shoppingCapped: !!shopping.capped };
  return { ok: true, text: capResult(planFacts(i, args.days)) };
}

/** The tool that reads what groceries cost (brief assistant-grocery-prices). It runs in assistant.ts through `runGroceryTool`; read-only, no user id, and no sharing group, person, payer or note. */
export const GROCERY_TOOL: ToolDef = {
  name: 'get_grocery_prices',
  description: 'The groceries the person ticked bought on their Shopping list, newest tick first, worked out by the app: name, store, when, count, line cost and priceState (saved: a price is on the purchase; ticking an item copies its last known price, so it may not be what they paid this time; estimate: a guess saved earlier, counted in the sums; none: no price; a purchase with none has a number n for propose_prices, and canSave false when the price card cannot write it), with up to 3 earlier prices in past; a purchase with none may carry currentPrice, the price on the item now, which is in no sum. creditRecorded is a receipt discount or rewards credit; counted true means leftAfterPriced already allows for it, and applied, when present, is the part of the credit it used (a store goes no lower than zero), so quote that too. Also pricedSum (estimatedSum is the part of it that is estimates) and, when you pass total, leftAfterPriced (the total less the priced items) or pricedSumIsOverTotalBy. With latest it takes the newest ticks and ignores store, and with no month it looks across months. When the result has latestMonthWithPurchases and the person named no month, call again with that month. Quote every figure exactly and never add or subtract them yourself.',
  input_schema: { type: 'object', additionalProperties: false, properties: {
    month: { type: 'string', description: 'YYYY-MM. Leave out for this month.' },
    store: { type: 'string', description: 'Only this store, when the person named one.' },
    latest: { type: 'integer', description: 'Only the most recently ticked N items, when the person says they just bought or ticked N.' },
    total: { type: 'number', description: 'The total in dollars the person says they paid (for example 32.57). Pass it only with latest, or, without latest, when they say it covers everything bought that month (at that store, if you pass store); otherwise it is compared with other shopping trips.' },
  } },
};

/** The signed-in person's whole Shopping history, for the grocery price tool: their `grocery_store` and `grocery_item` rows (removed stores kept as retired) and their newest MAX_GROCERY_MONTHS `grocery_months` rows. Own rows only, explicit user filter inside their own database transaction (row-level security). */
export async function loadGroceryHistory(db: Kysely<DB>, userId: string): Promise<{ grocery: Grocery; months: Record<string, GroceryMonth> }> {
  return inUserTransaction(db, userId, async trx => {
    const rows = await trx.selectFrom('list_items').select(['data']).where('user_id', '=', userId).where('list', '=', 'grocery_item').where('deleted_at', 'is', null).orderBy('position').orderBy('id').limit(MAX_GROCERY_ROWS).execute();
    const storeRows = await trx.selectFrom('list_items').select(['data']).where('user_id', '=', userId).where('list', '=', 'grocery_store').where('deleted_at', 'is', null).orderBy('position').orderBy('id').limit(MAX_GROCERY_ROWS).execute();
    const stores = storeRows.map(r => normGroceryStore(r.data)).filter((x): x is GroceryStore => x !== null);
    const saved = await trx.selectFrom('grocery_months').select(['month', 'data']).where('user_id', '=', userId).where('deleted_at', 'is', null).orderBy('month', 'desc').limit(MAX_GROCERY_MONTHS).execute();
    const items = rows.map(r => normGroceryItem(r.data)).filter((x): x is GroceryItem => x !== null);
    return { grocery: asLoaded({ stores: stores.filter(s => !s.retired).map(s => s.n), retired: stores.filter(s => s.retired).map(s => s.n), items }), months: Object.fromEntries(saved.map(m => [String(m.month), normGroceryMonth(m.data)])) };
  });
}
const MAX_GROCERY_MONTHS = 24;

export function runGroceryTool(input: unknown, today: string, history: { grocery: Grocery; months: Record<string, GroceryMonth> }, numberOf: (key: string) => number): ToolResult & { set?: PriceSet } {
  const q = input && typeof input === 'object' && !Array.isArray(input) ? (input as GroceryQuestion) : {};
  const { facts, set } = groceryAnswer(history.grocery, history.months, today, q, numberOf);
  return { ok: true, text: capResult(facts), ...(set ? { set } : {}) };
}

/** The tool that makes a price draft (brief assistant-price-estimates, ADR 217): it only asks the server for a card to show; nothing is written. It has no run function here: assistant.ts fits the guesses with `draftPrices` against the last grocery read of the question and sends the page a `prices` event. The person's tap on Save prices is the only write, and it marks each price as an estimate. */
export const PROPOSE_PRICES_TOOL: ToolDef = {
  name: 'propose_prices',
  description: 'Show the person a card of estimated prices for the groceries they bought that have none, to check, edit and save. It writes nothing: only their tap on Save prices writes, and each saved price is marked as an estimate. Call get_grocery_prices first in the same question (with total and latest when they stated a total), then give one rough guess for EVERY purchase that has a number n, including any with canSave false: price is dollars for one of the counted thing (one item, or one lb, oz or other unit when the count has one). The app scales your guesses so they add up to what is left of their total, so only the proportions matter then: never calculate a total or scale them yourself. The result says whether a card was shown and what it is fitted to, never the fitted prices. Call it once per question.',
  input_schema: { type: 'object', additionalProperties: false, required: ['prices'], properties: {
    prices: { type: 'array', minItems: 1, maxItems: 60, items: { type: 'object', additionalProperties: false, required: ['n', 'price'], properties: { n: { type: 'integer' }, price: { type: 'number' } } } },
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
/** The settings document alone (no programs, library or log): what a nutrition question needs, so it does not read the whole workout log window. */
export async function loadAssistantConfig(db: Kysely<DB>, userId: string, today: string): Promise<AssistantData> {
  return inUserTransaction(db, userId, async trx => ({ cfg: cfgFrom((await readConfigRow(trx, userId))?.data), programs: {}, logs: {}, today }));
}
const readConfigRow = (trx: Parameters<Parameters<typeof inUserTransaction>[2]>[0], userId: string) => trx.selectFrom('config').select('data').where('user_id', '=', userId).where('deleted_at', 'is', null).executeTakeFirst();

export async function loadAssistantData(db: Kysely<DB>, userId: string, today: string, since = ymdBack(today, LOG_WINDOW_DAYS)): Promise<AssistantData> {
  return inUserTransaction(db, userId, async trx => {
    const config = await readConfigRow(trx, userId);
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
