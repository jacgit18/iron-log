// The Board's + Add menu (brief merged-board, part 3): which weekday it adds a stretch for, what its items say, and what the stretch form starts with.
// A Board column is `Day 1..7` counted from Sunday, so column `d` is weekday `d - 1` (the same rule as mergedDay.ts).
import type { StretchPhase } from '../types.ts';
import { PHASE_HEAD, STRETCH_DAYS } from './stretches.js';
import { DAY_NAMES } from '../shared/dates.js';

export type AddItem = { key: StretchPhase; label: string; phase: StretchPhase; days: number[] };

/** The weekday (0 = Sunday) the menu adds for: the selected day on a phone, today on a wide screen where all seven days show. `col` is the phone's selected column. Null when neither is a day. */
export function addWeekday(wide: boolean, col: number, todayWeekday: number): number | null {
  const d = wide ? todayWeekday : col - 1;
  return Number.isInteger(d) && d >= 0 && d < STRETCH_DAYS ? d : null;
}

/** The menu's items for one weekday: a Pre-workout and a Post-workout stretch, each opening the form already set to that phase and Pick days with that weekday. */
export const addItems = (weekday: number): AddItem[] =>
  (['dynamic', 'static'] as const).map(phase => ({ key: phase, label: `${PHASE_HEAD[phase]} stretch, ${DAY_NAMES[weekday]}`, phase, days: [weekday] }));

/** The modal payload for a menu item. */
export const addPayload = (it: Pick<AddItem, 'phase' | 'days'>) => ({ type: 'stretch' as const, phase: it.phase, days: it.days });

/** The days a new stretch form starts with: a clean list of weekdays from the payload (anything else is dropped); empty means no preset, so the form starts at Every day. */
export function presetDays(days: unknown): number[] {
  if (!Array.isArray(days)) return [];
  return [...new Set(days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d < STRETCH_DAYS))].sort((a, b) => a - b);
}
