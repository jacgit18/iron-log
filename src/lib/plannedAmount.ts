import type { Recipe } from '../types.ts';
import { amountText, usualStart } from './foodUnit.js';

/* ---------- The planned card's amount and where a plan-add starts (brief planned-card-unit-and-usual). Pure; the Add food sheet and the Nutrition board card call these. ---------- */

const PLAN_MIN = 0.5, PLAN_MAX = 10;

/** What a food is planned at when it is added from the Add food sheet: its usual amount, held to what a plan item holds (half steps, 0.5 to 10), else 1. */
export function planStart(r: Pick<Recipe, 'cat' | 'servings' | 'kcal' | 'p' | 'c' | 'f' | 'usual'> | undefined): number {
  if (!r) return 1;
  const half = Math.round(usualStart(r) * 2) / 2;
  return Math.min(PLAN_MAX, Math.max(PLAN_MIN, half));
}

/** The amount after a planned card's name: " · 2 cubes" when the food has a unit (one is "1 cube"); otherwise " × 2", and nothing at 1 (as before the unit). */
export function plannedAmount(portion: number, r: Pick<Recipe, 'unit' | 'plural'> | undefined): string {
  if (r?.unit) return ` · ${amountText(portion, r)}`;
  return portion !== 1 ? ` × ${portion}` : '';
}
