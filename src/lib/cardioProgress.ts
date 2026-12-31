/* What Progress draws for cardio (brief cardio-logging, PR 2): minutes per week over the last twelve weeks, and for each cardio exercise its pace per km (only sessions with a distance),
   its average heart rate at the effort it was logged at most (only sessions with a heart rate) and its last few sessions. A series with no points is left out, so the screen hides that chart.
   Pure: the component only draws it. */
import type { Logs } from '../types.ts';
import { addDays, weekStartOf, ymd } from '../shared/dates.js';
import { cardioEfforts, cardioEntries, cardioHeartRateAt, cardioLine, cardioMinutesByWeek, cardioPace, cardioSeconds, cardioSetOf, isCardioEntry, type CardioPoint } from './cardio.js';
import { inZone } from '../shared/hrZones.js';
import { isSkipMark } from './skipMark.js';

const pos = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null);
export const CARDIO_WEEKS = 12;
export const CARDIO_RECENT = 5;
export const ZONE_TREND_WINDOW = 5;

/** What the zone line needs: the target zone of each exercise (from its current target) and the max heart rate in use. */
export type ZoneInput = { max: number | null; zoneOf: (ex: string) => number | null };

/** Sessions with a heart rate judged against `zone`, oldest first, then the running in-zone share (percent) over the last `ZONE_TREND_WINDOW`. */
export function zoneView(entries: readonly { d: string; hr: number | null }[], zone: number, max: number | null): CardioExerciseView['zone'] {
  if (max == null) return null;
  const judged = entries.filter(e => e.hr != null).sort((a, b) => a.d.localeCompare(b.d)).map(e => ({ d: e.d, ok: inZone(e.hr, zone, max) === 'in' })); // sort-ok: ISO date strings
  if (!judged.length) return null;
  const share = judged.map((e, i) => { const w = judged.slice(Math.max(0, i - ZONE_TREND_WINDOW + 1), i + 1); return { d: e.d, v: Math.round((100 * w.filter(x => x.ok).length) / w.length) }; });
  return { zone, inZone: judged.filter(x => x.ok).length, judged: judged.length, share };
}

export type CardioExerciseView = {
  ex: string; name: string; sessions: number;
  pace: CardioPoint[]; heartRate: CardioPoint[]; heartRateEffort: number | null;
  recent: { d: string; line: string }[];
  /** Brief cardio-zones: only for an exercise whose target names a zone and that has sessions with a heart rate, with a max known. `share` is the in-zone share of the last `ZONE_TREND_WINDOW` judged sessions at each session. */
  zone: { zone: number; inZone: number; judged: number; share: CardioPoint[] } | null;
};
export type CardioProgressView = { weeks: CardioPoint[]; exercises: CardioExerciseView[] };

/** The Sunday keys of the last `n` weeks ending with the week of `today`, oldest first. */
export function recentWeekKeys(today: Date, n = CARDIO_WEEKS): string[] {
  const start = weekStartOf(today);
  return Array.from({ length: n }, (_, i) => ymd(addDays(start, -7 * (n - 1 - i))));
}

/** The view, or null when no cardio was ever logged (the section is not drawn). A week with no minutes is left out of the weekly series. */
export function cardioProgressOf(logs: Logs, today: Date, nameOf: (ex: string) => string, zones?: ZoneInput): CardioProgressView | null {
  if (!cardioEntries(logs).length) return null;
  const keys = recentWeekKeys(today);
  const mins = cardioMinutesByWeek(logs, keys);
  const weeks = keys.filter(k => mins[k]! > 0).map(k => ({ d: k, v: mins[k]! }));
  const exercises: CardioExerciseView[] = Object.keys(logs).map((ex): CardioExerciseView | null => {
    const L = (logs[ex] || []).filter(e => isCardioEntry(e) && !isSkipMark(e));
    if (!L.length) return null;
    const effort = cardioEfforts(L)[0]?.effort ?? null;
    const tz = zones ? zones.zoneOf(ex) : null;
    return {
      zone: tz != null && zones ? zoneView(L.map(e => ({ d: e.d, hr: pos(cardioSetOf(e).hr) })), tz, zones.max) : null,
      ex, name: nameOf(ex), sessions: L.length, pace: cardioPace(L), heartRate: effort == null ? [] : cardioHeartRateAt(L, effort), heartRateEffort: effort,
      recent: [...L].sort((a, b) => b.d.localeCompare(a.d)).slice(0, CARDIO_RECENT).map(e => ({ d: e.d, line: cardioLine(e) || `${Math.round(cardioSeconds(e) / 60)} min` })), // sort-ok: ISO date strings
    };
  }).filter((x): x is CardioExerciseView => !!x).sort((a, b) => (b.recent[0]!.d).localeCompare(a.recent[0]!.d) || a.name.localeCompare(b.name)); // sort-ok: ISO dates, then names
  return { weeks, exercises };
}
