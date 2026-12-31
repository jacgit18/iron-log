import type { LogEntry } from '../types.ts';
import { addDays, parseDate, ymd } from '../shared/dates.js';
import { isSkipMark } from './skipMark.js';
import { entryWeek } from './trends.js';

/** How many weeks back the summary looks, this week included. */
export const SKIP_WINDOW_WEEKS = 8;
/** Skipped in at least this many weeks of the window before the line shows. */
export const SKIP_MIN_WEEKS = 2;

export type SkipSummary = { skipped: number; of: number };

/** Weeks skipped in the last `window` weeks (this one included) for one exercise, from its unfiltered entries; null under the threshold.
 *  `of` is clamped so a newer exercise is not judged against weeks before its first entry. Several marks in one week count once, and a week with any other entry of the exercise (a session or a check-off) is not a skipped week (doing it undid the skip). `week.skipped` keeps the flag, so Trends' "This week" tile can still count that skip; the two are allowed to differ. */
export function skipSummary(entries: readonly LogEntry[], currentWeek: string, window = SKIP_WINDOW_WEEKS, min = SKIP_MIN_WEEKS): SkipSummary | null {
  if (!entries.length) return null;
  const oldest = ymd(addDays(parseDate(currentWeek), -7 * (window - 1)));
  const skippedWeeks = new Set<string>(); const doneWeeks = new Set<string>(); let first = currentWeek;
  entries.forEach(e => {
    const k = entryWeek(e); if (k < first) first = k;
    if (k < oldest || k > currentWeek) return;
    if (isSkipMark(e)) skippedWeeks.add(k); else doneWeeks.add(k);
  });
  doneWeeks.forEach(k => skippedWeeks.delete(k));
  if (skippedWeeks.size < min) return null;
  const start = first > oldest ? first : oldest;
  const of = Math.round((parseDate(currentWeek).getTime() - parseDate(start).getTime()) / (7 * 864e5)) + 1; // DST-safe: rounded
  return { skipped: skippedWeeks.size, of };
}

/** The muted line for the card, or null. */
export const skipSummaryLine = (s: SkipSummary | null): string | null => (s ? `Skipped ${s.skipped} of the last ${s.of} weeks` : null);
