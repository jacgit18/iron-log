import type { DietCfg, DietEntry, Grocery, GroceryMonth, PlanItem, PlanSlot, Recipe } from '../types.ts';
import { effectivePlan } from '../lib/dailySnacks.js';
import { daysFrom, isEaten, resolve } from '../lib/dietPlan.js';
import { amountText } from '../lib/foodUnit.js';
import { plannedShoppingIds, shoppingDays, shoppingNames } from '../lib/weekShopping.js';
import { plannedNotEaten } from './assistantNutrition.js';

// What the assistant may know about the meal plan (brief assistant-plan-read, ADR 202): the planned items of the next days, a batch-cooking view and the ingredients Week to Shopping would add. Pure: the server loads the rows, `planFacts` answers
// with the board's own functions (`effectivePlan`, `dayTotals` through `plannedNotEaten`, `plannedShoppingIds`, `shoppingNames`), so a quoted figure or name equals the board's. No second copy of a rule. Names are the person's own recipe and ingredient names; no ingredient amounts, prices or eaten food names.

export const MAX_PLAN_DAYS = 14, DEFAULT_PLAN_DAYS = 7, MAX_TO_BUY = 40;

export interface PlanInput { diet: DietCfg | undefined; entries: readonly DietEntry[]; recipes: readonly Recipe[]; grocery: Grocery; month: GroceryMonth; today: string; /** The Shopping read hit its row cap, so some items on the list may be missing from `grocery`. */ shoppingCapped?: boolean }
/** `name` is `(eaten)` for an item already eaten (no food name that was eaten reaches the model, privacy 1.18) and `(removed)` for a deleted recipe. `planned` is false for an item the board shows as available but not marked planned: it adds no calories, protein or prep, but Week to Shopping still buys for it, so `toBuy` includes it. `via` marks an item the board shows from the daily snack list or a repeat. */
export interface PlanItemFacts { name: string; slot?: PlanSlot; amount: string; planned: boolean; eaten: boolean; removed?: true; via?: 'snack' | 'repeat' }
export interface PlanDayFacts {
  day: string;
  items: PlanItemFacts[];
  /** The day's planned-and-not-yet-eaten calories and protein, exactly as the Nutrition board's planned line (`plannedNotEaten`). */
  plannedKcal: number;
  plannedProtein: number;
  /** Planned, not yet eaten items with no numbers (a recipe without them, or a removed one). */
  withoutNumbers: number;
}
/** One recipe to cook, once: the portions summed over the days it is planned and not yet eaten. */
export interface PrepFacts { name: string; portions: number; amount: string; days: string[]; dayCount: number }
export interface ToBuyFacts {
  /** The ingredient names Week to Shopping would add for these days (up to MAX_TO_BUY). */
  names: string[];
  /** Notes the answer must pass on: Shopping read cut off, or the window crossing into a month whose Shopping lines are not counted. */
  notes?: string[];
  /** How many names Week to Shopping would add in all (listed plus `more`), so the model quotes a count instead of making one. */
  count: number;
  /** Names past MAX_TO_BUY, not listed. */
  more: number;
  /** Items already on Shopping that these recipes need. */
  alreadyOnShopping: number;
}
export interface PlanFacts { from: string; to: string; days: PlanDayFacts[]; prep: PrepFacts[]; toBuy: ToBuyFacts; nothingShown?: true; note?: string }

/** The number of days a question asks for, held to 1..14 (default 7); anything else is the default. */
export const planDays = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(MAX_PLAN_DAYS, Math.max(1, Math.trunc(v))) : DEFAULT_PLAN_DAYS);

const amountOf = (portion: number, r: Recipe | undefined): string => (r?.unit ? amountText(portion, r) : `${portion} ${portion === 1 ? 'portion' : 'portions'}`);

export function planFacts(i: PlanInput, daysAsked: unknown): PlanFacts {
  const n = planDays(daysAsked);
  const window = daysFrom(i.today, n);
  const plan = effectivePlan(i.diet, window, i.today, i.recipes);
  const recipes = [...i.recipes], meals = i.diet?.meals ?? [], moved = i.diet?.mealsMoved ?? {};
  const days: PlanDayFacts[] = [];
  const prep = new Map<string, { name: string; recipe: Recipe; portions: number; days: string[] }>();
  for (const day of window) {
    const eatenOn = i.entries.filter(e => e.d === day);
    const shown: PlanItem[] = plan[day] ?? [];
    if (!shown.length) continue;
    const items = shown.map((it): PlanItemFacts => {
      const r = resolve(it, recipes, meals, moved);
      const eaten = isEaten(it, eatenOn);
      const isPlanned = it.p === true, via = it.v ? (it.rp ? 'repeat' as const : 'snack' as const) : undefined;
      if (r.gone) return { name: '(removed)', ...(it.s ? { slot: it.s } : {}), amount: '', planned: isPlanned, eaten, removed: true, ...(via ? { via } : {}) };
      if (eaten) return { name: '(eaten)', ...(it.s ? { slot: it.s } : {}), amount: amountOf(r.portion, r.recipe), planned: isPlanned, eaten, ...(via ? { via } : {}) };
      if (isPlanned && r.recipe) {
        const p = prep.get(r.recipe.id) ?? { name: r.recipe.n, recipe: r.recipe, portions: 0, days: [] };
        p.portions += r.portion; if (!p.days.includes(day)) p.days.push(day);
        prep.set(r.recipe.id, p);
      }
      return { name: r.name, ...(it.s ? { slot: it.s } : {}), amount: amountOf(r.portion, r.recipe), planned: isPlanned, eaten, ...(via ? { via } : {}) };
    });
    const t = plannedNotEaten({ cfg: { diet: i.diet, bwGoal: undefined }, entries: [...i.entries], recipes, body: [], today: i.today }, day);
    days.push({ day, items, plannedKcal: t.kcal, plannedProtein: t.protein, withoutNumbers: t.itemsWithoutNumbers });
  }
  const ids = plannedShoppingIds(i.diet, shoppingDays(window, i.today), i.today, recipes, [...i.entries]);
  const need = shoppingNames(ids, recipes, i.grocery, i.month);
  const notes: string[] = [];
  if (i.shoppingCapped) notes.push('Your Shopping list was cut off after 500 items, so some ingredients you own may show as missing.');
  if (days.some(d => d.day.slice(0, 7) !== i.today.slice(0, 7))) notes.push('Only this month\'s Shopping lines are counted (as Week to Shopping does), so ingredients you bought for next month may show as missing for the days shown there.');
  const out: PlanFacts = {
    from: window[0] ?? i.today, to: window[window.length - 1] ?? i.today, days,
    prep: [...prep.values()].map(p => ({ name: p.name, portions: Math.round(p.portions * 10) / 10, amount: amountOf(Math.round(p.portions * 10) / 10, p.recipe), days: p.days, dayCount: p.days.length })),
    toBuy: { ...(notes.length ? { notes } : {}), names: need.names.slice(0, MAX_TO_BUY), count: need.names.length, more: Math.max(0, need.names.length - MAX_TO_BUY), alreadyOnShopping: need.already },
  };
  if (!days.length) { out.nothingShown = true; out.note = 'nothing is on the plan in this window (no planned, available, snack or repeat item is shown)'; }
  return out;
}
