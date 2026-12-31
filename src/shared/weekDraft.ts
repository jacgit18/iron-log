import type { PlanItem } from '../types.ts';
import { MAX_DIET_NAME, MAX_PLAN_ITEMS, isDailySnackItem, isDrinkItem, plannedCount } from './diet.js';
import { MAX_NOT_SAVED, MEAL_SLOTS, type MealSlot } from './mealDraft.js';
import { drinkIdsOf } from '../lib/recipeUses.js';

export { drinkIdsOf }; // server/ may import only from src/shared (ADR 015): the drink set the draft needs comes through here

// The assistant's week draft (brief assistant-week-draft, ADR 203): the model proposes saved recipes for meals on days of the next two weeks. The draft is a list of
// day, meal, saved-food id and portion and nothing else: no calorie, protein or other number crosses this seam in either direction (the card works the day totals out itself
// with the board's own `dayTotals`). Pure and shared by the server (which checks what the model sent) and the page (which checks what it got). Writes nothing.

/** The most items one draft holds (a week of four meals a day). */
export const MAX_WEEK_ITEMS = 28;
/** The last day a draft may reach, counted from today (14 days in all). */
export const MAX_WEEK_AHEAD = 13;
/** One recipe may be on at most this many different days of a draft (batch cooking). */
export const MAX_REPEAT_DAYS = 4;
export const MIN_PORTION = 0.5;
export const MAX_PORTION = 10;
const MAX_NOT_SAVED_NAME = 60;

export interface WeekDraftItem { day: string; slot: MealSlot; id: string; x: number }
/** Why an item was left out (`gone`: its day is past or out of reach, or its recipe was deleted, found only when Add to plan runs): its meal already holds something (or an earlier line of the draft), its day already holds 8 planned things, or its recipe is already on 4 days. */
export type WeekSkipWhy = 'filled' | 'full' | 'repeat' | 'gone';
export interface WeekSkip { day: string; slot: MealSlot; why: WeekSkipWhy }
export interface WeekDraftEvent {
  items: WeekDraftItem[];
  /** The model's name for the draft, shown in the card's heading. */
  name?: string;
  /** Foods it could not match, as the person said them. */
  notSaved: string[];
  /** Lines the server left out and why (at most MAX_WEEK_ITEMS). */
  skipped: WeekSkip[];
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const dayNumber = (d: string): number => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
const roundHalf = (n: number): number => Math.round(n * 2) / 2;
export const portionOf = (v: number): number => Math.min(MAX_PORTION, Math.max(MIN_PORTION, roundHalf(v)));

/** What the stored plan already holds, for the checks that need it: the plan, the daily snack list and the drink ids (both only change what counts towards a day's 8). */
export interface PlanSeen { plan: Record<string, PlanItem[]>; snacks?: readonly { id: string }[]; drinks?: ReadonlySet<string> }

/** Whether a stored item makes its meal "not empty": planned or eaten. An available item that is not planned leaves the meal free. */
export const holdsMeal = (i: PlanItem): boolean => i.p === true || !!i.e?.length;
export const slotHeld = (list: readonly PlanItem[] | undefined, slot: MealSlot): boolean => !!list?.some(i => i.s === slot && holdsMeal(i));

/** What the model's `propose_week` input becomes: only ids a lookup showed in this question, a day from today to 13 days on, one of the four meals, a portion clamped to 0.5 to 10 in halves, at most 28 lines,
 *  one line a day and meal, and (against `seen`, the plan as stored) never a meal that is already held, a day pushed past 8 planned things, or a recipe on a fifth day. Every line left out is counted in `dropped`
 *  (a line that is not usable at all) or listed in `event.skipped` (a rule above). `event` is null when no line was kept (no card is made). ADR 133 pattern: an id the model was not shown never gets through. */
export function cleanWeekDraft(raw: unknown, shown: ReadonlySet<string>, today: string, seen?: PlanSeen): { event: WeekDraftEvent | null; dropped: number } {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const input = Array.isArray(o.items) ? o.items : [];
  const items: WeekDraftItem[] = [];
  const skipped: WeekSkip[] = [];
  const daysOf = new Map<string, Set<string>>(); // recipe id to the days it is on
  const planned = new Map<string, number>(); // day to planned things it holds (stored, plus kept lines)
  let dropped = 0;
  const last = isDay(today) ? dayNumber(today) + MAX_WEEK_AHEAD : NaN;
  for (const it of input) {
    const rec = it && typeof it === 'object' && !Array.isArray(it) ? (it as Record<string, unknown>) : null;
    const id = rec?.food_id, day = rec?.day, slot = MEAL_SLOTS.find(s => s === rec?.slot), portion = rec?.portion;
    if (items.length + skipped.length >= MAX_WEEK_ITEMS || typeof id !== 'string' || !shown.has(id) || !isDay(day) || !isDay(today) || dayNumber(day) < dayNumber(today) || dayNumber(day) > last || !slot || typeof portion !== 'number' || !Number.isFinite(portion)) { dropped++; continue; }
    const stored = seen?.plan[day];
    const counts = !isDailySnackItem({ k: 'r', id, s: slot }, seen?.snacks) && !isDrinkItem({ k: 'r', id, s: slot }, seen?.drinks); // a drink or a daily snack never counts towards a day's 8 (as in Add to plan)
    let why: WeekSkipWhy | null = null;
    if (slotHeld(stored, slot) || items.some(k => k.day === day && k.slot === slot)) why = 'filled';
    else if (counts && (planned.get(day) ?? (stored ? plannedCount(stored, seen?.snacks, seen?.drinks) : 0)) >= MAX_PLAN_ITEMS) why = 'full';
    else if (!daysOf.get(id)?.has(day) && (daysOf.get(id)?.size ?? 0) >= MAX_REPEAT_DAYS) why = 'repeat';
    if (why) { skipped.push({ day, slot, why }); continue; }
    items.push({ day, slot, id, x: portionOf(portion) });
    (daysOf.get(id) ?? daysOf.set(id, new Set()).get(id)!).add(day);
    if (counts) planned.set(day, (planned.get(day) ?? (stored ? plannedCount(stored, seen?.snacks, seen?.drinks) : 0)) + 1);
  }
  if (!items.length) return { event: null, dropped: dropped + skipped.length };
  const name = typeof o.name === 'string' ? o.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_DIET_NAME) : '';
  const notSaved = (Array.isArray(o.notSaved) ? o.notSaved : []).filter((s): s is string => typeof s === 'string').map(s => s.replace(/\s+/g, ' ').trim().slice(0, MAX_NOT_SAVED_NAME)).filter(Boolean).slice(0, MAX_NOT_SAVED);
  return { event: { items, ...(name ? { name } : {}), notSaved, skipped }, dropped };
}

/** The same shape read back from a stream line or a kept conversation, field by field; anything else is null (the turn's text stays, the card does not). */
export function readWeekEvent(raw: unknown): WeekDraftEvent | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.items) || o.items.length < 1 || o.items.length > MAX_WEEK_ITEMS) return null;
  const items: WeekDraftItem[] = [];
  for (const l of o.items) {
    const r = l && typeof l === 'object' ? (l as Record<string, unknown>) : null;
    const slot = MEAL_SLOTS.find(s => s === r?.slot);
    if (!r || typeof r.id !== 'string' || !r.id || r.id.length > 100 || !isDay(r.day) || !slot || typeof r.x !== 'number' || !(r.x >= MIN_PORTION && r.x <= MAX_PORTION)) return null;
    items.push({ day: r.day, slot, id: r.id, x: r.x });
  }
  const skipped: WeekSkip[] = [];
  for (const l of (Array.isArray(o.skipped) ? o.skipped : []).slice(0, MAX_WEEK_ITEMS)) {
    const r = l && typeof l === 'object' ? (l as Record<string, unknown>) : null;
    const slot = MEAL_SLOTS.find(s => s === r?.slot), why = (['filled', 'full', 'repeat', 'gone'] as const).find(w => w === r?.why);
    if (r && isDay(r.day) && slot && why) skipped.push({ day: r.day, slot, why });
  }
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, MAX_DIET_NAME) : undefined;
  const notSaved = (Array.isArray(o.notSaved) ? o.notSaved : []).filter((s): s is string => typeof s === 'string').map(s => s.slice(0, MAX_NOT_SAVED_NAME)).slice(0, MAX_NOT_SAVED);
  return { items, ...(name ? { name } : {}), notSaved, skipped };
}
