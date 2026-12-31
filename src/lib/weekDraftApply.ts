import type { PlanItem, Recipe } from '../types.ts';
import { MAX_PLAN_ITEMS, plannedCount, samePlanItem } from '../shared/diet.js';
import { MAX_REPEAT_DAYS, MAX_WEEK_AHEAD, MAX_WEEK_ITEMS, portionOf, slotHeld, type WeekDraftItem, type WeekSkip } from '../shared/weekDraft.js';
import { shiftDay } from './dietLog.js';
import { addItem, canBePlanned, type Plan } from './dietPlan.js';

// Writes a week draft into the plan (brief assistant-week-draft, ADR 203). Pure: it returns the new plan or an error and changes nothing itself; the store action `addWeekDraft` is the only caller that stores it.
// It runs when the person taps Add to plan, so every cap is checked against the plan as it is then (it may have changed since the draft was made, on this or another device).

export interface AddedItem { day: string; item: PlanItem }
export type WeekDraftApplied = { ok: true; plan: Plan; added: AddedItem[]; skipped: WeekSkip[] } | { ok: false; error: string };

/** What the check needs besides the plan: today, the daily snack list and drink ids (they change what counts towards a day's 8) and the ids of the person's recipes (a recipe deleted since is skipped). */
export interface ApplyContext { today: string; recipeIds: ReadonlySet<string>; snacks?: readonly { id: string }[]; drinks?: ReadonlySet<string> }

const dayName = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
export const recipeIdsOf = (recipes: readonly Pick<Recipe, 'id'>[]): Set<string> => new Set(recipes.map(r => r.id));

/** `plan` with every usable line of `items` added as a planned item of its meal, or an error text and nothing changed. A line is skipped (and listed) when its day is past or out of reach, its recipe is gone, its meal
 *  now holds something, or its recipe would pass 4 days; a day that would hold more than 8 planned things, or a plan that cannot store a line, fails the whole draft. */
export function applyWeekDraft(plan: Plan, items: readonly WeekDraftItem[], ctx: ApplyContext): WeekDraftApplied {
  if (!items.length || items.length > MAX_WEEK_ITEMS) return { ok: false, error: 'There is nothing in this draft to add.' };
  const last = shiftDay(ctx.today, MAX_WEEK_AHEAD);
  const skipped: WeekSkip[] = [];
  const added: AddedItem[] = [];
  const daysOf = new Map<string, Set<string>>();
  let work = plan;
  const planned = new Map<string, number>();
  for (const it of items) {
    if (it.day < ctx.today || it.day > last || !ctx.recipeIds.has(it.id)) { skipped.push({ day: it.day, slot: it.slot, why: 'filled' }); continue; }
    if (slotHeld(work[it.day], it.slot) || added.some(a => a.day === it.day && a.item.s === it.slot)) { skipped.push({ day: it.day, slot: it.slot, why: 'filled' }); continue; }
    if (!daysOf.get(it.id)?.has(it.day) && (daysOf.get(it.id)?.size ?? 0) >= MAX_REPEAT_DAYS) { skipped.push({ day: it.day, slot: it.slot, why: 'repeat' }); continue; }
    const x = portionOf(it.x);
    const item: PlanItem = { k: 'r', id: it.id, ...(x !== 1 ? { x } : {}), s: it.slot };
    const counts = canBePlanned(item, ctx.snacks, ctx.drinks);
    const have = planned.get(it.day) ?? plannedCount(work[it.day] ?? [], ctx.snacks, ctx.drinks);
    if (counts && have >= MAX_PLAN_ITEMS) return { ok: false, error: `${dayName(it.day)} now holds ${MAX_PLAN_ITEMS} planned things. Nothing was added.` };
    const marked: PlanItem = counts ? { ...item, p: true } : item;
    const made = addItem(work, it.day, marked, ctx.today, ctx.snacks, ctx.drinks);
    if (made.plan === null) {
      if ((work[it.day] ?? []).some(i => samePlanItem(i, marked))) { skipped.push({ day: it.day, slot: it.slot, why: 'filled' }); continue; } // the same food is already in that meal (available): left as it is
      return { ok: false, error: `${made.error} Nothing was added.` };
    }
    work = made.plan;
    if (counts) planned.set(it.day, have + 1);
    (daysOf.get(it.id) ?? daysOf.set(it.id, new Set()).get(it.id)!).add(it.day);
    added.push({ day: it.day, item: marked });
  }
  if (!added.length) return { ok: false, error: 'Nothing could be added: those meals are already planned or out of reach.' };
  return { ok: true, plan: work, added, skipped };
}

/** `plan` without the items an Add to plan put there and nothing else: each is found by its meal and recipe on its day (a day never holds two alike) and left alone when it is gone, was eaten since, or the day was emptied. `removed` is how many went. */
export function undoWeekDraft(plan: Plan, added: readonly AddedItem[]): { plan: Plan; removed: number } {
  let removed = 0;
  const next: Plan = { ...plan };
  for (const a of added) {
    const list = next[a.day];
    const at = list?.findIndex(i => samePlanItem(i, a.item) && !i.e?.length) ?? -1;
    if (!list || at < 0) continue;
    const rest = list.filter((_, i) => i !== at);
    if (rest.length) next[a.day] = rest; else delete next[a.day];
    removed++;
  }
  return { plan: next, removed };
}
