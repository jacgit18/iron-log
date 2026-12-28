/* What Progress draws for cardio (brief cardio-logging, PR 2): minutes per week over the last twelve weeks, and for each cardio exercise its pace per km (only sessions with a distance),
   its average heart rate at the effort it was logged at most (only sessions with a heart rate) and its last few sessions. A series with no points is left out, so the screen hides that chart.
   Pure: the component only draws it. */
import type { Logs } from '../types.ts';
import { addDays, weekStartOf, ymd } from '../shared/dates.js';
import { cardioEfforts, cardioEntries, cardioHeartRateAt, cardioLine, cardioMinutesByWeek, cardioPace, cardioSeconds, isCardioEntry, type CardioPoint } from './cardio.js';
import { isSkipMark } from './skipMark.js';

export const CARDIO_WEEKS = 12;
export const CARDIO_RECENT = 5;

export type CardioExerciseView = {
  ex: string; name: string; sessions: number;
  pace: CardioPoint[]; heartRate: CardioPoint[]; heartRateEffort: number | null;
  recent: { d: string; line: string }[];
};
export type CardioProgressView = { weeks: CardioPoint[]; exercises: CardioExerciseView[] };

/** The Sunday keys of the last `n` weeks ending with the week of `today`, oldest first. */
export function recentWeekKeys(today: Date, n = CARDIO_WEEKS): string[] {
  const start = weekStartOf(today);
  return Array.from({ length: n }, (_, i) => ymd(addDays(start, -7 * (n - 1 - i))));
}

/** The view, or null when no cardio was ever logged (the section is not drawn). A week with no minutes is left out of the weekly series. */
export function cardioProgressOf(logs: Logs, today: Date, nameOf: (ex: string) => string): CardioProgressView | null {
  if (!cardioEntries(logs).length) return null;
  const keys = recentWeekKeys(today);
  const mins = cardioMinutesByWeek(logs, keys);
  const weeks = keys.filter(k => mins[k]! > 0).map(k => ({ d: k, v: mins[k]! }));
  const exercises: CardioExerciseView[] = Object.keys(logs).map((ex): CardioExerciseView | null => {
    const L = (logs[ex] || []).filter(e => isCardioEntry(e) && !isSkipMark(e));
    if (!L.length) return null;
    const effort = cardioEfforts(L)[0]?.effort ?? null;
    return {
      ex, name: nameOf(ex), sessions: L.length, pace: cardioPace(L), heartRate: effort == null ? [] : cardioHeartRateAt(L, effort), heartRateEffort: effort,
      recent: [...L].sort((a, b) => b.d.localeCompare(a.d)).slice(0, CARDIO_RECENT).map(e => ({ d: e.d, line: cardioLine(e) || `${Math.round(cardioSeconds(e) / 60)} min` })), // sort-ok: ISO date strings
    };
  }).filter((x): x is CardioExerciseView => !!x).sort((a, b) => (b.recent[0]!.d).localeCompare(a.recent[0]!.d) || a.name.localeCompare(b.name)); // sort-ok: ISO dates, then names
  return { weeks, exercises };
}
