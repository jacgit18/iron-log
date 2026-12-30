import type { DietEntry, Recipe } from '../types.ts';
import { lineFromFood, type PlateLine } from './plateTotals.js';

/* ---------- The Goes with suggestion after a log (brief goes-with-combine): the chip opens Combine foods with the food just logged and its partner, so foods that go together are one entry with parts. Pure. ---------- */

/** The two lines the sheet opens with: the food just logged at the amount just logged, then the partner at its usual amount. Null when either does not fit a part (no numbers, an amount over a part's limit), so no chip is offered. */
export function combineSeed(logged: Recipe, servings: number, partner: Recipe): PlateLine[] | null {
  const a = lineFromFood(logged, servings), b = lineFromFood(partner);
  return a && b ? [a, b] : null;
}

/** The entry that replaces the single one: the combined entry's fields with the single entry's meal. */
export const withMealOf = (entry: Omit<DietEntry, 'id'>, original: Pick<DietEntry, 's'>): Omit<DietEntry, 'id'> => (original.s ? { ...entry, s: original.s } : entry);

/** What the sheet says it replaces: "Replaces Chili". */
export const replacesText = (original: Pick<DietEntry, 'n'>): string => `Replaces ${original.n}`;
