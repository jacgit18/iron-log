import type { BodyEntry, Cfg, DietEntry, Recipe } from '../types.ts';
import { nutritionDay } from '../shared/assistantNutrition.js';
import { normDietCfg } from '../shared/diet.js';
import type { RecipeDraftEvent } from '../shared/recipeDraft.js';
import { unitWord } from './foodUnit.js';
import { suggestUsual } from './recipeDraftState.js';

// In its own file so that the day's nutrition maths stays out of the first-load bundle: the store imports recipeDraftState, only the recipe card (loaded with the assistant) needs this.

/** Today's protein target and what is left of it (what was eaten and what is planned taken off), from the app's own day figures. */
export function proteinToday(i: { cfg: Pick<Cfg, 'diet' | 'bwGoal'>; entries: readonly DietEntry[]; recipes: readonly Recipe[]; body: readonly BodyEntry[]; today: string }): { target: number | null; left: number | null } {
  const day = nutritionDay({ ...i, cfg: { diet: normDietCfg(i.cfg.diet, i.today), bwGoal: i.cfg.bwGoal } });
  if ('error' in day) return { target: null, left: null };
  return { target: day.targets.protein, left: day.left?.protein ?? null };
}

/** The amount a card shows in its box (what was typed there, else what the person said, else the suggestion) and its line about protein. No protein figure (not priced yet) gives no line. */
export function cardAmount(i: { typed?: number; event: Pick<RecipeDraftEvent, 'cat' | 'unit' | 'plural' | 'usual' | 'servings'>; protein: number | null; today: { target: number | null; left: number | null } | null }): { usual: number | null; note: string } {
  const { event, protein, today } = i;
  const suggested = protein === null ? null : suggestUsual(event, protein, today?.target ?? null);
  const usual = i.typed ?? event.usual ?? suggested;
  if (protein === null) return { usual, note: '' };
  const piece = (n: number) => pieceWord(n, event);
  const third = suggested !== null && today?.target ? ` About a third of your ${today.target} g a day is ${suggested} ${piece(suggested)}.` : '';
  const left = today?.left == null ? '' : today.left > 0 ? ` ${today.left} g of protein left today after what you’ve eaten and planned.` : ' What you’ve eaten and planned today covers your protein target.';
  return { usual, note: `${protein} g of protein per ${piece(1)}.${third}${left}` };
}

/** "wing" or "wings" for a recipe counted in pieces, else "serving" or "servings". */
export const pieceWord = (n: number, event: Pick<RecipeDraftEvent, 'unit' | 'plural'>): string => (event.unit ? unitWord(n, event) : n === 1 ? 'serving' : 'servings');
