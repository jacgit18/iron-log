import { MAX_DIET_NAME, MAX_PARTS, cleanGrams, cleanKcal, cleanPartAmount, cleanPartKcal, cleanProtein } from '../shared/diet.js';
import { cleanMicro } from '../shared/foodMicro.js';
import type { Micro } from '../shared/foodMicro.js';
import { NUTRIENT_KEYS } from '../shared/nutrientKeys.js';
import type { DietEntry, DietPart, Recipe, RecipeIngredient, SavedItem } from '../types.ts';
import { ateMax, hasMacros } from './dietLog.js';
import { usualStart } from './foodUnit.js';
import { foodCandidates, linkError } from './mealRollup.js';
import { PORTION_STEP } from './portionBasis.js';
import { savedMealToRecipe } from './savedMealToRecipe.js';
import { tabOf } from './recipeList.js';

/* ---------- Combine foods (brief meal-composer): put saved foods together into one logged entry that keeps its parts. Pure: the sheet only draws it and the store writes it. ----------
   Nothing here knows what a food is: any saved food with numbers is a part, no food group is required, one part is allowed. The totals use the same adding-up as a linked meal
   (`mealRollup`: calories and protein always, carbs and fat only when every part has them, vitamins and minerals only when every part lists them). */

/** The most parts one combination holds. */
export const MAX_PLATE_PARTS = MAX_PARTS;
export const MAX_PLATE_NAME = MAX_DIET_NAME;

export interface PerServing { kcal: number; p: number; c?: number; f?: number }
/** One line of the sheet: a food at an amount. `per` is one serving's numbers (for a part kept from an earlier log, its stored numbers divided by its amount); `micro` is one serving's vitamins and minerals, only from a food that still exists. */
export interface PlateLine {
  n: string; from?: string; unit?: string; plural?: string; q: number; per: PerServing; micro?: Micro; est?: true;
  /** The most the stepper offers for this line. */
  max: number;
  /** The food it came from is no longer saved: the line keeps its numbers as logged. */
  gone?: true;
}

/** The foods that can be a part, in the picker's three groups: Foods first, then Meals, then Sauces and Seasonings (which `foodCandidates` leaves out for linked meals); each A to Z. A food with no numbers is `needsNumbers` and cannot be added. */
export interface PlateChoice { food: Recipe; needsNumbers: boolean }
export function plateChoices(recipes: readonly Recipe[]): { foods: PlateChoice[]; meals: PlateChoice[]; sauces: PlateChoice[] } {
  const { foods, meals } = foodCandidates(recipes);
  const byName = (a: Recipe, b: Recipe) => a.n.localeCompare(b.n, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id);
  const sauces = recipes.filter(r => r.cat === 'sauces' || r.cat === 'seasonings').sort(byName);
  const wrap = (l: Recipe[]): PlateChoice[] => l.map(food => ({ food, needsNumbers: !hasMacros(food) }));
  return { foods: wrap(foods), meals: wrap(meals), sauces: wrap(sauces) };
}

/** Whether a recipe's own tab is Meals (used for the picker's tag). */
export const isMeal = (r: Recipe): boolean => tabOf(r) === 'meals';

/** A line for a saved food at its usual amount (or at `amount`, for a food just logged), or null when it has no calories and protein, or the amount does not fit one part. */
export function lineFromFood(r: Recipe, amount?: number): PlateLine | null {
  if (!hasMacros(r)) return null;
  const max = Math.min(100, ateMax(r));
  if (amount !== undefined && (amount < 0.5 || amount > max)) return null;
  const q = amount ?? Math.min(usualStart(r), max);
  const line: PlateLine = {
    n: r.n, from: r.id, q, max,
    per: { kcal: r.kcal!, p: r.p!, ...(r.c !== undefined ? { c: r.c } : {}), ...(r.f !== undefined ? { f: r.f } : {}) },
    ...(r.unit ? { unit: r.unit, ...(r.plural ? { plural: r.plural } : {}) } : {}),
    ...(r.micro ? { micro: r.micro } : {}), ...(r.micro && r.est ? { est: true as const } : {}),
  };
  return partOf(line) ? line : null;
}

/** The lines an entry's parts reopen as: a part whose food is still saved is a live line (its food's current unit and limit; the numbers stay as logged, so an untouched part never changes), a part whose food is gone is marked `gone`. */
export function linesFromParts(parts: readonly DietPart[], recipes: readonly Recipe[]): PlateLine[] {
  return parts.map(pt => {
    const food = pt.from ? recipes.find(r => r.id === pt.from) : undefined;
    const per: PerServing = { kcal: pt.kcal / pt.q, p: pt.p / pt.q, ...(pt.c !== undefined ? { c: pt.c / pt.q } : {}), ...(pt.f !== undefined ? { f: pt.f / pt.q } : {}) };
    if (!food) return { n: pt.n, ...(pt.from ? { from: pt.from } : {}), q: pt.q, per, max: 100, ...(pt.u ? { unit: pt.u } : {}), gone: true as const };
    // A food that is still saved brings back its own unit, plural and limit (never below the amount already logged).
    return {
      n: pt.n, from: pt.from!, q: pt.q, per, max: Math.max(pt.q, Math.min(100, ateMax(food))),
      ...(food.unit ? { unit: food.unit, ...(food.plural ? { plural: food.plural } : {}) } : pt.u ? { unit: pt.u } : {}),
      ...(food.micro ? { micro: food.micro } : {}), ...(food.micro && food.est ? { est: true as const } : {}),
    };
  });
}

/** Whether the lines are exactly the parts an entry already keeps, so a save that only renames must leave its totals and vitamins and minerals alone. */
export const sameParts = (lines: readonly PlateLine[], parts: readonly DietPart[] | undefined): boolean => !!parts && lines.length === parts.length && lines.every((l, i) => JSON.stringify(partOf(l)) === JSON.stringify(parts[i]));

/** One part as stored: its numbers already multiplied by the amount; null when they do not fit (calories 0 to 9,999, protein in range). */
export function partOf(l: PlateLine): DietPart | null {
  const q = cleanPartAmount(l.q), kcal = cleanPartKcal(l.per.kcal * l.q), p = cleanProtein(l.per.p * l.q);
  if (q === null || kcal === null || p === null) return null;
  const c = l.per.c === undefined ? null : cleanGrams(l.per.c * l.q), f = l.per.f === undefined ? null : cleanGrams(l.per.f * l.q);
  return { n: l.n.slice(0, MAX_DIET_NAME), ...(l.from ? { from: l.from } : {}), q, ...(l.unit ? { u: l.unit } : {}), kcal, p, ...(c !== null ? { c } : {}), ...(f !== null ? { f } : {}) };
}

/** The amount one step away (Less -1, More +1), or null at an end. */
export function stepLine(l: Pick<PlateLine, 'q' | 'max'>, dir: 1 | -1): number | null {
  const to = Math.round((l.q + dir * PORTION_STEP) * 100) / 100;
  return to < 0.5 || to > l.max ? null : to;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
export interface PlateTotal { kcal: number; p: number; c?: number; f?: number; micro?: Micro; est?: true }

/** Why these lines can't make an entry, or null. */
export function plateProblem(lines: readonly PlateLine[]): string | null {
  if (lines.length === 0) return 'Add at least one food.';
  if (lines.length > MAX_PLATE_PARTS) return `A combination can hold ${MAX_PLATE_PARTS} foods.`;
  if (lines.some(l => partOf(l) === null)) return 'Those amounts are out of range. Lower one.';
  if (cleanKcal(lines.reduce((a, l) => a + partOf(l)!.kcal, 0)) === null) return 'The total needs at least 1 calorie, and fits under 10,000.';
  return null;
}

/** The total of the lines, the sum of their parts as stored (so the entry always equals its parts), or null when the lines can't make an entry. Carbs and fat only when every part has them; vitamins and minerals only when every line still has a food that lists them. */
export function plateTotal(lines: readonly PlateLine[]): PlateTotal | null {
  if (plateProblem(lines)) return null;
  const parts = lines.map(l => partOf(l)!);
  const kcal = cleanKcal(parts.reduce((a, x) => a + x.kcal, 0)), p = cleanProtein(round1(parts.reduce((a, x) => a + x.p, 0)));
  if (kcal === null || p === null) return null;
  const c = parts.every(x => x.c !== undefined) ? cleanGrams(round1(parts.reduce((a, x) => a + x.c!, 0))) : null;
  const f = parts.every(x => x.f !== undefined) ? cleanGrams(round1(parts.reduce((a, x) => a + x.f!, 0))) : null;
  const micro = lines.every(l => l.micro) ? cleanMicro(Object.fromEntries(NUTRIENT_KEYS.filter(k => lines.every(l => l.micro![k] !== undefined)).map(k => [k, lines.reduce((a, l) => a + l.micro![k]! * l.q, 0)]))) : null;
  return { kcal, p, ...(c !== null ? { c } : {}), ...(f !== null ? { f } : {}), ...(micro ? { micro, ...(lines.some(l => l.est) ? { est: true as const } : {}) } : {}) };
}

/** "Turkey", "Turkey with Bread", "Turkey with Bread and Mayo", cut to the name limit. Nothing here depends on what the foods are. */
export function defaultName(names: readonly string[]): string {
  const n = names.map(x => x.trim()).filter(Boolean);
  const text = n.length <= 1 ? (n[0] ?? '') : n.length === 2 ? `${n[0]} with ${n[1]}` : `${n[0]} with ${n.slice(1, -1).join(', ')} and ${n[n.length - 1]}`;
  return text.slice(0, MAX_PLATE_NAME).trim();
}

/** The name to save: what was typed, or the default when it is blank; refused (null) when nothing is left. */
export const plateName = (typed: string, lines: readonly Pick<PlateLine, 'n'>[]): string | null => (typed.trim().slice(0, MAX_PLATE_NAME) || defaultName(lines.map(l => l.n))) || null;

/** The entry to log: one name, the totals, and the parts. Log only, so no recipe link and no portion count. The meal it goes in is stamped by the caller (`stampMeal`). */
export function plateEntry(day: string, typed: string, lines: readonly PlateLine[]): { entry: Omit<DietEntry, 'id'> } | { error: string } {
  const bad = plateProblem(lines);
  if (bad) return { error: bad };
  const total = plateTotal(lines), n = plateName(typed, lines);
  if (!total || !n) return { error: 'Couldn’t log that.' };
  return { entry: { d: day, n, ...total, parts: lines.map(l => partOf(l)!) } };
}

/** The patch that rewrites a composed entry from the sheet: the name, the totals and the parts (an amount left out is cleared). */
export function platePatch(typed: string, lines: readonly PlateLine[]): { patch: { n: string; kcal: number; p: number; c: number | null; f: number | null; micro: Micro | null; x: null; from: null; parts: DietPart[] } } | { error: string } {
  const bad = plateProblem(lines);
  if (bad) return { error: bad };
  const total = plateTotal(lines), n = plateName(typed, lines);
  if (!total || !n) return { error: 'Couldn’t save that.' };
  return { patch: { n, kcal: total.kcal, p: total.p, c: total.c ?? null, f: total.f ?? null, micro: total.micro ?? null, x: null, from: null, parts: lines.map(l => partOf(l)!) } };
}

/** What the live total says: "Protein 31 g · Carbs 40 g · Fat 9 g", leaving out what a part lacks. */
export const macroText = (t: PlateTotal): string => [`Protein ${t.p} g`, ...(t.c !== undefined ? [`Carbs ${t.c} g`] : []), ...(t.f !== undefined ? [`Fat ${t.f} g`] : [])].join(' · ');

/** Whether a food id is already a line (a food is added once; change its amount instead). */
export const hasLine = (lines: readonly PlateLine[], id: string): boolean => lines.some(l => l.from === id);

/** The words after Log: "Logged Turkey with Bread, 2 foods." */
export const loggedPlate = (name: string, count: number): string => `Logged ${name}, ${count} food${count === 1 ? '' : 's'}.`;

/** The Recipes meal "Save as meal" makes, as a draft: the same object Make a meal and a saved meal become. When every line is a saved food that can be a part of a meal (not a Sauce or Seasoning, with numbers), its lines link the foods (`rid` and `q`), so the meal rolls up from them and gets their chips; otherwise it keeps the typed totals and names its foods, as a saved meal does. A name another recipe has gets " (saved)" (`savedMealToRecipe`). */
export function plateToRecipe(typed: string, lines: readonly PlateLine[], recipes: readonly Recipe[]): Omit<Recipe, 'id'> | null {
  const n = plateName(typed, lines), parts = lines.map(l => partOf(l));
  if (!n || parts.some(x => x === null)) return null;
  const items: SavedItem[] = parts.map(x => ({ n: x!.n, kcal: x!.kcal, p: x!.p, ...(x!.c !== undefined ? { c: x!.c } : {}), ...(x!.f !== undefined ? { f: x!.f } : {}), ...(x!.from ? { from: x!.from } : {}) }));
  const draft = savedMealToRecipe({ id: '', n, items }, recipes, false); // the name rule and the totals fallback
  const foods = lines.map(l => (l.from ? recipes.find(r => r.id === l.from) : undefined));
  if (foods.every(r => r && r.cat !== 'sauces' && r.cat !== 'seasonings' && hasMacros(r) && !!r.kcal && linkError(recipes, undefined, r.id) === null)) { // the depth rule Make a meal keeps
    const ing: RecipeIngredient[] = lines.map((l, i) => ({ n: foods[i]!.n, rid: foods[i]!.id, q: l.q }));
    return { n: draft.n, cat: 'other', servings: 1, ing, steps: [] };
  }
  return draft;
}
