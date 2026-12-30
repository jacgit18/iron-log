import { MAX_DIET_NAME, MAX_PARTS, cleanGrams, cleanPartAmount, cleanPartKcal, cleanProtein } from '../shared/diet.js';
import type { DietEntry, DietPart, Recipe } from '../types.ts';
import { servingNumbers } from './dietLog.js';
import { isRolledUp, numbersOf } from './mealRollup.js';

/* ---------- A logged saved meal keeps its parts (brief saved-meal-parts, ADR 188). Pure: the store calls `withMealParts` where every log lands.
   A meal made of linked foods (`rid` and `q`) logs as one entry with totals; this also gives the entry the foods it was made of, already multiplied by the portions
   eaten, so Edit reopens Combine foods on it like on a combined row. The totals stay the stored source: parts are a snapshot and never change them. ---------- */

/** The parts of `x` portions of a meal that rolls up from its linked foods: one per line the roll-up counted (a nested meal is one part with its rolled-up numbers), each at
 *  its amount times `x` over the meal's servings. Null when there is nothing to keep: no linked lines, the person's own numbers, more than MAX_PARTS lines, or a number out of range. */
export function mealParts(meal: Recipe, recipes: readonly Recipe[], x: number): DietPart[] | null {
  if (!isRolledUp(meal) || !(x > 0)) return null;
  const servings = meal.servings && meal.servings >= 1 ? meal.servings : 1;
  const factor = x / servings, seen = new Set([meal.id]), out: DietPart[] = [];
  for (const i of meal.ing) {
    if (!i.n.trim() || i.skip || !i.rid || i.q === undefined) continue;
    const food = seen.has(i.rid) ? undefined : recipes.find(r => r.id === i.rid);
    const n = food ? numbersOf(food, recipes, seen, 0) : null;
    if (!food || !n) continue; // a deleted food, a loop or a food with no numbers is left out of the totals, so it is left out here
    const q = cleanPartAmount(i.q * factor); // the numbers follow the amount as stored (two decimals), so a part reopened in Combine foods gives back the same per-unit numbers
    const kcal = q === null ? null : cleanPartKcal(n.kcal * q), p = q === null ? null : cleanProtein(n.p * q);
    if (q === null || kcal === null || p === null) return null;
    const c = n.c === undefined ? null : cleanGrams(n.c * q), f = n.f === undefined ? null : cleanGrams(n.f * q);
    out.push({ n: food.n.slice(0, MAX_DIET_NAME), from: food.id, q, ...(food.unit ? { u: food.unit } : {}), kcal, p, ...(c !== null ? { c } : {}), ...(f !== null ? { f } : {}) });
  }
  return out.length >= 1 && out.length <= MAX_PARTS ? out : null;
}

/** `entry` with its parts when it is a saved meal as logged (its recipe link is a meal that rolls up, and its totals are exactly that meal's numbers at its portions, so an edited or typed entry never gets parts that disagree), else `entry` itself. */
export function withMealParts<E extends Omit<DietEntry, 'id'>>(entry: E, recipes: readonly Recipe[]): E {
  if (entry.parts || !entry.from) return entry;
  const meal = recipes.find(r => r.id === entry.from);
  if (!meal || !isRolledUp(meal)) return entry;
  const x = entry.x ?? 1, nums = servingNumbers(meal, x);
  if (!nums || nums.kcal !== entry.kcal || nums.p !== entry.p || nums.c !== entry.c || nums.f !== entry.f) return entry;
  const parts = mealParts(meal, recipes, x);
  if (!parts || Math.abs(parts.reduce((a, q) => a + q.kcal, 0) - entry.kcal) > Math.max(parts.length, entry.kcal * 0.03)) return entry; // a stale roll-up in the meal's stored numbers (3% allows for amounts kept to two decimals)
  return { ...entry, parts };
}
