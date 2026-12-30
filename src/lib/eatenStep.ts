import type { DietEntry, Recipe } from '../types.ts';
import { ateMax } from './dietLog.js';
import { amountText } from './foodUnit.js';
import { PORTION_CEIL, PORTION_MIN, PORTION_STEP, stepEntryCount } from './portionBasis.js';

/* ---------- Less and More on an eaten row (brief nutrition-log-first-portion-row, PR b). Pure: which rows get a stepper, what the amount reads, where a step lands. The store writes (`setDietPortion`, `setPlanPortion`) stay in the components. ---------- */

/** What the board's status line is told: the sentence, an Undo when the change can be taken back, and (optional) one button that offers the next step, such as saving a usual portion. */
export interface SayAction { label: string; run: () => void }
export type Say = (t: string, undo?: () => void, action?: SayAction) => void;

type Stepped = Pick<DietEntry, 'kcal' | 'p' | 'c' | 'f' | 'micro' | 'x'>;
type Unit = Pick<Recipe, 'cat' | 'servings' | 'kcal' | 'p' | 'c' | 'f' | 'usual' | 'unit' | 'plural'>;

/** The amount on an eaten row: "1.5 portions" (or the food's own unit) for a food with a recipe behind it, "x 1.5" for one without. */
export const eatenAmount = (e: Pick<DietEntry, 'x'>, recipe?: Unit): string => {
  const x = e.x !== undefined && e.x > 0 ? e.x : 1;
  return recipe ? amountText(x, recipe) : `x ${x}`;
};

/** The most portions More offers for an entry: the recipe's own limit when it has one (`ateMax`), else the shared ceiling. `entryTotalsAt` still holds it to what the totals can fit. */
export const eatenMax = (recipe?: Unit): number => (recipe ? ateMax(recipe) : PORTION_CEIL);

/** Whether an eaten entry was made from combined foods (brief meal-composer): its totals are the sum of its parts, so it has no Less and More, and Edit reopens Combine foods. */
export const isComposed = (e: Pick<DietEntry, 'parts'>): boolean => !!e.parts?.length;
/** The words after a combined row's numbers: "3 foods". Null for an entry without parts. */
export const composedNote = (e: Pick<DietEntry, 'parts'>): string | null => (e.parts?.length ? `${e.parts.length} food${e.parts.length === 1 ? '' : 's'}` : null);

/** What an eaten row draws between its name and its mark: the amount, and the count Less and More would save (null = no step, the button is disabled). */
export function rowStepper(e: Stepped, recipe?: Unit): { text: string; less: number | null; more: number | null } {
  const max = eatenMax(recipe);
  return { text: eatenAmount(e, recipe), less: stepEntryCount(e, -1, max), more: stepEntryCount(e, 1, max) };
}

/** The one entry a ticked planned recipe card logged, or undefined: none (not ticked, or the entry was deleted) or more than one (a saved meal) means there is nothing to step together. */
export function loggedEntry(ids: readonly string[] | undefined, entries: readonly DietEntry[]): DietEntry | undefined {
  const found = (ids ?? []).map(id => entries.find(e => e.id === id)).filter((e): e is DietEntry => !!e);
  return found.length === 1 ? found[0] : undefined;
}

/** The plan portion one step from `portion` for a recipe card that is not ticked, or null: Less stops at 0.5, More at 10. */
export function plannedStep(portion: number, dir: 1 | -1): number | null {
  const next = Math.round((portion + dir * PORTION_STEP) * 100) / 100;
  return next < PORTION_MIN || next > PORTION_CEIL ? null : next;
}

/** One step of a ticked card, from the logged entry's own count (never the plan's, so an edit made to the entry is kept): the entry's new count, and the plan's portion to match when that count is one the plan can hold (a half step from 0.5 to 10; otherwise the plan is left alone). Null when the entry has no step. */
export function plannedEntryStep(entry: Stepped, dir: 1 | -1, max?: number): { count: number; plan: number | null } | null {
  const count = stepEntryCount(entry, dir, max);
  if (count === null) return null;
  return { count, plan: count >= PORTION_MIN && count <= PORTION_CEIL && count * 2 === Math.round(count * 2) ? count : null };
}

/** The accessible name of a card's tick (brief nutrition-planned-available-tray; owner 2026-11-22): a food is "Check Oats as eaten", a drink "Log Water as drunk"; unticking says "Uncheck ... as eaten" or "Uncheck ... as drunk". The tray button says Ate for a food and Drank for a drink. */
export const tickLabel = (name: string, drink: boolean, done: boolean): string => `${done ? 'Uncheck' : drink ? 'Log' : 'Check'} ${name} as ${drink ? 'drunk' : 'eaten'}`;
export const tickWord = (drink: boolean): 'Ate' | 'Drank' => (drink ? 'Drank' : 'Ate');
