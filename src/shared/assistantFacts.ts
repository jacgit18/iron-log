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
import type { BodyEntry, Cfg, DietEntry, LibraryItem, LogEntry, LogSet, Logs, PhaseKey, Program } from '../types.ts';
import { addDays, parseDate, ymd } from './dates.js';

export interface AssistantData {
  cfg: Cfg;
  programs: Partial<Record<'A' | 'B', Program>>;
  /** The person's saved programs (the Program library, `library_items`): a saved version such as "2027" is here, not in `programs`. Absent in older tests. */
  library?: LibraryItem[];
  /** Saved programs that were read but could not be understood (the app's own check dropped them); the tools say so instead of hiding them. */
  libraryUnreadable?: number;
  logs: Logs;
  /** The diet log and body weights, read only for a question that calls a nutrition tool (brief assistant-nutrition-read, ADR 197). Absent otherwise and in older tests; the weights only work out the recommended target. */
  diet?: { entries: DietEntry[]; body: BodyEntry[] };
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
  for (const p of [...Object.values(d.programs), ...(d.library ?? []).map(l => l.prog)]) for (const day of p?.days ?? []) for (const s of day.slots ?? []) for (const it of s.items ?? []) if (typeof it.ex === 'string') ids.add(it.ex);
  return ids;
}

/** How many saved programs the list names (newest first); the rest stay readable by key. So a person with a long library cannot fill the result. */
export const MAX_LISTED_PROGRAMS = 60;

interface Described { key: string; name: string; kind: 'rotation' | 'saved'; archived?: true; prog: Program }

/** Every program the assistant can read: the rotation programs A and B, then each saved program in the library (newest first, by its saved date). The key is `A`, `B` or the library id. */
function describedPrograms(d: AssistantData): Described[] {
  const out: Described[] = [];
  for (const k of ['A', 'B'] as const) { const p = d.programs[k]; if (p) out.push({ key: k, name: progName(d.cfg, k), kind: 'rotation', prog: p }); }
  const taken = new Set(out.map(x => x.key));
  const lib = [...(d.library ?? [])].sort((a, b) => (b.at || '').localeCompare(a.at || '')); // sort-ok: ISO-like saved dates, newest first
  for (const l of lib) {
    const key = taken.has(l.id) ? `saved:${l.id}` : l.id; // a library id of A or B must not hide a rotation program
    taken.add(key);
    out.push({ key, name: l.name, kind: 'saved', ...(l.archived ? { archived: true as const } : {}), prog: l.prog });
  }
  return out;
}

const cardsOf = (d: AssistantData, day: Program['days'][number]) => (day.slots ?? []).filter(s => !s.off).map(s => ({
  section: s.sec ?? null,
  kind: s.type ?? 'single',
  exercises: (s.items ?? []).map(it => ({ id: it.ex, name: nameOf(d, it.ex), phase: it.ph, prescription: rxOf(d.cfg, it, it.ph) || null, plannedWeightLb: num(it.w) })),
})).filter(c => c.exercises.length > 0);

/** The days of a program with only the cards that have exercises (the app's own `off` cards are skipped), each with its exercise count. */
function daysOf(d: AssistantData, p: Program) {
  return (p.days ?? []).map((day, i) => {
    const cards = cardsOf(d, day);
    return { day: i + 1, title: day.title, exerciseCount: cards.reduce((n, c) => n + c.exercises.length, 0), cards };
  });
}

/** One program in full by its key: days, cards and exercises. An unknown key is an error naming the valid keys. */
export function programDetail(d: AssistantData, key: string) {
  const all = describedPrograms(d);
  const p = all.find(x => x.key === key);
  if (!p) return { error: 'unknown program key; use one of the keys from the list', keys: all.map(x => x.key) } as const;
  const days = daysOf(d, p.prog).filter(day => day.cards.length > 0);
  return { key: p.key, name: p.name, kind: p.kind, ...(p.archived ? { archived: true } : {}), exerciseCount: days.reduce((n, day) => n + day.exerciseCount, 0), days: days.map(({ exerciseCount: _c, ...rest }) => rest) };
}

/** A compact list of every program the assistant can read: key, name, days and exercise counts. */
export function programList(d: AssistantData) {
  const all = describedPrograms(d);
  const shown = all.filter((p, i) => p.kind === 'rotation' || i < all.filter(x => x.kind === 'rotation').length + MAX_LISTED_PROGRAMS); // the cap trims this list only; lookup and compare see every program
  const programs = shown.map(p => {
    const days = daysOf(d, p.prog).filter(day => day.cards.length > 0);
    return { key: p.key, name: p.name, kind: p.kind, ...(p.archived ? { archived: true } : {}), dayCount: days.length, exerciseCount: days.reduce((n, day) => n + day.exerciseCount, 0), days: days.map(day => ({ day: day.day, title: day.title, exerciseCount: day.exerciseCount })) };
  });
  const more = all.length - shown.length;
  const unreadable = d.libraryUnreadable ?? 0;
  return { programs, ...(more > 0 ? { notListed: more, notListedNote: 'Their keys still work in get_program and compare_programs.' } : {}), ...(unreadable > 0 ? { unreadable, unreadableNote: `${unreadable} saved program(s) exist but could not be read (not a valid week), so they cannot be shown or compared.` } : {}), note: programs.length ? 'Call get_program with a key for one program in full, or compare_programs with two keys.' : 'No program is saved yet.' };
}

interface Placement { day: number; phase: string | null; prescription: string | null; plannedWeightLb: number | null }
const placementText = (p: Placement) => `${p.day}|${p.phase}|${p.prescription ?? ''}|${p.plannedWeightLb ?? ''}`;

function placements(d: AssistantData, p: Program): Map<string, { name: string; at: Placement[] }> {
  const m = new Map<string, { name: string; at: Placement[] }>();
  for (const day of daysOf(d, p)) for (const c of day.cards) for (const e of c.exercises) {
    const row = m.get(e.id) ?? { name: e.name, at: [] };
    row.at.push({ day: day.day, phase: e.phase, prescription: e.prescription, plannedWeightLb: e.plannedWeightLb });
    m.set(e.id, row);
  }
  return m;
}

/** What differs between two programs, worked out here so the model never counts: exercises only in one, exercises in both whose day, phase, sets × reps or planned weight differ, the exercise count of each day, and the totals. Exercises are matched by id. */
export function compareFacts(d: AssistantData, keyA: string, keyB: string) {
  const all = describedPrograms(d);
  const a = all.find(x => x.key === keyA);
  const b = all.find(x => x.key === keyB);
  if (!a || !b) return { error: 'unknown program key; use keys from get_program', keys: all.map(x => x.key) };
  if (a.key === b.key) return { error: 'those are the same program; give two different keys' };
  const pa = placements(d, a.prog);
  const pb = placements(d, b.prog);
  const byName = (x: { name: string }, y: { name: string }) => x.name.localeCompare(y.name); // sort-ok: names
  const removed = [...pa].filter(([id]) => !pb.has(id)).map(([id, v]) => ({ id, name: v.name, in: v.at })).sort(byName);
  const added = [...pb].filter(([id]) => !pa.has(id)).map(([id, v]) => ({ id, name: v.name, in: v.at })).sort(byName);
  const changed = [...pa].filter(([id, v]) => pb.has(id) && v.at.map(placementText).sort().join('\n') !== pb.get(id)!.at.map(placementText).sort().join('\n')) // sort-ok: strings, order-free comparison
    .map(([id, v]) => ({ id, name: v.name, first: v.at, second: pb.get(id)!.at })).sort(byName);
  const dayCounts = (p: Described) => daysOf(d, p.prog).map(day => ({ day: day.day, title: day.title, exerciseCount: day.exerciseCount }));
  const total = (p: Described) => daysOf(d, p.prog).reduce((n, day) => n + day.exerciseCount, 0);
  const distinct = (m: Map<string, unknown>) => m.size;
  return {
    first: { key: a.key, name: a.name, dayCount: daysOf(d, a.prog).filter(x => x.cards.length > 0).length, exerciseCount: total(a), distinctExercises: distinct(pa), days: dayCounts(a) },
    second: { key: b.key, name: b.name, dayCount: daysOf(d, b.prog).filter(x => x.cards.length > 0).length, exerciseCount: total(b), distinctExercises: distinct(pb), days: dayCounts(b) },
    onlyInFirst: removed, onlyInSecond: added, changed,
    counts: { onlyInFirst: removed.length, onlyInSecond: added.length, changed: changed.length, inBoth: [...pa.keys()].filter(id => pb.has(id)).length, exerciseCountDifference: total(b) - total(a) },
    note: 'In each exercise, `day` is the day number, `first` and `second` are where it sits in each program. exerciseCountDifference is second minus first.',
  };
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
