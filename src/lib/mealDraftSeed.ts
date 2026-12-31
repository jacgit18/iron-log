import type { Recipe } from '../types.ts';
import type { MealDraftEvent } from '../shared/mealDraft.js';
import { amountText } from './foodUnit.js';
import { lineFromFood, type PlateLine } from './plateTotals.js';

/* ---------- The assistant's meal draft becomes Combine foods lines (brief meal-assistant-draft, ADR 196). Pure. ----------
   The draft holds ids and amounts only. Every line is built here from the person's own saved food with `lineFromFood`, the function Combine foods already uses, so its unit, limit,
   rounding and numbers are the food's and never the model's. A food that is gone, has no numbers, or whose amount does not fit one part is left out and named. */

export interface MealSeed { lines: PlateLine[]; /** Names of draft foods that could not become a line. */ left: string[] }

export function mealDraftSeed(event: MealDraftEvent, recipes: readonly Recipe[]): MealSeed {
  const lines: PlateLine[] = [], left: string[] = [];
  for (const { id, amount } of event.lines) {
    const food = recipes.find(r => r.id === id);
    const line = food ? lineFromFood(food, amount) : null;
    if (line) lines.push(line);
    else left.push(food ? food.n : 'a food that is no longer saved');
  }
  return { lines, left };
}

/** What the card shows for a draft: each food's name and amount in its own unit ("2 slices"), and the foods that cannot be used. No calories: the sheet adds those up. */
export function mealCardRows(event: MealDraftEvent, recipes: readonly Recipe[]): { rows: { id: string; name: string; amount: string }[]; unusable: string[] } {
  const { lines, left } = mealDraftSeed(event, recipes);
  return { rows: lines.map(l => ({ id: l.from ?? l.n, name: l.n, amount: amountText(l.q, { ...(l.unit ? { unit: l.unit } : {}), ...(l.plural ? { plural: l.plural } : {}) }) })), unusable: left };
}
