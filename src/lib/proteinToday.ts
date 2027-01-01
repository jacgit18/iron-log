import type { BodyEntry, Cfg, DietEntry, Recipe } from '../types.ts';
import { nutritionDay } from '../shared/assistantNutrition.js';
import { normDietCfg } from '../shared/diet.js';

// In its own file so that the day's nutrition maths stays out of the first-load bundle: the store imports recipeDraftState, only the recipe card (loaded with the assistant) needs this.

/** Today's protein target and what is left of it (what was eaten and what is planned taken off), from the app's own day figures. */
export function proteinToday(i: { cfg: Pick<Cfg, 'diet' | 'bwGoal'>; entries: readonly DietEntry[]; recipes: readonly Recipe[]; body: readonly BodyEntry[]; today: string }): { target: number | null; left: number | null } {
  const day = nutritionDay({ ...i, cfg: { diet: normDietCfg(i.cfg.diet, i.today), bwGoal: i.cfg.bwGoal } });
  if ('error' in day) return { target: null, left: null };
  return { target: day.targets.protein, left: day.left?.protein ?? null };
}
