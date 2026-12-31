import type { Tip } from '../types.ts';

// Brief board-tip-of-the-day: the one pinned tip the Board shows today. Pure, so the strip only wires it.
// The pick is an index into the pinned list, so pinning, unpinning or adding a tip can change today's pick (accepted in the brief).

/** The device key that holds the date the strip was hidden for (the Board's other hints keep theirs the same way). */
export const TIP_HIDE_KEY = 'hidetipday';

/** The pinned tips in stored list order. */
export const pinnedTips = (list: readonly Tip[] | undefined): Tip[] => (list ?? []).filter(t => t.pin);

/** Whole days from 1970-01-01 to the calendar date `YYYY-MM-DD`, counted on the date alone (no clock, no time zone), so a daylight-saving change never skips or repeats a day. NaN for a bad key. */
export function dayNumber(dateKey: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return NaN;
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
}

/** The pinned tip for a calendar date (the person's local date): number `dayNumber mod count` of the pinned tips in list order; null when none is pinned or the date is bad. */
export function tipOfDay(pinned: readonly Tip[], dateKey: string): Tip | null {
  const n = dayNumber(dateKey);
  if (!pinned.length || Number.isNaN(n)) return null;
  return pinned[((n % pinned.length) + pinned.length) % pinned.length] ?? null;
}

/** True while the strip is hidden: the stored date is today's. */
export const tipHiddenToday = (stored: unknown, dateKey: string): boolean => stored === dateKey;
