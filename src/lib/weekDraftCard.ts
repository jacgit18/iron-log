import type { PlanItem, Recipe } from '../types.ts';
import { samePlanItem } from '../shared/diet.js';
import type { WeekDraftEvent, WeekSkip } from '../shared/weekDraft.js';
import { dayTotals } from './dietPlan.js';
import { fmtNum } from './dietLog.js';

// What the week draft card shows (brief assistant-week-draft, ADR 203): pure, so a unit test checks it. Names and day totals come from the person's own recipes and plan with the board's own `dayTotals`; no number comes from the model.

export interface WeekCardRow { slot: string; name: string; portion: string; gone: boolean }
export interface WeekCardDay { day: string; label: string; rows: WeekCardRow[]; totals: string }

const SLOT_ORDER = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** "Mon 4 Jan" for a YYYY-MM-DD day. */
export const dayLabel = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const portionText = (x: number, unit?: string): string => (x === 1 && !unit ? '1 portion' : `${fmtNum(x)} ${unit ? unit : x === 1 ? 'portion' : 'portions'}`);

/** Each day of the draft with its meals in order, and what the day's planned things add up to: the planned items already stored for that day that the draft does not repeat, plus the draft's own, through `dayTotals` (what the board shows once the draft is added). */
export function weekCardDays(event: WeekDraftEvent, recipes: readonly Recipe[], plan: Record<string, PlanItem[]>): WeekCardDay[] {
  const days = [...new Set(event.items.map(i => i.day))].sort(); // sort-ok: ISO dates
  return days.map(day => {
    const mine = event.items.filter(i => i.day === day).sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot)); // sort-ok: fixed meal order
    const items: PlanItem[] = mine.map(i => ({ k: 'r', id: i.id, ...(i.x !== 1 ? { x: i.x } : {}), s: i.slot, p: true }));
    const stored = (plan[day] ?? []).filter(s => s.p === true && !items.some(d => samePlanItem(d, s)));
    const t = dayTotals([...stored, ...items], recipes as Recipe[], []);
    const rows = mine.map(i => { const r = recipes.find(x => x.id === i.id); return { slot: cap(i.slot), name: r?.n ?? 'Removed', portion: portionText(i.x, r?.unit), gone: !r }; });
    return { day, label: dayLabel(day), rows, totals: `${fmtNum(t.kcal)} kcal · ${fmtNum(t.protein)} g protein${t.without ? ` · ${t.without} without calories` : ''}` };
  });
}

/** One plain line for a skipped line. */
export function skipText(s: WeekSkip): string {
  const what = `${dayLabel(s.day)} ${s.slot}`;
  if (s.why === 'gone') return `${what}: its day has passed or its recipe is gone`;
  return s.why === 'filled' ? `${what}: already planned` : s.why === 'full' ? `${what}: that day holds 8 planned things` : `${what}: a recipe repeats on at most 4 days`;
}
