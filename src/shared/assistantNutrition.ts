import type { BodyEntry, Cfg, DietEntry, PlanItem, PlanSlot, Recipe } from '../types.ts';
import { effectivePlan } from '../lib/dailySnacks.js';
import { hasMacros, missingCarbsFat, servingNumbers, shiftDay, totalsFor } from '../lib/dietLog.js';
import { canBePlanned, dayTotals, inWindow, isEaten, resolve } from '../lib/dietPlan.js';
import { recommend, targetsFor } from '../lib/dietTarget.js';
import { recommendInputs } from '../lib/manageTargets.js';
import { drinkIdsOf, isEatable } from '../lib/recipeUses.js';
import { weekStartOf, parseDate, ymd } from './dates.js';
import { MAX_PLAN_AHEAD, RETAIN_DAYS } from './diet.js';
import { foodFact } from './mealDraft.js';

// What the assistant may know about nutrition (brief assistant-nutrition-read, ADR 198): day totals and targets, worked out by the app's own diet helpers, never the names of what was eaten and never a
// vitamin or mineral. Pure: the server loads the rows, these functions answer. Every figure is rounded as the Nutrition board rounds it (calories whole, grams one decimal), so a quoted figure equals the board's.

/** What the functions read: the person's settings document (targets, plan, goal weight), the diet log, the saved foods, the body weights (only to work out the recommended target, as the board does) and today. */
export interface NutritionInput { cfg: Pick<Cfg, 'diet' | 'bwGoal'>; entries: readonly DietEntry[]; recipes: readonly Recipe[]; body: readonly BodyEntry[]; today: string }

/** `typed`: every calorie and protein target in force was typed; `recommended`: none was (the app worked them out from the goal and latest weight, so they can reveal those numbers); `mixed`: some were typed and some worked out; `none`: no target. */
export type TargetsFrom = 'typed' | 'recommended' | 'mixed' | 'none';
export interface NutritionTargets { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null }
export interface NutritionDayFacts {
  day: string;
  kind: 'past' | 'today' | 'future';
  eaten: { kcal: number; protein: number; carbs: number; fat: number; entries: number };
  /** True when an entry of the day has no carbs or fat entered, so those two totals are partial. */
  carbsFatMissing: boolean;
  /** Planned things not yet eaten (an item ticked eaten is already in `eaten`, never counted twice). Absent for a day before today (the plan keeps no past days). */
  planned?: { kcal: number; protein: number; items: number; itemsWithoutNumbers: number };
  targets: NutritionTargets;
  targetsFrom: TargetsFrom;
  /** Target minus eaten minus planned-not-eaten, signed so over shows. Today and days ahead only; a field is null when its target is, and the whole is absent with no target at all. */
  left?: { kcal: number | null; protein: number | null };
  nothingLogged?: true;
}
export interface NutritionWeekDay { day: string; kind: 'past' | 'today' | 'future'; eaten: { kcal: number; protein: number }; planned?: { kcal: number; protein: number }; nothingLogged?: true }
export interface NutritionWeekFacts {
  weeks: number;
  days: NutritionWeekDay[];
  /** Completed days only (before today). */
  daysCounted: number;
  /** Completed days that have food. Today's unfinished day is never in it, nor in the average or the protein count. */
  daysWithFood: number;
  /** What today has so far, shown on its own; null when nothing is logged today. */
  todaySoFar: { kcal: number; protein: number } | null;
  /** Over completed days with food only; null when none has food. */
  averageEaten: { kcal: number; protein: number } | null;
  /** Days whose eaten protein reached the target; null with no protein target. */
  daysAtProtein: number | null;
  targets: { kcal: number | null; protein: number | null };
  targetsFrom: TargetsFrom;
}
export interface RemainingFood { id: string; name: string; unit: string; usualAmount: number; why: string }
/** What a suggestion may add up to: the calories left that day and each returned food's calories for one unit. Kept on the server only, never sent to the model; `capDraftKcal` enforces it on a draft. */
export interface RemainingBudget { leftKcal: number | null; foods: Record<string, { name: string; perUnitKcal: number }> }
export type RemainingResult = { day: string; foods: RemainingFood[]; reason?: string } | { error: string };

export const WHY_PROTEIN = 'covers most of the protein left';
export const WHY_LIGHT = 'a light fit for the calories left';
export const WHY_USUAL = 'your usual for this meal';
export const MAX_REMAINING = 8;
export const MAX_WEEKS = 8;

const r1 = (n: number): number => Math.round(n * 10) / 10;
const kindOf = (day: string, today: string): 'past' | 'today' | 'future' => (day < today ? 'past' : day === today ? 'today' : 'future');
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && ymd(parseDate(v)) === v;

/** The reason a day cannot be read, or null: not a date, more than 400 days back, or past the plan window. */
export function dayRefusal(day: unknown, today: string): string | null {
  if (!isDay(day)) return 'day must be a real date, YYYY-MM-DD';
  const oldest = shiftDay(today, -RETAIN_DAYS), last = shiftDay(today, MAX_PLAN_AHEAD);
  if (day < oldest) return `That day is more than ${RETAIN_DAYS} days back; the earliest day I can read is ${oldest}.`;
  if (day > last) return `That day is beyond the plan window; the last day I can read is ${last}.`;
  return null;
}

/** The targets in force, exactly as the Nutrition board works them out: typed ones first, else the recommendation from the goal and the latest logged weight. */
export function nutritionTargets(i: Pick<NutritionInput, 'cfg' | 'body' | 'today'>): { targets: NutritionTargets; from: TargetsFrom } {
  const { latest, goalLb, weeksLeft } = recommendInputs(i.cfg.bwGoal, [...i.body], parseDate(i.today));
  const t = targetsFor(i.cfg.diet, recommend(goalLb, latest, weeksLeft, i.cfg.diet));
  const targets = { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat };
  const inForce = ([['kcal', t.kcal], ['protein', t.protein]] as const).filter(([, v]) => v !== null).map(([k]) => t.typed[k]);
  const from: TargetsFrom = !inForce.length ? 'none' : inForce.every(Boolean) ? 'typed' : inForce.some(Boolean) ? 'mixed' : 'recommended';
  return { targets, from };
}

/** Planned things not yet eaten on a day, as the board shows the plan (saved daily snacks and repeats included): only items marked planned count, a ticked one is already in the log. */
export function plannedNotEaten(i: NutritionInput, day: string): NonNullable<NutritionDayFacts['planned']> {
  const diet = i.cfg.diet;
  const items: PlanItem[] = effectivePlan(diet, [day], i.today, i.recipes)[day] ?? [];
  const eatenToday = i.entries.filter(e => e.d === day);
  const drinks = drinkIdsOf(i.recipes);
  const open = items.filter(it => it.p === true && canBePlanned(it, diet?.snacks, drinks) && !isEaten(it, eatenToday));
  const meals = diet?.meals ?? [], moved = diet?.mealsMoved ?? {};
  const t = dayTotals(open, [...i.recipes], meals, moved);
  const gone = open.filter(it => resolve(it, [...i.recipes], meals, moved).gone).length; // a removed food is "without numbers", never zero calories
  return { kcal: Math.round(t.kcal), protein: r1(t.protein), items: open.length, itemsWithoutNumbers: t.without + gone };
}

/** One day: eaten (from the log), planned and not yet eaten, the targets and what is left. Null `error` text when the day cannot be read. */
export function nutritionDay(i: NutritionInput, rawDay?: unknown): NutritionDayFacts | { error: string } {
  const day = rawDay === undefined || rawDay === null || rawDay === '' ? i.today : rawDay;
  const bad = dayRefusal(day, i.today);
  if (bad) return { error: bad };
  return dayFacts(i, day as string);
}

function dayFacts(i: NutritionInput, day: string): NutritionDayFacts {
  const kind = kindOf(day, i.today);
  const tot = totalsFor([...i.entries], day);
  const { targets, from } = nutritionTargets(i);
  const out: NutritionDayFacts = {
    day, kind,
    eaten: { kcal: Math.round(tot.kcal), protein: r1(tot.protein), carbs: r1(tot.carbs), fat: r1(tot.fat), entries: tot.count },
    carbsFatMissing: tot.count > 0 && missingCarbsFat([...i.entries], day),
    targets, targetsFrom: from,
  };
  if (kind !== 'past') {
    const planned = plannedNotEaten(i, day);
    out.planned = planned;
    if (targets.kcal !== null || targets.protein !== null) {
      out.left = {
        kcal: targets.kcal === null ? null : Math.round(targets.kcal - out.eaten.kcal - planned.kcal),
        protein: targets.protein === null ? null : r1(targets.protein - out.eaten.protein - planned.protein),
      };
    }
  }
  if (kind !== 'future' && tot.count === 0) out.nothingLogged = true;
  return out;
}

/** The week containing today (Sunday to Saturday) and, with `weeks`, the weeks before it. The average, `daysWithFood` and the protein count cover completed days (before today) that have food, so today's half-eaten day never drags them down; today is shown on its own as `todaySoFar`. A planned future day never enters either. */
export function nutritionWeek(i: NutritionInput, rawWeeks?: unknown): NutritionWeekFacts {
  const weeks = typeof rawWeeks === 'number' && Number.isFinite(rawWeeks) ? Math.min(MAX_WEEKS, Math.max(1, Math.trunc(rawWeeks))) : 1;
  const sunday = ymd(weekStartOf(parseDate(i.today)));
  const days: NutritionWeekDay[] = [];
  const { targets, from } = nutritionTargets(i);
  for (let w = weeks - 1; w >= 0; w--) {
    for (let k = 0; k < 7; k++) {
      const day = shiftDay(sunday, -7 * w + k);
      const f = dayFacts(i, day);
      days.push({ day, kind: f.kind, eaten: { kcal: f.eaten.kcal, protein: f.eaten.protein }, ...(f.planned ? { planned: { kcal: f.planned.kcal, protein: f.planned.protein } } : {}), ...(f.nothingLogged ? { nothingLogged: true as const } : {}) });
    }
  }
  const counted = days.filter(d => d.kind === 'past');
  const withFood = counted.filter(d => !d.nothingLogged);
  const todayRow = days.find(d => d.kind === 'today');
  const avg = (pick: (d: NutritionWeekDay) => number) => withFood.reduce((a, d) => a + pick(d), 0) / withFood.length;
  return {
    weeks, days, daysCounted: counted.length, daysWithFood: withFood.length,
    todaySoFar: todayRow && !todayRow.nothingLogged ? { kcal: todayRow.eaten.kcal, protein: todayRow.eaten.protein } : null,
    averageEaten: withFood.length ? { kcal: Math.round(avg(d => d.eaten.kcal)), protein: r1(avg(d => d.eaten.protein)) } : null,
    daysAtProtein: targets.protein === null ? null : withFood.filter(d => d.eaten.protein >= targets.protein!).length,
    targets: { kcal: targets.kcal, protein: targets.protein }, targetsFrom: from,
  };
}

const SLOTS: readonly PlanSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/** The saved foods that best fit what is left of a day (today or ahead), best first, at most 8: id, name, unit, usual amount and a fixed reason, never a number. A food with no numbers, or whose usual amount would take the day past its calorie target, is left out. */
export const foodsForRemaining = (i: NutritionInput, rawDay?: unknown, rawSlot?: unknown): RemainingResult => foodsWithBudget(i, rawDay, rawSlot).result;

/** `foodsForRemaining` and the budget behind it (see `RemainingBudget`). */
export function foodsWithBudget(i: NutritionInput, rawDay?: unknown, rawSlot?: unknown): { result: RemainingResult; budget: RemainingBudget | null } {
  const day = rawDay === undefined || rawDay === null || rawDay === '' ? i.today : rawDay;
  const bad = dayRefusal(day, i.today);
  if (bad) return { result: { error: bad }, budget: null };
  const d = day as string;
  const none = (reason: string) => ({ result: { day: d, foods: [], reason } as RemainingResult, budget: null });
  if (d < i.today) return none('that day is over');
  const facts = dayFacts(i, d);
  const left = facts.left;
  if (!left) return none('no target set');
  if ((left.kcal !== null && left.kcal <= 0) || (left.kcal === null && left.protein !== null && left.protein <= 0)) return none('nothing left to fill');
  const slot = SLOTS.find(s => s === rawSlot);
  const scored = i.recipes.filter(r => isEatable(r) && hasMacros(r)).flatMap(r => {
    const usual = r.usual ?? 1;
    const nums = servingNumbers(r, usual);
    if (!nums) return [];
    if (left.kcal !== null && nums.kcal > left.kcal) return []; // never an amount that takes the day over the calorie target
    const proteinShare = left.protein !== null && left.protein > 0 ? Math.min(nums.p, left.protein) / left.protein : 0;
    return [{ r, proteinShare, perUnitKcal: nums.kcal / usual, fit: slot !== undefined && r.meal === slot }];
  });
  if (!scored.length) return none('no saved foods with numbers');
  scored.sort((a, b) => Number(b.fit) - Number(a.fit) || b.proteinShare - a.proteinShare || a.r.n.localeCompare(b.r.n) || a.r.id.localeCompare(b.r.id)); // sort-ok: protein fit first, then A to Z by name and id so the order is stable
  const top = scored.slice(0, MAX_REMAINING);
  const foods = top.map(({ r, proteinShare, fit }) => {
    const f = foodFact(r);
    return { id: f.id, name: f.name, unit: f.unit, usualAmount: f.usual, why: fit ? WHY_USUAL : proteinShare >= 0.5 ? WHY_PROTEIN : WHY_LIGHT };
  });
  return { result: { day: d, foods }, budget: { leftKcal: left.kcal, foods: Object.fromEntries(top.map(t => [t.r.id, { name: t.r.n, perUnitKcal: t.perUnitKcal }])) } };
}

/** The draft lines that fit what is left, in order: a line is dropped once the running calories (its amount times the food's calories for one unit) would pass the day's calories left, whatever the model drafted. Foods the budget does not know (found by name, not suggested) and a day with no calorie target are never dropped. */
export function capDraftKcal<T extends { id: string; amount: number }>(lines: readonly T[], budget: RemainingBudget | null): { kept: T[]; leftOut: string[] } {
  if (!budget || budget.leftKcal === null) return { kept: [...lines], leftOut: [] };
  let used = 0;
  const kept: T[] = [], leftOut: string[] = [];
  for (const l of lines) {
    const f = budget.foods[l.id];
    const cost = f ? f.perUnitKcal * l.amount : 0;
    if (f && used + cost > budget.leftKcal) leftOut.push(f.name);
    else { used += cost; kept.push(l); }
  }
  return { kept, leftOut };
}
