// What the assistant's read-only tools answer with (brief ai-assistant, ADR 162). Pure functions over one person's program, log and exercise
// settings: every number is calculated here with the app's own functions (stallOf, personalBests, tagsOf), never by the model (ADR 133).
// Lives in src/shared because server/ may import only from there (ADR 015); like shared/commands.ts it reuses the pure functions of src/lib.
// Notes a person typed on a log entry are left out on purpose: Phase 1 sends what a question needs, and a note is free text.
import { isCardioEntry } from '../lib/cardio.js';
import { exInfo } from '../lib/data.js';
import { DEFAULT_CFG, progName, rxOf, stallOf } from '../lib/logic.js';
import { M_KEYS, MUSCLES, tagsOf } from '../lib/muscles.js';
import { isSkipMark } from '../lib/skipMark.js';
import { entryWeek, personalBests } from '../lib/trends.js';
import type { Cfg, LogEntry, LogSet, Logs, PhaseKey, Program } from '../types.ts';
import { addDays, parseDate, ymd } from './dates.js';

export interface AssistantData {
  cfg: Cfg;
  programs: Partial<Record<'A' | 'B', Program>>;
  logs: Logs;
  /** Today, YYYY-MM-DD (the server's day; passed in so tests are fixed). */
  today: string;
}

/** The settings document laid over the defaults, as the app does. */
export const cfgFrom = (doc: unknown): Cfg => ({ ...structuredClone(DEFAULT_CFG), ...(doc && typeof doc === 'object' && !Array.isArray(doc) ? (doc as Partial<Cfg>) : {}) });

const round1 = (n: number) => Math.round(n * 10) / 10;
const nameOf = (d: AssistantData, id: string) => exInfo(d.cfg, id).n;
const muscleName = (m: string) => MUSCLES[m as keyof typeof MUSCLES]?.n ?? m;
const setsInEntry = (e: LogEntry) => (Array.isArray(e.sets) && e.sets.length ? e.sets.length : Number(e.s) > 0 ? Number(e.s) : 0);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const daysAgo = (today: string, n: number) => ymd(addDays(parseDate(today), -n));

/** Every exercise id the person has: in a program card, in the exercise settings, or in the log. The only ids a tool accepts. */
export function knownIds(d: AssistantData): Set<string> {
  const ids = new Set<string>([...Object.keys(d.cfg.ex ?? {}), ...Object.keys(d.logs)]);
  for (const p of Object.values(d.programs)) for (const day of p?.days ?? []) for (const s of day.slots ?? []) for (const it of s.items ?? []) if (typeof it.ex === 'string') ids.add(it.ex);
  return ids;
}

export function programFacts(d: AssistantData) {
  const programs = (['A', 'B'] as const).flatMap(k => {
    const p = d.programs[k];
    if (!p) return [];
    return [{
      key: k,
      name: progName(d.cfg, k),
      days: (p.days ?? []).map((day, i) => ({
        day: i + 1,
        title: day.title,
        cards: (day.slots ?? []).filter(s => !s.off).map(s => ({
          section: s.sec ?? null,
          kind: s.type ?? 'single',
          exercises: (s.items ?? []).map(it => ({ id: it.ex, name: nameOf(d, it.ex), phase: it.ph, prescription: rxOf(d.cfg, it, it.ph) || null, plannedWeightLb: num(it.w) })),
        })).filter(c => c.exercises.length > 0),
      })).filter(day => day.cards.length > 0),
    }];
  });
  return { programs, note: programs.length ? undefined : 'No program is saved yet.' };
}

export function exerciseList(d: AssistantData) {
  const rows = [...knownIds(d)].map(id => {
    const info = exInfo(d.cfg, id);
    const t = tagsOf(d.cfg, id);
    const own = (d.logs[id] ?? []).filter(e => !e.auto && !isCardioEntry(e));
    const last = own.reduce((a, e) => (e.d > a ? e.d : a), '');
    return {
      id,
      name: info.n,
      equipment: info.eq ?? null,
      primaryMuscles: t?.mob ? ['mobility'] : (t?.p ?? []).map(muscleName),
      secondaryMuscles: (t?.s ?? []).map(muscleName),
      loggedSessions: own.length,
      lastLogged: last || null,
      ...(info.prog && info.prog.length > 1 ? { progressionStep: { at: info.progAt ?? 1, of: info.prog.length, name: info.prog[(info.progAt ?? 1) - 1]?.n ?? null } } : {}),
    };
  });
  rows.sort((a, b) => b.loggedSessions - a.loggedSessions || a.name.localeCompare(b.name)); // sort-ok: names
  return { exercises: rows.slice(0, 150), total: rows.length };
}

/** A session's sets as weight and reps: each set when they were typed one by one, else the summary (`s` sets of `r` at `w`). */
function setsOfSession(e: LogEntry) {
  const one = (x: LogSet) => ({ weightLb: num(x.w), reps: num(x.r), seconds: num(x.sec) });
  if (Array.isArray(e.sets) && e.sets.length) return e.sets.slice(0, 40).map(one);
  return Array.from({ length: Math.min(Math.max(Number(e.s) || 1, 1), 40) }, () => one({ w: e.w, r: e.r, sec: e.sec }));
}

export function exerciseHistory(d: AssistantData, id: string, limit: number) {
  const n = Math.min(Math.max(Math.trunc(limit) || 10, 1), 30);
  const sessions = (d.logs[id] ?? []).filter(e => !isSkipMark(e) && !isCardioEntry(e)).sort((a, b) => b.d.localeCompare(a.d)).slice(0, n); // sort-ok: ISO dates
  return {
    exercise: { id, name: nameOf(d, id) },
    sessions: sessions.map(e => ({
      date: e.d,
      phase: e.ph ?? null,
      checkOff: e.auto === true,
      ...(e.stepName ? { progressionStep: e.stepName } : {}),
      sets: setsOfSession(e),
    })),
    note: sessions.length ? undefined : 'Nothing is logged for this exercise in the last year.',
  };
}

/** Lifts the app itself would flag as stalled: the same `stallOf` the Board uses (best session of each of the last 3 weeks, no heavier weight, no more reps). */
export function stalledExercises(d: AssistantData) {
  const out: { id: string; name: string; phase: PhaseKey | null; weightLb: number; since: string; weeks: number }[] = [];
  for (const [id, entries] of Object.entries(d.logs)) {
    const phases = new Set<PhaseKey | null>(entries.filter(e => !e.auto && !isCardioEntry(e)).map(e => e.ph ?? null));
    for (const ph of phases) {
      const s = stallOf(d.cfg, d.logs, id, ph);
      if (s) out.push({ id, name: nameOf(d, id), phase: ph, weightLb: s.w, since: s.since, weeks: s.n });
    }
  }
  out.sort((a, b) => a.since.localeCompare(b.since) || a.name.localeCompare(b.name)); // sort-ok: ISO dates, names
  return { stalled: out, rule: 'Stalled = the best session of each of the last 3 weeks used no heavier weight and no more reps, and no weight increase is suggested.', note: out.length ? undefined : 'None of your lifts is stalled by that rule.' };
}

/** Sets per muscle over the last `weeks` weeks: a primary muscle gets every set, a secondary one half (as the app's muscle charts do). Check-offs count (the sets were done); skip marks do not. */
export function weeklySetsByMuscle(d: AssistantData, weeks: number) {
  const w = Math.min(Math.max(Math.trunc(weeks) || 4, 1), 26);
  const from = daysAgo(d.today, w * 7);
  const total: Record<string, number> = {};
  const untagged = new Set<string>();
  for (const [id, entries] of Object.entries(d.logs)) {
    const t = tagsOf(d.cfg, id);
    for (const e of entries) {
      if (e.d < from || e.d > d.today || isSkipMark(e) || isCardioEntry(e)) continue;
      const sets = setsInEntry(e);
      if (!sets) continue;
      if (!t) { untagged.add(nameOf(d, id)); continue; }
      if (t.mob) continue;
      for (const m of t.p ?? []) total[m] = (total[m] ?? 0) + sets;
      for (const m of t.s ?? []) total[m] = (total[m] ?? 0) + sets / 2;
    }
  }
  const muscles = M_KEYS.filter(m => total[m]).map(m => ({ muscle: muscleName(m), totalSets: round1(total[m]!), setsPerWeek: round1(total[m]! / w) }));
  muscles.sort((a, b) => b.totalSets - a.totalSets); // sort-ok: numbers
  return { weeks: w, from, to: d.today, muscles, untaggedExercises: [...untagged].slice(0, 20), note: muscles.length ? undefined : 'No sets are logged in that window.' };
}

export function recentPersonalBests(d: AssistantData, days: number) {
  const n = Math.min(Math.max(Math.trunc(days) || 30, 1), 365);
  const since = daysAgo(d.today, n);
  const bests = personalBests(d.logs, since).slice(0, 40).map(b => ({ date: b.d, exercise: nameOf(d, b.id), weightLb: b.w, reps: b.r, beat: { weightLb: b.prev.w, reps: b.prev.r, date: b.prev.d } }));
  return { since, bests, note: bests.length ? undefined : 'No new personal bests in that window.' };
}

/** Training days (days with a log the person made themselves) and logged entries for each of the last `weeks` weeks, oldest first. Weeks run Sunday to Saturday. */
export function trainingFrequency(d: AssistantData, weeks: number) {
  const w = Math.min(Math.max(Math.trunc(weeks) || 8, 1), 52);
  const from = daysAgo(d.today, w * 7);
  const byWeek = new Map<string, { days: Set<string>; entries: number }>();
  for (const entries of Object.values(d.logs)) {
    for (const e of entries) {
      if (e.auto || e.d < from || e.d > d.today || isSkipMark(e) || isCardioEntry(e)) continue;
      const k = entryWeek(e);
      const row = byWeek.get(k) ?? { days: new Set<string>(), entries: 0 };
      row.days.add(e.d); row.entries++; byWeek.set(k, row);
    }
  }
  const rows = [...byWeek].sort(([a], [b]) => a.localeCompare(b)).map(([weekStart, r]) => ({ weekStart, trainingDays: r.days.size, entries: r.entries })); // sort-ok: ISO dates
  const avg = rows.length ? round1(rows.reduce((a, r) => a + r.trainingDays, 0) / w) : 0;
  return { weeks: w, from, weeksWithTraining: rows, averageTrainingDaysPerWeek: avg, note: rows.length ? undefined : 'No sessions are logged in that window.' };
}
