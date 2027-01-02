import type { FoodType, PlanSlot, PlateMark, Recipe, RecipeCategory, RecipeChips, RecipeEst, RecipeIngredient, RecipeUse } from '../types.ts';
import { PLAN_SLOTS, cleanGrams, cleanKcal, cleanProtein } from './diet.js';
import { cleanMicro } from './foodMicro.js';
import { reservedId } from './grocery.js';
import { same } from './same.js';
import { str } from './stretchWeek.js';

/* ---------- Recipe shape: one recipe of your own (ADR 084) ----------
   The cleaning rules for a recipe, shared by the app and the API so the server holds what the app would. `normRecipe` takes anything and
   returns the clean recipe (or null when it can't be used); `validRecipe` is stricter and says whether a value is already clean, for the
   API to refuse what the app would never send. Same split as the grocery list (src/shared/grocery.ts). */

export const MAX_RECIPES = 300, MAX_INGREDIENTS = 40, MAX_STEPS = 40;
export const MAX_TAG = 24, MAX_TAGS_PER_RECIPE = 8, MAX_TAGS = 30; // custom filter tags (brief recipe-filter-editing): name length, per recipe, different tags in all
export const MAX_RECIPE_ID = 60, MAX_RECIPE_NAME = 80, MAX_AMOUNT = 40, MAX_STEP = 500, MAX_NOTE = 300, MAX_FROM = 100, MAX_SERVING = 40, MAX_SERVING_G = 5000, MAX_URL = 500; // MAX_URL: a video link on a recipe (brief recipe-video-link)

export const RECIPE_CATEGORIES: readonly RecipeCategory[] = ['protein', 'carbs', 'sides', 'sauces', 'seasonings', 'drinks', 'breakfast', 'dessert', 'ready', 'other'];
/** How a category reads on a chip and in a pill. */
export const RECIPE_CATEGORY_LABEL: Record<RecipeCategory, string> = { protein: 'Protein', carbs: 'Carbs', sides: 'Sides', sauces: 'Sauces', seasonings: 'Seasonings', drinks: 'Drinks', breakfast: 'Breakfast', dessert: 'Dessert', ready: 'Food', other: 'Other' };

/** The tags of one recipe, cleaned: spaces collapsed, cut to MAX_TAG, repeats (any case) dropped keeping the first spelling, at most MAX_TAGS_PER_RECIPE. */
export function normTags(v: unknown): string[] {
  const seen = new Set<string>(), out: string[] = [];
  for (const t of Array.isArray(v) ? v : []) {
    const tag = str(typeof t === 'string' ? t.replace(/\s+/g, ' ') : '', MAX_TAG), k = tag.toLowerCase();
    if (tag && !seen.has(k)) { seen.add(k); out.push(tag); }
  }
  return out.slice(0, MAX_TAGS_PER_RECIPE);
}

/** The recipe chip setting, cleaned: known categories only, no repeats; null when nothing is left to keep. */
export function normRecipeChips(v: unknown): RecipeChips | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const cats = (x: unknown) => [...new Set((Array.isArray(x) ? x : []).filter((c): c is RecipeCategory => RECIPE_CATEGORIES.includes(c as RecipeCategory)))];
  const hide = cats(o.hide), order = cats(o.order);
  return hide.length || order.length ? { ...(hide.length ? { hide } : {}), ...(order.length ? { order } : {}) } : null;
}

/** The kinds of ready-made food, and how each reads on a button. */
export const FOOD_TYPES: readonly FoodType[] = ['ingredient', 'ready', 'drink'];
export const FOOD_TYPE_LABEL: Record<FoodType, string> = { ingredient: 'Ingredient', ready: 'Ready to eat', drink: 'Drink' };
const cleanType = (v: unknown): FoodType | null => FOOD_TYPES.find(t => t === v) ?? null;
export const RECIPE_USES: readonly RecipeUse[] = ['meal', 'ingredient', 'ready', 'drink'];
export const RECIPE_USE_LABEL: Record<RecipeUse, string> = { meal: 'Meal', ingredient: 'Ingredient', ready: 'Ready to eat', drink: 'Drink' };
/** The labels in `v`: known ones only, once each, in the fixed order; a Drink is never combined with another. None when nothing usable is left. */
export function cleanUses(v: unknown): RecipeUse[] | null {
  if (!Array.isArray(v)) return null;
  const kept = RECIPE_USES.filter(u => v.includes(u));
  return kept.length === 0 ? null : kept.includes('drink') ? ['drink'] : kept;
}

/** A usual meal as stored: one of the four meals, or null. */
export const cleanMeal = (v: unknown): PlanSlot | null => PLAN_SLOTS.find(s => s === v) ?? null;

export const PLATE_MARKS: readonly PlateMark[] = ['protein', 'carb', 'veg'];
/** The plate marks in `v`: known ones only, once each, in the fixed order. None when nothing usable is left. */
export function cleanCounts(v: unknown): PlateMark[] | null {
  if (!Array.isArray(v)) return null;
  const kept = PLATE_MARKS.filter(m => v.includes(m));
  return kept.length === 0 ? null : [...kept];
}

/** Most recipes one recipe can say it goes with (brief recipes-goes-with). */
export const MAX_PAIRS = 3;
/** The ids in `v` a recipe goes with: text ids only, not its own, not a reserved id, once each, at most MAX_PAIRS. None when nothing is left. */
export function cleanPairs(v: unknown, selfId: string): string[] | null {
  if (!Array.isArray(v)) return null;
  const out: string[] = [];
  for (const x of v) {
    const id = str(x, MAX_RECIPE_ID);
    if (id && id !== selfId && !reservedId(id) && !out.includes(id)) out.push(id);
  }
  return out.length === 0 ? null : out.slice(0, MAX_PAIRS);
}

const cleanCategory = (v: unknown): RecipeCategory => RECIPE_CATEGORIES.find(c => c === v) ?? 'other';
/** A unit name or plural for a food or recipe (briefs usual-amount-and-unit, assistant-recipe-gaps): letters first, then letters, spaces, hyphens or apostrophes, 1 to MAX_UNIT characters. */
export const MAX_UNIT = 20;
export const UNIT_RE = /^\p{L}[\p{L} '-]*$/u;
export const isUnit = (s: string): boolean => s.length >= 1 && s.length <= MAX_UNIT && UNIT_RE.test(s);
/** A usual amount of any food or recipe (brief nutrition-usual-portion-field; first for ready-made foods only): 0.5 to 99 in half steps, and not 1 (that is what the log control opens at anyway). */
export const cleanUsual = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0.5 && v <= 99 && v !== 1 && Math.round(v * 2) === v * 2 ? v : null);

const cleanWhole = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max ? v : null);

/** How many of a linked food's unit a line uses: 0.1 to 100, to two decimals (brief meals-from-foods). */
export const MIN_Q = 0.1, MAX_Q = 100;
export const cleanQ = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= MIN_Q && v <= MAX_Q ? Math.round(v * 100) / 100 : null);

/** The estimate mark of a recipe (brief recipe-auto-nutrition): `of` lines counted out of `n` that could count, both whole, 0 <= of <= n <= MAX_INGREDIENTS; null when unusable. */
export function cleanEst(v: unknown): RecipeEst | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const of = typeof o.of === 'number' && Number.isInteger(o.of) ? o.of : -1, n = typeof o.n === 'number' && Number.isInteger(o.n) ? o.n : -1;
  return of >= 0 && n >= of && n <= MAX_INGREDIENTS ? { of, n, ...(o.sEst === true ? { sEst: true as const } : {}) } : null;
}

/** One ingredient line, or null when it has no name. */
export function normIngredient(x: unknown): RecipeIngredient | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  const n = str(o.n, MAX_RECIPE_NAME), amt = str(o.amt, MAX_AMOUNT), home = str(o.home, MAX_RECIPE_ID), rid = str(o.rid, MAX_RECIPE_ID), sub = str(o.sub, MAX_RECIPE_NAME);
  const q = rid && !reservedId(rid) ? cleanQ(o.q) : null; // an amount of a linked food: meaningless without the link
  return n ? { n, ...(amt ? { amt } : {}), ...(home && !reservedId(home) ? { home } : {}), ...(rid && !reservedId(rid) ? { rid } : {}), ...(q !== null ? { q } : {}), ...(sub && sub.toLowerCase() !== n.toLowerCase() ? { sub } : {}), ...(o.skip === true ? { skip: true as const } : {}) } : null;
}

/** One recipe, cleaned: lists are capped, blank lines dropped, an unknown category becomes Other. Null without an id or a name. */
export function normRecipe(x: unknown): Recipe | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  const id = str(o.id, MAX_RECIPE_ID), n = str(o.n, MAX_RECIPE_NAME);
  if (!id || !n || reservedId(id)) return null;
  const ing = (Array.isArray(o.ing) ? o.ing : []).map(normIngredient).filter((i): i is RecipeIngredient => !!i).slice(0, MAX_INGREDIENTS);
  const steps = (Array.isArray(o.steps) ? o.steps : []).map(s => str(s, MAX_STEP)).filter(Boolean).slice(0, MAX_STEPS);
  const servings = cleanWhole(o.servings, 99), minutes = cleanWhole(o.minutes, 1440);
  const serving = str(o.serving, MAX_SERVING), servingG = cleanWhole(o.servingG, MAX_SERVING_G); // what one serving is: words and/or grams (brief recipe-serving-size)
  const note = str(o.note, MAX_NOTE), from = str(o.from, MAX_FROM), fromMealText = typeof o.fromMeal === 'string' ? o.fromMeal.trim() : '', fromMeal = fromMealText.length <= MAX_RECIPE_ID ? fromMealText : ''; // fromMeal: the saved meal this was moved from (brief saved-meals-removal); an id is dropped, never cut
  const urlText = typeof o.url === 'string' ? o.url.trim() : '', url = urlText.length <= MAX_URL && /^https?:\/\/\S+$/i.test(urlText) ? urlText : ''; // only a web link, cut never (a cut address would not open): a script or file address never becomes a link
  const library = from.startsWith('c:');
  const ready = cleanCategory(o.cat) === 'ready'; // a type and an At home pin belong to a ready-made food only; a usual amount and a unit name may sit on any recipe
  const uses = cleanUses(o.uses); // any recipe may carry them; unknown labels are dropped
  const meal = cleanMeal(o.meal); // the usual meal (brief nutrition-meal-labels-year-repeat); an unknown value is dropped
  const counts = cleanCounts(o.counts); // what it covers on a plate, set by the person
  const pairs = cleanPairs(o.pairs, id); // recipes it goes with; ids of recipes that no longer exist are dropped by the app, not here (the server sees one list at a time)
  const type = ready ? cleanType(o.type) : null; // a type belongs to a ready-made food only; an unknown value is dropped (the food stays untyped)
  const usual = cleanUsual(o.usual), unitText = str(o.unit, MAX_UNIT), unit = isUnit(unitText) ? unitText : '';
  const pluralText = unit ? str(o.plural, MAX_UNIT) : '', plural = isUnit(pluralText) ? pluralText : '';
  const tags = normTags(o.tags);
  const homeText = typeof o.home === 'string' ? o.home.trim() : '', home = homeText && homeText.length <= MAX_RECIPE_ID && (homeText === '-' || !reservedId(homeText)) ? homeText : ''; // the At home item a ready-made food is pinned to, or '-' for Not tracked (brief ready-made-have-gate); an id is dropped, never cut
  const kcal = cleanKcal(o.kcal), p = cleanProtein(o.p), c = cleanGrams(o.c), f = cleanGrams(o.f); // calories, protein, carbs and fat (g) per serving, typed by the person (ADR 086)
  const micro = cleanMicro(o.micro); // vitamins and minerals per serving, filled by a scan, the ingredient calculator or a meal's roll-up, or the eaten-row sheet's save-to-recipe tick (only when it had none)
  const est = cleanEst(o.est); // the numbers were estimated from ingredient lines; a Fill may find no vitamins and still estimate the macros, so this does not need `micro` (an entry's mark does)
  return { id, n, cat: cleanCategory(o.cat), ...(type ? { type } : {}), ...(uses ? { uses } : {}), ...(meal ? { meal } : {}), ...(pairs ? { pairs } : {}), ...(counts ? { counts } : {}), ...(o.fav === true ? { fav: true as const } : {}), ...(o.own === true ? { own: true as const } : {}), ...(tags.length ? { tags } : {}), ...(ready && home ? { home } : {}), ...(o.fromGroc === true ? { fromGroc: true as const } : {}), ing, steps, ...(servings ? { servings } : {}), ...(serving ? { serving } : {}), ...(servingG ? { servingG } : {}), ...(minutes ? { minutes } : {}), ...(kcal !== null ? { kcal } : {}), ...(p !== null ? { p } : {}), ...(c !== null ? { c } : {}), ...(f !== null ? { f } : {}), ...(micro ? { micro } : {}), ...(est ? { est } : {}), ...(note ? { note } : {}), ...(url ? { url } : {}), ...(usual !== null ? { usual } : {}), ...(unit ? { unit } : {}), ...(plural ? { plural } : {}), ...(fromMeal ? { fromMeal } : {}), ...(library ? { from } : {}), ...(library && o.edited === true ? { edited: true as const } : {}) };
}

/** Whether `v` is a recipe exactly as the app writes one (the API refuses anything else). */
export const validRecipe = (v: unknown): v is Recipe => { const c = normRecipe(v); return c !== null && same(c, v); };

/** The recipes of a stored list, cleaned: the unusable and repeated ones dropped, at most MAX_RECIPES. */
export function normRecipes(items: unknown): Recipe[] {
  const seen = new Set<string>();
  const list = (Array.isArray(items) ? items : []).map(normRecipe).filter((r): r is Recipe => !!r && !seen.has(r.id) && !!seen.add(r.id)).slice(0, MAX_RECIPES);
  // At most MAX_TAGS different tags in all (any case): a tag past the limit is dropped, the earlier ones keep their spelling.
  const kept = new Map<string, string>();
  return list.map(r => {
    if (!r.tags) return r;
    const tags = r.tags.flatMap(t => { const k = t.toLowerCase(); if (!kept.has(k) && kept.size < MAX_TAGS) kept.set(k, t); return kept.has(k) ? [kept.get(k)!] : []; });
    const { tags: _t, ...rest } = r;
    return tags.length ? { ...rest, tags } : rest;
  });
}
