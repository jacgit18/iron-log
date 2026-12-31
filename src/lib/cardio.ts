import type { LogEntry, LogSet, Logs, PhaseKey } from '../types.ts';
import { weekStartOf, ymd, parseDate } from '../shared/dates.js';
import { VERDICT_TEXT, type ZoneVerdict } from '../shared/hrZones.js';
import { isSkipMark } from './skipMark.js';

/* ---------- Cardio (brief cardio-logging, ADR 182) ----------
   A cardio exercise is an exercise whose phase is `cardio`. A session is one log entry with one set: the time in `sec`
   (seconds), plus the optional cardio fields `dist` (km), `eff` (effort 1 to 10), `hr` and `hrMax` (bpm). Pure helpers only.
   Lift maths never reads these entries (it asks `isCardio` / `isCardioEntry`); cardio has its own series below. */

export const isCardio = (ph: PhaseKey | null | undefined): boolean => ph === 'cardio';
export const isCardioEntry = (e: { ph?: PhaseKey | null } | null | undefined): boolean => !!e && e.ph === 'cardio';

/** The logs without cardio entries, dropping an exercise that has nothing else (for the stats that read lifts). */
export function withoutCardio(logs: Logs): Logs {
  const out: Logs = {};
  Object.keys(logs).forEach(id => { const L = (logs[id] || []).filter(e => !isCardioEntry(e)); if (L.length) out[id] = L; });
  return out;
}

/* ---------- The target text (`rx`) ---------- */
export const MAX_CARDIO_MIN = 1440; // a day: the same 24 h cap as a hold

/** What a target such as "30 min", "30 min, effort 5 to 6" or "30 min, Zone 2" says: the planned minutes, and the effort or zone only when it names one (a range names none). */
export function parseCardioRx(rx: string | null | undefined): { minutes: number | null; effort: number | null; zone?: number } {
  const text = (rx || '').toLowerCase();
  let minutes: number | null = null;
  const min = text.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/); const hr = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);
  if (min || hr) minutes = (hr ? Number(hr[1]) * 60 : 0) + (min ? Number(min[1]) : 0); // '1 h 30 min' is 90
  if (minutes != null && !(minutes > 0 && minutes <= MAX_CARDIO_MIN)) minutes = null;
  let effort: number | null = null;
  const e = text.match(/effort\s*(?:of\s*)?(\d+)(?!\s*(?:to|-|–|—)\s*\d)(?!\d)/);
  if (e) { const n = Number(e[1]); if (n >= 1 && n <= 10) effort = n; }
  let zone: number | undefined; // 'Zone 2' names one; a range ('Zone 2 to 3') and a zone outside 1 to 5 name none, like an effort range
  const z = text.match(/zone\s*([1-5])(?!\d)(?!\s*(?:to|and|&|-|–|—)\s*\d)/);
  if (z) zone = Number(z[1]);
  return zone === undefined ? { minutes, effort } : { minutes, effort, zone }; // no `zone` key unless one is named
}

/** The one set of a cardio session. A blank field is left out, so a set never holds a null it did not get. */
export function cardioSet(f: { sec: number; eff?: number | null; dist?: number | null; hr?: number | null; hrMax?: number | null }): LogSet {
  const out: LogSet = { sec: f.sec };
  if (f.eff != null) out.eff = f.eff;
  if (f.dist != null) out.dist = f.dist;
  if (f.hr != null) out.hr = f.hr;
  if (f.hrMax != null) out.hrMax = f.hrMax;
  return out;
}

/** The entry a tick logs for a cardio exercise: one set, `sec` = planned minutes × 60, `eff` only when `rx` names a single effort. Null when `rx` has no minutes:
 *  the caller opens the Log sheet instead of logging a guess. The caller adds id, slot, week and the auto mark. */
export function cardioPlanEntry(rx: string | null | undefined, ph: PhaseKey | null | undefined, date: string): Pick<LogEntry, 'd' | 'ph' | 'w' | 's' | 'sec' | 'sets'> | null {
  const { minutes, effort } = parseCardioRx(rx);
  if (minutes == null) return null;
  const sec = Math.round(minutes * 60);
  return { d: date, ph: ph ?? 'cardio', w: null, s: 1, sec, sets: [cardioSet({ sec, eff: effort })] };
}

/* ---------- Reading a session ---------- */
/** The one set of a cardio session (an older or summary-only entry reads as its `sec`). */
export const cardioSetOf = (e: LogEntry): LogSet => (e.sets && e.sets.length ? e.sets[0] : { sec: e.sec ?? null });
const pos = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null);
export const cardioSeconds = (e: LogEntry): number => pos(cardioSetOf(e).sec) ?? pos(e.sec) ?? 0;
const trim = (n: number, places: number) => String(Math.round(n * 10 ** places) / 10 ** places);

/** `30 min · effort 6 · 8.2 km · 142 bpm · In zone`: a field is there only when it was logged (the zone chip only with a target zone, a max and an average). The session's time comes first; with no time the line starts at the next field. */
export function cardioLine(e: LogEntry, verdict?: ZoneVerdict | null): string {
  const s = cardioSetOf(e); const parts: string[] = [];
  const sec = cardioSeconds(e); if (sec > 0) parts.push(`${trim(sec / 60, 1)} min`);
  const eff = pos(s.eff); if (eff != null) parts.push(`effort ${eff}`);
  const dist = pos(s.dist); if (dist != null) parts.push(`${trim(dist, 2)} km`);
  const hr = pos(s.hr); const hrMax = pos(s.hrMax);
  if (hr != null) parts.push(`${trim(hr, 0)} bpm`);
  if (hrMax != null) parts.push(`max ${trim(hrMax, 0)} bpm`);
  if (verdict && hr != null) parts.push(VERDICT_TEXT[verdict]); // brief cardio-zones: the session's average against the target zone
  return parts.join(' · ');
}

/* ---------- Series for the Progress section (PR 2 draws them) ---------- */
const weekOf = (e: LogEntry) => e.wk || ymd(weekStartOf(parseDate(e.d)));
/** Every cardio session (not a skip mark), oldest first, from all the exercises. */
export function cardioEntries(logs: Logs): LogEntry[] {
  const out: LogEntry[] = [];
  Object.values(logs).forEach(L => (L || []).forEach(e => { if (isCardioEntry(e) && !isSkipMark(e)) out.push(e); }));
  return out.sort((a, b) => a.d.localeCompare(b.d)); // sort-ok: ISO date strings
}

/** Minutes of cardio per week, for each week key given (a week with none reads 0). A check-off counts: it logged the planned minutes. */
export function cardioMinutesByWeek(logs: Logs, keys: string[]): Record<string, number> {
  const out: Record<string, number> = {}; keys.forEach(k => { out[k] = 0; });
  cardioEntries(logs).forEach(e => { const k = weekOf(e); if (k in out) out[k] += cardioSeconds(e) / 60; });
  keys.forEach(k => { out[k] = Math.round(out[k] * 10) / 10; });
  return out;
}

export type CardioPoint = { d: string; v: number };

/** Pace in minutes per km, one point per session that has both a time and a distance. */
export function cardioPace(entries: readonly LogEntry[]): CardioPoint[] {
  const out: CardioPoint[] = [];
  entries.forEach(e => { if (!isCardioEntry(e)) return; const dist = pos(cardioSetOf(e).dist); const sec = cardioSeconds(e); if (dist != null && sec > 0) out.push({ d: e.d, v: sec / 60 / dist }); });
  return out.sort((a, b) => a.d.localeCompare(b.d)); // sort-ok: ISO date strings
}

/** Average heart rate for sessions at one effort: one point per session that has that effort and a heart rate. The same effort is the like-for-like comparison. */
export function cardioHeartRateAt(entries: readonly LogEntry[], effort: number): CardioPoint[] {
  const out: CardioPoint[] = [];
  entries.forEach(e => { if (!isCardioEntry(e)) return; const s = cardioSetOf(e); const hr = pos(s.hr); if (hr != null && s.eff === effort) out.push({ d: e.d, v: hr }); });
  return out.sort((a, b) => a.d.localeCompare(b.d)); // sort-ok: ISO date strings
}

/** The efforts that have a heart-rate series, most sessions first (a tie goes to the lower effort): the first is the one to draw. */
export function cardioEfforts(entries: readonly LogEntry[]): { effort: number; n: number }[] {
  const n = new Map<number, number>();
  entries.forEach(e => { if (!isCardioEntry(e)) return; const s = cardioSetOf(e); if (pos(s.hr) != null && typeof s.eff === 'number') n.set(s.eff, (n.get(s.eff) || 0) + 1); });
  return [...n].map(([effort, count]) => ({ effort, n: count })).sort((a, b) => b.n - a.n || a.effort - b.effort);
}

/** The highest `hrMax` ever logged on a cardio session, or null: the max heart rate used when none is typed (brief cardio-zones). */
export function highestLoggedHrMax(logs: Logs): number | null {
  let best: number | null = null;
  cardioEntries(logs).forEach(e => { const m = pos(cardioSetOf(e).hrMax); if (m != null && (best == null || m > best)) best = m; });
  return best;
}
