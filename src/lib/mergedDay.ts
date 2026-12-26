/* What a Board day shows of the stretch list (brief merged-board, part 1). A Board column is `Day 1..7` and counts from Sunday = 1; the stretch days are 0..6 from Sunday,
   so column `d` is weekday `d - 1`. A workout swap moves workouts between columns, never the columns, so a stretch stays on its weekday whatever the workout does.
   Stretches are reference rows: nothing here reads a tick or a skipped flag, so those stored in an older week are ignored (ADR 168). */
import type { Stretch, StretchPhase, StretchTier, StretchWeek } from '../types.ts';
import { PHASES, STRETCH_DAYS, extrasOn, groupsOf } from './stretches.js';

export const weekdayOfCol = (col: number): number | null => (Number.isInteger(col) && col >= 1 && col <= STRETCH_DAYS ? col - 1 : null);

export type DayGroup = { phase: StretchPhase; tier: StretchTier; name: string };
export type MergedDay = {
  weekday: number;
  /** The list has stretches, so both sections draw (an empty one is a single line, never hidden). */
  sections: boolean;
  /** "Added for this day": one-day extras for this weekday. They sit above Pre-workout (no stored phase, ADR 166). */
  extras: StretchWeek['extra'];
  /** Every group shown in a section, Every day first and Occasional after it, the same order the section draws them in. */
  groups: Record<StretchPhase, DayGroup[]>;
};

/** The stretch half of Board column `col`, or null when nothing is shown there (an empty list with no extras for the day, or a column that is not a day). */
export function mergedDay(items: readonly Stretch[], week: Pick<StretchWeek, 'extra'>, col: number): MergedDay | null {
  const weekday = weekdayOfCol(col);
  if (weekday === null) return null;
  const extras = extrasOn(week as StretchWeek, weekday);
  const sections = items.length > 0;
  if (!sections && !extras.length) return null;
  const list = items as Stretch[];
  const groups = Object.fromEntries(PHASES.map(phase => [phase, (['primary', 'secondary'] as const).flatMap(tier => groupsOf(list, tier, tier === 'primary' ? weekday : undefined, phase).map(g => ({ phase, tier, name: g.name })))])) as Record<StretchPhase, DayGroup[]>;
  return { weekday, sections, extras, groups };
}
