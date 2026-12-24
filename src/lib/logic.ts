import { applySplits } from './boardSplit.js';
import { SKIPPED_NOTE, isSkipMark } from './skipMark.js';
import { onBoard } from './turnOff.js';
import { PHASES, PH_KEYS, exInfo, DAY_COUNT, slotsFor } from './data.js';
import { nowStamp, validStep } from '../shared/validate.js';
import { weekStartOf, ymd, parseDate, addDays } from '../shared/dates.js';
import { normExperimentItem } from '../shared/listItems.js';
import { MAX_LEGS, isOrder, normWeek, restDatesIn, restTookIn } from '../shared/week.js';
import type { Cfg, CardItem, Experiment, FlatSlot, LogEntry, LogSet, Logs, MoveLeg, PhaseKey, ProgKey, Program, Week, WeekRan } from '../types.ts';

export { isOrder, normWeek };

/* Functions that read a week accept a partial one (a stored week may lack keys, and `rest` was once a single number). */
type WeekIn = Partial<Omit<Week, 'rest'>> & { rest?: number | number[] };
type Slot = FlatSlot;
type Cols = Record<number, Slot[]>;

/* ---------- Config defaults ---------- */
/** Whether the move heads-ups and day-order suggestions are on (the default). */
export const injuryPreventionOn = (cfg: { injuryPrevention?: boolean }) => cfg.injuryPrevention === true;
export const DEFAULT_CFG: Cfg = { muscleMap: {}, ex: {}, mode: 1, m3Start: 1, m3First: 'A', m2Even: 'A', pct: { strength: 85, iso: 75, hyp: 65, exp: 45 }, rxOverride: {}, rm: {}, phDef: {}, exPh: {} };

/* ---------- Program rotation ---------- */
export function programFor(cfg: Cfg, date: Date): ProgKey {
  const m = date.getMonth() + 1; // 1..12
  if (cfg.mode === 2) { const even = m % 2 === 0; const evenProg = cfg.m2Even || 'A'; return even ? evenProg : (evenProg === 'A' ? 'B' : 'A'); }
  if (cfg.mode === 3) { const idx = Math.floor((((m - cfg.m3Start) % 12) + 12) % 12 / 6); return idx === 0 ? cfg.m3First : (cfg.m3First === 'A' ? 'B' : 'A'); }
  return 'A';
}
export const progName = (cfg: Cfg, k: string) => (cfg.progNames && cfg.progNames[k]) || `Program ${k}`;
export function activeProgKey(cfg: Cfg, week: WeekIn, weekStart: Date): ProgKey { return (cfg.mode === 2 && (week.prog === 'A' || week.prog === 'B')) ? week.prog : programFor(cfg, weekStart); }

/* ---------- What a week ran (ADR 022) ----------
   Every save of a week writes down the program it used and that program's cards (week.ran). A week before this one that has
   that record is shown and counted from it; this week and later ones, and older weeks saved before the record existed, use
   today's programs and mode. So loading or editing a program, or changing the mode, never rewrites a week that is over. */
export const isFrozen = (w: WeekIn | null | undefined, key: string, now: Date): w is WeekIn & { ran: WeekRan } => !!(w && w.ran) && key < ymd(weekStartOf(now));
export const weekProgKey = (cfg: Cfg, w: WeekIn, key: string, now = new Date()): ProgKey => (isFrozen(w, key, now) ? w.ran.prog : activeProgKey(cfg, w, parseDate(key)));
export const weekProgram = (cfg: Cfg, programs: Record<string, Program>, w: WeekIn, key: string, now = new Date()): Program =>
  isFrozen(w, key, now) ? w.ran.program : programs[weekProgKey(cfg, w, key, now)] || programs.A;
// Whether week `w` has a tick, skip or move on card `s` (a tick is stored under the card's id, or "<id>#<item>").
export const touched = (s: { id: string }, w: WeekIn) => !!((w.skipped && Object.keys(w.skipped).some(k => k === s.id || k.startsWith(s.id + '#'))) || (w.moved && w.moved[s.id]) || Object.keys(w.done || {}).some(k => k === s.id || k.startsWith(s.id + '#')));
// Whether this week's check-offs, skips and moves are all on other programs' cards: the viewed program was only looked at, so it owes no reminders.
export const onlyElsewhere = (slots: { id: string }[], w: WeekIn) => !slots.some(s => touched(s, w)) && [w.done, w.skipped, w.moved].some(m => m && Object.keys(m).length > 0);
// The record for week `key` that runs `prog` (key `pk`): its cards that have started by then, each with its id written down. A card an
// earlier record had that this week ticked, skipped or moved stays in it after it leaves the program, so the week still counts it.
export function ranFor(prog: Program, pk: ProgKey, w: WeekIn, key: string): WeekRan {
  // A card switched off after this week touched it stays counted in the week's record (history keeps its sets); an untouched off card stays off.
  const days = prog.days.map((d, di) => ({ ...d, slots: d.slots.map((s, si) => { const c = { ...s, id: s.id || `${pk}-d${di + 1}s${si + 1}` }; if (c.off && touched(c, w)) delete c.off; return c; }).filter(s => !s.from || s.from <= key) }));
  const ids = new Set(days.flatMap(d => d.slots.map(s => s.id)));
  if (w.ran && w.ran.prog === pk) w.ran.program.days.forEach((d, di) => d.slots.forEach(s => { if (!ids.has(s.id) && touched(s, w) && days[di]) days[di].slots.push(s); }));
  const program: Program = { ...structuredClone({ ...prog, days }), key: pk };
  return { prog: pk, program };
}

/* ---------- Small helpers ---------- */
// Phases whose sets are held for time (seconds) rather than counted in reps.
export const isTimed = (ph: PhaseKey | null | undefined) => ph === 'iso' || ph === 'mob';
export const round = (w: number) => w < 50 ? Math.round(w / 2.5) * 2.5 : Math.round(w / 5) * 5;
export const itemKey = (slot: { id: string }, idx: number) => `${slot.id}:${idx}`;
// A phase picked for one week beats the slot's saved default, which beats the card's own program phase, which beats the exercise's default.
// The card's own phase outranks the exercise default so one exercise trained in several phases keeps each card's phase and reps;
// the exercise default only fills a card that has no phase of its own.
export const defaultPhase = (cfg: Cfg, slot: { id: string; items: CardItem[] }, idx: number): PhaseKey | null => cfg.phDef[itemKey(slot, idx)] ?? slot.items[idx].ph ?? (cfg.exPh && cfg.exPh[slot.items[idx].ex]) ?? null;
export function phaseOf(cfg: Cfg, week: WeekIn, slot: { id: string; items: CardItem[] }, idx: number): PhaseKey | null { return (week.ph || {})[itemKey(slot, idx)] ?? defaultPhase(cfg, slot, idx); }
export function rxOf(cfg: Cfg, item: Partial<CardItem>, ph: PhaseKey | null | undefined): string { if (item.rx && ph === item.ph) return item.rx; if (ph) return cfg.rxOverride[ph] || PHASES[ph].rx; return item.rx || ''; }

// Sessions you logged yourself for a lift in one phase, one per day, oldest first.
// Check-offs log the target, so counting them would raise the suggested weight on check-offs alone
// and call a lift stalled that you never logged.
function sessionsOf(logs: Logs, exId: string, ph: PhaseKey | null | undefined): LogEntry[] {
  const byDay: Record<string, LogEntry> = {}; (logs[exId] || []).filter(e => !e.auto && (e.ph || null) === (ph || null)).forEach(e => { byDay[e.d] = e; });
  return Object.keys(byDay).sort().map(d => byDay[d]);
}
const workOf = (e: LogEntry) => setsOfEntry(e).reduce((a, x) => a + (Number(x.sec ?? x.r) || 0), 0); // total reps (or hold seconds)
export const defaultStep = (w: number) => (w < 50 ? 2.5 : 5);
const step = defaultStep;
// How far this exercise goes up (and an isometric hold backs off): the step set on it, else 2.5 lb under 50 lb and 5 lb from there.
export const stepOf = (cfg: Pick<Cfg, 'ex'>, exId: string, w: number): number => { const s = cfg.ex?.[exId]?.step; return validStep(s) ? s : step(w); };

// Stall: a lift is judged on its best session of each week (heaviest, then most reps), so lighter back-off days
// in a week trained 2–3 times don't count against it. Stalled when the last 3 training weeks never went above the
// first of them in weight and the latest didn't beat the first on total reps (or hold time). Explosive work
// progresses on speed rather than load and Mobility has no load, so neither is flagged. Not flagged when the app is
// already suggesting a heavier weight.
export function stallOf(cfg: Cfg, logs: Logs, exId: string, ph: PhaseKey | null | undefined) {
  if (ph === 'exp' || ph === 'mob') return null;
  const best: Record<string, LogEntry> = {};
  sessionsOf(logs, exId, ph).forEach(e => {
    const wk = e.wk || ymd(weekStartOf(parseDate(e.d))); const b = best[wk];
    if (!b || Number(e.w) > Number(b.w) || (Number(e.w) === Number(b.w) && workOf(e) > workOf(b))) best[wk] = e;
  });
  const L = Object.keys(best).sort().map(k => best[k]).slice(-3);
  if (L.length < 3 || L.some(e => !(Number(e.w) > 0))) return null;
  const w0 = Number(L[0].w); if (L.some(e => Number(e.w) > w0)) return null;
  if (Number(L[2].w) === w0 && workOf(L[2]) > workOf(L[0])) return null; // same weight but more reps: still progressing
  if (progressionOf(cfg, logs, { ex: exId }, ph)) return null;
  return { w: Number(L[2].w), since: L[0].d, n: 3 };
}

// Back off: the last two sessions in a row fell well short of the prescription.
// Strength: a set 2 or more reps under the target (4 or fewer on a 4 × 6); drop 5–10% and rebuild.
// Isometric: a hold shorter than the bottom of the range (under 15 s on 15–30 s); drop one weight step.
// Other phases have no back-off rule. Shown instead of a stall.
export function backoffOf(cfg: Cfg, logs: Logs, item: Pick<CardItem, 'ex'> & Partial<CardItem>, ph: PhaseKey | null | undefined) {
  if (ph !== 'strength' && ph !== 'iso') return null;
  const m = rxOf(cfg, item, ph).match(/(\d+)\s*×\s*(\d+)/); if (!m) return null;
  const target = Number(m[2]);
  const L = sessionsOf(logs, item.ex, ph).slice(-2);
  if (L.length < 2 || L.some(e => !(Number(e.w) > 0))) return null;
  const short = (e: LogEntry) => setsOfEntry(e).some(x => (ph === 'iso' ? x.sec != null && Number(x.sec) < target : x.r != null && Number(x.r) <= target - 2));
  if (!L.every(short)) return null;
  const w = Number(L[1].w);
  const down = ph === 'iso' ? stepOf(cfg, item.ex, w) : step(w); // the strength drop is a percentage; only the one-step floor follows the default
  if (w - down <= 0) return null; // already the lightest step
  if (ph === 'iso') return { w, lo: w - down, hi: w - down, since: L[0].d };
  const hi = Math.min(round(w * 0.95), w - step(w));
  return { w, lo: Math.min(round(w * 0.9), hi), hi, since: L[0].d };
}
export function progressionOf(cfg: Cfg, logs: Logs, item: Pick<CardItem, 'ex'> & Partial<CardItem>, ph: PhaseKey | null | undefined) {
  const L = sessionsOf(logs, item.ex, ph);
  if (L.length < 2) return null;
  const [a, b] = L.slice(-2); const w = Number(b.w);
  if (!(w > 0) || !(Number(a.w) >= w)) return null;
  const m = rxOf(cfg, item, ph).match(/(\d+)\s*×\s*(\d+)/); if (!m) return null;
  const sets = Number(m[1]), reps = Number(m[2]);
  const full = (e: LogEntry) => setsOfEntry(e).filter(x => Number(x.w) >= w && (isTimed(ph) ? Number(x.sec) >= 30 : Number(x.r) >= reps)).length >= sets;
  if (!full(a) || !full(b)) return null;
  return { w: w + stepOf(cfg, item.ex, w), from: w };
}
export function targetOf(cfg: Cfg, logs: Logs, item: CardItem, ph: PhaseKey | null | undefined): { w: number | null; src: string; up?: true } {
  const base = baseTargetOf(cfg, logs, item, ph); const up = progressionOf(cfg, logs, item, ph);
  if (up && (base.w == null || up.w > base.w)) return { w: up.w, src: `suggested, from ${up.from} lb`, up: true };
  return base;
}
// The starting weight: the weight last logged for this exercise in this phase (on any card), else the program's weight.
// A 1RM is kept for reference but does not set targets.
export function baseTargetOf(cfg: Cfg, logs: Logs, item: CardItem, ph: PhaseKey | null | undefined): { w: number | null; src: string } {
  const last = lastSession(logs, item.ex, ph);
  if (last && last.w != null && (last.w as unknown) !== '' && Number(last.w) > 0) return { w: Number(last.w), src: 'last session' };
  if (item.w != null) return { w: item.w, src: 'program' };
  if (item.bw) return { w: null, src: 'bodyweight' };
  return { w: null, src: '' };
}
// The last session you logged yourself: a check-off writes an entry at the target (`auto`), which is a plan ticked off, not a lift, so it
// neither sets the next target nor shows as what you did last. Use `lastLog` where any entry will do (a date, a count).
export const lastSession = (logs: Logs, exId: string, ph?: PhaseKey | null) => { const l = (logs[exId] || []).filter(e => !e.auto && (ph === undefined || (e.ph || null) === (ph || null))); return l.length ? l[l.length - 1] : null; };
export const lastLog = (logs: Logs, exId: string, ph?: PhaseKey | null) => { const l = (logs[exId] || []).filter(e => ph === undefined || (e.ph || null) === (ph || null)); return l.length ? l[l.length - 1] : null; };

// One lift can run in several phases (Chest Press: Strength on one day, Hypertrophy on another), so the
// 1RM table lists weights per phase: [{ph, w}], in phase order, "no phase" last.
const phaseOrder = (ph: PhaseKey | null) => (ph ? PH_KEYS.indexOf(ph) : PH_KEYS.length);
const byPhase = (a: { ph: PhaseKey | null; w: number }, b: { ph: PhaseKey | null; w: number }) => phaseOrder(a.ph) - phaseOrder(b.ph) || a.w - b.w;
export function programWeights(cfg: Cfg, slots: Slot[], exId: string) {
  const out: { ph: PhaseKey | null; w: number }[] = [];
  slots.forEach(s => s.items.forEach((it, i) => {
    if (it.ex !== exId || it.w == null) return;
    const ph = defaultPhase(cfg, s, i);
    if (!out.some(x => x.ph === ph && x.w === it.w)) out.push({ ph, w: it.w });
  }));
  return out.sort(byPhase);
}
export function bestByPhase(entries: LogEntry[] | null | undefined) {
  const best: Record<string, number> = {};
  (entries || []).forEach(e => { const w = Number(e.w); const ph = e.ph || null; if (w > 0 && !(best[String(ph)] >= w)) best[String(ph)] = w; });
  return Object.keys(best).map(k => ({ ph: (k === 'null' ? null : k) as PhaseKey | null, w: best[k] })).sort(byPhase);
}

/* ---------- Per-set logging ----------
   An entry keeps each set in e.sets: [{w, r}] (or [{w, sec}] for holds). It also keeps summary fields that
   the rest of the app reads: w = heaviest weight, s = number of sets, r / sec = the lowest reps / hold,
   so "every set hit the target" is simply r >= target. Older entries have only the summary fields. */
export function summarizeSets(sets: LogSet[], iso?: boolean) {
  const ws = sets.map(x => x.w).filter((v): v is number => v != null);
  const out: { w: number | null; s: number; r?: number; sec?: number; sets?: LogSet[] } = { w: ws.length ? Math.max(...ws) : null, s: sets.length };
  const vals = sets.map(x => iso ? x.sec : x.r).filter((v): v is number => v != null);
  if (vals.length) out[iso ? 'sec' : 'r'] = Math.min(...vals);
  out.sets = sets; return out;
}
export function setsOfEntry(e: LogEntry): LogSet[] {
  if (Array.isArray(e.sets) && e.sets.length) return e.sets;
  const n = Number(e.s) || 0; const w = ((e.w as unknown) === '' || e.w == null) ? null : Number(e.w);
  return Array.from({ length: n }, () => e.sec != null ? { w, sec: Number(e.sec) } : { w, r: e.r == null ? null : Number(e.r) });
}
export const setVal = (x: LogSet) => x.sec != null ? `${x.sec}s` : (x.r ?? '?');
export const isUniform = (e: LogEntry) => { const S = e.sets; return !S || S.length < 2 || S.every(x => x.w === S[0].w && x.r === S[0].r && x.sec === S[0].sec); };
export function volText(e: LogEntry): string {
  if (isUniform(e)) return e.sec ? `${e.s || '?'} × ${e.sec}s` : `${e.s || '?'} × ${e.r || '?'}`;
  const S = e.sets!; if (S.every(x => x.w === S[0].w)) return S.map(setVal).join(', ');
  const groups: { w: number | null | undefined; v: (string | number)[] }[] = []; S.forEach(x => { const g = groups[groups.length - 1]; if (g && g.w === x.w) g.v.push(setVal(x)); else groups.push({ w: x.w, v: [setVal(x)] }); });
  return groups.map(g => `${g.w != null ? g.w + ' lb' : 'bodyweight'} × ${g.v.join(', ')}`).join(' · ');
}
export function describe(e: LogEntry | null | undefined): string {
  if (!e) return '';
  if (isSkipMark(e)) return 'Skipped';
  const S = e.sets!; if (!isUniform(e) && !S.every(x => x.w === S[0].w)) return volText(e);
  const load = e.w != null && (e.w as unknown) !== '' ? `${e.w} lb` : 'bodyweight'; return `${load} · ${volText(e)}`;
}

/* ---------- What counts: the one rule every count in the app uses ---------- */
// A card is skipped when its own key is, or (superset, either/or) when every exercise in it has been skipped on its own.
export const isSkipped = (s: { id: string; type?: Slot['type']; items?: unknown[] }, w: WeekIn) => !!(w.skipped && (w.skipped[s.id] || ((s.type === 'superset' || s.type === 'either') && !!s.items?.length && s.items.every((_, i) => w.skipped?.[itemKey2(s, i)]))));
// One exercise of a superset, or one option of an either/or, skipped for the week: skipped[`${id}#${i}`]. An either/or is skipped when every option is.
export const isItemSkipped = (s: { id: string; type: Slot['type'] }, i: number, w: WeekIn) => (s.type === 'superset' || s.type === 'either') && !!(w.skipped && w.skipped[itemKey2(s, i)]);
// Done state lives in week.done: done[id] = the whole card is done; done[`${id}#${i}`] = one exercise
// in a paired card (a superset half, or the either/or option that was picked).
export const itemKey2 = (s: { id: string }, i: number) => `${s.id}#${i}`;
export const isPaired = (s: { type: Slot['type'] }) => s.type === 'superset' || s.type === 'either';
type Card = { id: string; type: Slot['type']; items: unknown[] };
export function isItemDone(s: Card, i: number, w: WeekIn): boolean {
  const d = w.done || {};
  if (isItemSkipped(s, i, w)) return false;
  if (!isPaired(s)) return !!d[s.id];
  if (d[itemKey2(s, i)]) return true;
  if (!d[s.id]) return false;
  if (s.type === 'superset') return true;
  return i === 0 && !s.items.some((_, j) => d[itemKey2(s, j)]); // either/or done without a recorded pick: show the first
}
export function isDone(s: Card, w: WeekIn): boolean {
  const d = w.done || {}; if (d[s.id]) return true;
  if (s.type === 'superset') { const live = s.items.map((_, i) => i).filter(i => !isItemSkipped(s, i, w)); return live.length > 0 && live.every(i => d[itemKey2(s, i)]); }
  if (s.type === 'either') return s.items.some((_, i) => d[itemKey2(s, i)]);
  return false;
}
export const isOpen = (s: Card, w: WeekIn) => !isDone(s, w) && !isSkipped(s, w); // still to do this week
// How many units a card adds to a total, and how many of those are done:
// a superset counts each exercise, an either/or counts once, a single card counts once.
export const unitsOf = (s: Card, w?: WeekIn) => s.type === 'superset' ? s.items.length - (w ? s.items.filter((_, i) => isItemSkipped(s, i, w)).length : 0) : 1;
export const doneUnitsOf = (s: Card, w: WeekIn) => s.type === 'superset' ? s.items.filter((_, i) => isItemDone(s, i, w)).length : (isDone(s, w) ? 1 : 0);

export function clearDone(week: WeekIn, s: Card) { if (!week.done) return; const done = week.done; delete done[s.id]; s.items.forEach((_, i) => delete done[itemKey2(s, i)]); }
// Skipping a card clears its done marks, except the exercises already ticked in a half-done superset: those stay done.
export function clearForSkip(week: WeekIn, s: Card) { if (s.type === 'superset' && !(week.done && week.done[s.id])) return; clearDone(week, s); }
export function setCardDone(week: Week, s: Card, on: boolean) { clearDone(week, s); if (on) { week.done[s.id] = true; if (week.skipped) delete week.skipped[s.id]; } }
export function setItemDone(week: Week, s: Card, idx: number, on: boolean): void {
  if (!isPaired(s)) return setCardDone(week, s, on);
  if (s.type === 'superset') {
    if (on && week.skipped) delete week.skipped[itemKey2(s, idx)]; // ticking a skipped exercise brings it back
    const cur = s.items.map((_, i) => isItemDone(s, i, week)); cur[idx] = on; clearDone(week, s);
    const live = cur.filter((_, i) => !isItemSkipped(s, i, week));
    if (live.length === cur.length && cur.every(Boolean)) week.done[s.id] = true; else cur.forEach((v, i) => { if (v) week.done[itemKey2(s, i)] = true; });
  } else { if (on && week.skipped) delete week.skipped[itemKey2(s, idx)]; clearDone(week, s); if (on) { week.done[s.id] = true; week.done[itemKey2(s, idx)] = true; } }
  if (on && week.skipped) delete week.skipped[s.id];
}
// Skip (or bring back) one exercise of a superset, or one option of an either/or, for the week; its tick goes with it. A superset that was
// ticked whole keeps the other exercises ticked one by one. Skipping every exercise or option skips the card (isSkipped).
export function setItemSkipped(week: Week, s: Card, idx: number, on: boolean): void {
  if (!isPaired(s)) return;
  week.skipped = week.skipped || {};
  const key = itemKey2(s, idx);
  if (!on) { delete week.skipped[key]; return; }
  if (s.type === 'superset') {
    const cur = s.items.map((_, i) => isItemDone(s, i, week)); cur[idx] = false; clearDone(week, s);
    cur.forEach((v, i) => { if (v) week.done[itemKey2(s, i)] = true; });
  } else if (isItemDone(s, idx, week)) clearDone(week, s); // the picked option is skipped: nothing is picked now
  week.skipped[key] = true;
}
// Totals for any list of cards. Skipped cards are left out of total and done.
export function tally(slots: Card[], w: WeekIn) {
  let total = 0, done = 0, skipped = 0;
  slots.forEach(s => { if (isSkipped(s, w)) { skipped++; if (s.type === 'superset') { const n = doneUnitsOf(s, w); total += n; done += n; } return; } total += unitsOf(s, w); done += doneUnitsOf(s, w); });
  return { total, done, skipped, full: total > 0 && done === total };
}
// A day is finished when its workout is: every card but Home and Optional ones (the sled) ticked or skipped, and at
// least one ticked. tally(...).full still needs every card; this is the looser test `isFinished` uses (it no longer raises a back-to-back suggestion).
export const countsForFinish = (s: { sec?: string }) => s.sec !== 'Home' && s.sec !== 'Optional';
export function isFinished(slots: (Card & { sec?: string })[], w: WeekIn) {
  const xs = slots.filter(countsForFinish);
  return xs.length > 0 && xs.every(s => isSkipped(s, w) || doneUnitsOf(s, w) === unitsOf(s, w)) && xs.some(s => doneUnitsOf(s, w) > 0);
}
/* ---------- Days and the rest day ----------
   week.rest = [N, ...] lists the rest days (displayed columns, ascending). Workouts fill the other columns in
   order, so each rest day pushes later workouts one day later. The layout is derived, so nothing stored
   changes and unticking undoes it. A workout pushed past the last column is hidden, and only skipped ones may be. */
export const DAYS = Array.from({ length: DAY_COUNT }, (_, i) => i + 1);
export const restsOf = (w: WeekIn | null | undefined): number[] => (w && Array.isArray(w.rest) ? w.rest : typeof w?.rest === 'number' && Number.isInteger(w.rest) ? [w.rest] : []); // a single number is how older files stored it
export const shownDay = (rest: number[] | undefined, d: number) => { let c = d; for (const r of rest || []) if (r <= c) c++; return c; }; // may pass DAY_COUNT: off the board
export const programDay = (rest: number[] | undefined, d: number) => ((rest || []).includes(d) ? null : d - (rest || []).filter(r => r < d).length);
// week.order[i] = the program day shown at workout position i + 1 (absent = normal order).
export const orderOf = (w: WeekIn | null | undefined): number[] => (w && isOrder(w.order) ? w.order : DAYS);
export const posOf = (w: WeekIn | null | undefined, d: number) => { const i = orderOf(w).indexOf(d); return i >= 0 ? i + 1 : Math.min(Math.max(Math.round(d) || 1, 1), DAY_COUNT); }; // always 1..7, even for a stray value
export const colOf = (w: WeekIn | null | undefined, d: number) => shownDay(restsOf(w), posOf(w, d)); // displayed column of a program day
export const dayAt = (w: WeekIn | null | undefined, c: number): number | null => { const p = programDay(restsOf(w), c); return p == null ? null : orderOf(w)[p - 1]; }; // program day shown in column c; null on the rest column
export const dayTitle = (day: { title?: string }, d: number) => (!day.title || /^Day \d+$/.test(day.title) ? `Day ${d}` : day.title);
const colOfSlot = (week: WeekIn, s: Slot) => colOf(week, (week.moved && week.moved[s.id]) || s.day);
// Cards that a rest day on column n would push off the board (on top of the week's current rest days).
export const overflowSlots = (week: WeekIn, slots: Slot[], n = 1) => {
  const rest = [...new Set([...restsOf(week), n])].sort((a, b) => a - b);
  return slots.filter(s => shownDay(rest, posOf(week, (week.moved && week.moved[s.id]) || s.day)) > DAY_COUNT);
};
// A rest day would push a workout off the board (skipped ones may go; they come back when the rest day is unticked).
export const restBlocked = (week: WeekIn, slots: Slot[], n: number) => overflowSlots(week, slots, n).some(s => !isSkipped(s, week));
// The workouts (distinct board days) that hold these cards, each as its list of cards.
export const workoutsOf = (week: WeekIn, slots: Slot[]): Slot[][] => {
  const by = new Map<number, Slot[]>();
  slots.forEach(s => { const p = posOf(week, (week.moved && week.moved[s.id]) || s.day); by.set(p, [...(by.get(p) || []), s]); });
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
};
// No card in play on column c: skipped cards do not count, and cards moved out sit in their new column.
export const emptyCol = (week: WeekIn, slots: Slot[], c: number) => dayAt(week, c) != null && (currentLayout(week, slots)[c] || []).every(s => isSkipped(s, week));
/* A rest on an empty day takes its place and shifts nothing: the day's workout (empty) goes to the last position of week.order, so
   later workouts keep their columns. Returns the new order, or null when the day is not empty or the week has no room for it. */
export function restInPlace(week: WeekIn, slots: Slot[], n: number): number[] | null {
  const rest = restsOf(week); const pd = dayAt(week, n);
  if (pd == null || rest.length + 1 >= DAY_COUNT || !emptyCol(week, slots, n)) return null;
  const order = [...orderOf(week).filter(v => v !== pd), pd];
  const next = { ...week, rest: [...rest, n].sort((a, b) => a - b), order };
  return overflowSlots(next, slots, n).some(s => !isSkipped(s, week)) ? null : order;
}
// Unticking a rest that took an empty day's place (week.restTook) puts that day back at the position column n has again; null when
// the rest did not take a day's place.
export function orderAfterUntick(week: WeekIn, n: number): number[] | null {
  const pd = restTookOf(week)[n]; if (!pd) return null;
  const pos = n - restsOf(week).filter(r => r < n).length; // where column n lands once it is a workout column again
  const others = orderOf(week).filter(v => v !== pd);
  return [...others.slice(0, pos - 1), pd, ...others.slice(pos - 1)];
}
export const restTookOf = (w: WeekIn | null | undefined): Record<string, number> => restTookIn(w?.restTook, restsOf(w));
// Rest dates by rest column (the one string older files kept is the first rest day's date).
export const restDatesOf = (w: WeekIn | null | undefined): Record<string, string> => restDatesIn(w?.restOn, restsOf(w));
// The dates when the rest days move from `from` to `to` (same count in order: the first rest keeps the first date), by new column.
export function moveRestDates<T = string>(dates: Record<string, T>, from: number[], to: number[]): Record<string, T> {
  const out: Record<string, T> = {};
  from.forEach((c, i) => { if (dates[c] && to[i] != null) out[to[i]] = dates[c]; });
  return out;
}
// The latest date a rest may carry: today in this week, the last day of a week that is over, the first day of one still to come.
export function restDateCap(weekStart: Date) { const today = ymd(new Date()); const start = ymd(weekStart), end = ymd(addDays(weekStart, 6)); return today < start ? start : today > end ? end : today; }
// A rest on column c gets that day's own date, or the latest allowed date when the day has not come yet.
export function restOwnDate(weekStart: Date, c: number) { const own = ymd(addDays(weekStart, c - 1)); const cap = restDateCap(weekStart); return own < cap ? own : cap; }
export function currentLayout(week: WeekIn, slots: Slot[]): Cols {
  const cols: Cols = Object.fromEntries(DAYS.map(d => [d, [] as Slot[]]));
  slots.forEach(s => { const c = colOfSlot(week, s); if (cols[c]) cols[c].push(s); });
  // A card moved here from another day sits at the top of the column; the rest keep program order.
  const isMoved = (s: Slot) => !!(week.moved && week.moved[s.id]);
  DAYS.forEach(c => { cols[c] = [...cols[c].filter(isMoved), ...cols[c].filter(s => !isMoved(s))]; });
  return cols;
}

/* ---------- Experiment cards (week.extra) ---------- */
// The Experiment list from a file or another device: valid entries, each id once.
export function normExperiments(list: unknown) {
  const seen = new Set<string>(); const out: Experiment[] = [];
  (Array.isArray(list) ? list : []).forEach(e => {
    const item = normExperimentItem(e);
    if (!item || seen.has(item.id)) return;
    seen.add(item.id); out.push(item);
  });
  return out;
}
export const extraSlots = (w: WeekIn): Slot[] => (w.extra || []).map(x => ({ id: x.id, day: x.day, type: 'single', sec: x.add ? 'Added' : 'To try', experiment: true, ...(x.add ? { added: true } : {}), items: [{ ex: x.ex, ph: x.ph }], ...(x.note ? { note: x.note } : {}) }));
// The week's cards: the program's, then the experiment cards added to this week.
// The cards of week `key` (its Sunday, YYYY-MM-DD): a card whose `from` is later has not started yet. Without `key`, every card.
// Board-facing: cards switched off in the Program tab are left out (lib/turnOff.ts), so the Board, its counts and the day-finished check never see them.
export const weekSlots = (prog: Program, w: WeekIn, key?: string) => onBoard(weekSlotsAll(prog, w, key));
// History-facing: every card of the week, switched off or not (export, trends, muscles, Excel import), so a logged set for an off card is never lost.
export const weekSlotsAll = (prog: Program, w: WeekIn, key?: string) => { const nw = normWeek(w); return [...applySplits(slotsFor(prog).filter(s => !key || !s.from || s.from <= key), nw.split), ...extraSlots(nw)]; };

// Same exercise already on the target day, the day before, or the day after (skipped cards don't count).
// Back-to-back follows the planner's rule: Home and either/or cards never clash, and neither does an exercise on
// every other workout day (the sled). The same exercise twice on one day always warns.
export function moveClashes(cfg: Cfg, week: WeekIn, slots: Slot[], s: Slot, day: number): string[] {
  const cols = currentLayout(week, slots); const out: string[] = [];
  // "Every day" is judged without the moved card (it is leaving its day); "light and frequent" with the card on the day it is
  // moving to, not the day it leaves: judged on its source day, a move onto a day that already has the exercise would still
  // count 3 days and hide a real back-to-back warning.
  const after: Cols = Object.fromEntries(DAYS.map(d => [d, (cols[d] || []).filter(o => o.id !== s.id)]));
  if (after[day]) after[day] = [s, ...after[day]];
  const daily = new Set([...dailyOf(currentLayout(week, slots.filter(o => o.id !== s.id)), week), ...lightOf(cfg, after, week)]);
  ([[day, 'the same day'], [day + 1, 'the day after'], [day - 1, 'the day before']] as [number, string][]).forEach(([d, rel]) => {
    const near = d !== day;
    if (!cols[d] || (near && !countsForClash(s))) return;
    cols[d].forEach(o => {
      if (o.id === s.id || isSkipped(o, week) || (near && !countsForClash(o))) return;
      s.items.forEach((it, i) => {
        if (near && daily.has(it.ex)) return;
        o.items.forEach((ot, j) => {
          if (ot.ex !== it.ex) return;
          const p = phaseOf(cfg, week, o, j), q = phaseOf(cfg, week, s, i);
          const ph = p ? ` (${PHASES[p].label}${q && q !== p ? ` there, ${PHASES[q].label} here` : ''})` : '';
          const name = exInfo(cfg, it.ex).n;
          out.push(d === day ? `${name} is already on Day ${d}${ph}, so you'd train it twice that day.` : `${name} is also on Day ${d}${ph}, ${rel}, so you'd train it on back-to-back days.`);
        });
      });
    });
  });
  return [...new Set(out)];
}

// Nearest column to `day` where the card wouldn't clash, skipping the rest day, `from` and any day with something
// already checked off; a tie goes to the later day.
export function altDay(cfg: Cfg, week: WeekIn, slots: Slot[], s: Slot, day: number, from: number): number | null {
  const cols = currentLayout(week, slots);
  for (let k = 1; k < DAY_COUNT; k++) for (const c of [day + k, day - k]) {
    if (c < 1 || c > DAY_COUNT || c === from || dayAt(week, c) == null) continue;
    if (cols[c].some(o => o.id !== s.id && o.items.some((_, i) => isItemDone(o, i, week)))) continue;
    if (!moveClashes(cfg, week, slots, s, c).length) return c;
  }
  return null;
}

/* ---------- A new day order after a day is finished ----------
   A clash is the same exercise on two neighboring columns. An exercise on every workout day is left out:
   no order can split it, and so are Home cards (daily habits) and either/or cards (you pick whichever is free).
   planOrder only suggests; the store writes week.order and week.rest on Apply. */
export const countsForClash = (s: Slot) => s.sec !== 'Home' && s.type !== 'either';
const exOfCol = (list: Slot[], w: WeekIn, skip: Set<string>) => new Set(list.filter(s => !isSkipped(s, w) && countsForClash(s)).flatMap(s => s.items.map(it => it.ex)).filter(ex => !skip.has(ex)));
// An exercise trained on 3 or more days of the week with fewer than 4 sets a session is light and frequent, so it is left out of clashes too:
// back-to-back days are what it is. Needs `cfg` for the prescription; a card with no "N ×" in it is never counted as light.
const lightOf = (cfg: Cfg | undefined, cols: Cols, w: WeekIn): Set<string> => {
  const days = new Map<string, Set<number>>(); const heavy = new Set<string>();
  if (!cfg) return new Set();
  DAYS.forEach(d => (cols[d] || []).forEach(s => {
    if (isSkipped(s, w) || !countsForClash(s)) return;
    s.items.forEach((it, j) => {
      const m = rxOf(cfg, it, phaseOf(cfg, w, s, j)).match(/(\d+)\s*×/);
      if (!m || Number(m[1]) >= 4) heavy.add(it.ex);
      days.set(it.ex, (days.get(it.ex) ?? new Set<number>()).add(d));
    });
  }));
  return new Set([...days].filter(([ex, ds]) => ds.size >= 3 && !heavy.has(ex)).map(([ex]) => ex));
};
const dailyOf = (cols: Cols, w: WeekIn, cfg?: Cfg): Set<string> => {
  const days = DAYS.map(d => exOfCol(cols[d], w, new Set())).filter(x => x.size);
  const every = days.length < 2 ? new Set<string>() : new Set([...days[0]].filter(ex => days.every(x => x.has(ex))));
  return new Set([...every, ...lightOf(cfg, cols, w)]);
};
const pairClash = (cols: Cols, w: WeekIn, skip: Set<string>, a: number, b: number) => { const x = exOfCol(cols[b] || [], w, skip); return [...exOfCol(cols[a] || [], w, skip)].filter(ex => x.has(ex)); };
const countFrom = (cols: Cols, w: WeekIn, skip: Set<string>, from: number) => DAYS.filter(c => c >= from && c < DAY_COUNT).reduce((n, c) => n + pairClash(cols, w, skip, c, c + 1).length, 0);
export const dailyExercises = (week: WeekIn, slots: Slot[], cfg?: Cfg) => { const cols = currentLayout(week, slots); return [...dailyOf(cols, week, cfg)]; };
export const dayClash = (week: WeekIn, slots: Slot[], a: number, b: number, cfg?: Cfg) => { const cols = currentLayout(week, slots); return pairClash(cols, week, dailyOf(cols, week, cfg), a, b); };
export const clashCount = (week: WeekIn, slots: Slot[], from: number, cfg?: Cfg) => { const cols = currentLayout(week, slots); return countFrom(cols, week, dailyOf(cols, week, cfg), from); };

// Every distinct arrangement of `items` (repeats allowed), the given order first.
function arrangements<T>(items: T[]): T[][] {
  const out: T[][] = []; const used = items.map(() => false); const cur: T[] = [];
  (function go() {
    if (cur.length === items.length) { out.push([...cur]); return; }
    const tried = new Set<T>();
    items.forEach((it, i) => { if (used[i] || tried.has(it)) return; tried.add(it); used[i] = true; cur.push(it); go(); cur.pop(); used[i] = false; });
  })();
  return out;
}

// Columns after doneCol a suggestion may change: rest columns, and workout columns with cards and nothing checked.
// An empty day stays put: it is where a rest day goes, so moving it could leave a rest day no room on the board.
const movableCols = (week: WeekIn, cols: Cols, doneCol: number) => DAYS.filter(c => c > doneCol && (dayAt(week, c) == null || (cols[c].length > 0 && !cols[c].some(s => s.items.some((_, i) => isItemDone(s, i, week))))));
const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
// What clashes now, one line per neighboring pair from the finished column on.
const clashLines = (cfg: Cfg, cols: Cols, week: WeekIn, skip: Set<string>, doneCol: number): string[] => DAYS.filter(c => c >= doneCol && c < DAY_COUNT).flatMap(c => {
  const shared = pairClash(cols, week, skip, c, c + 1); if (!shared.length) return [];
  return [`${listOf(shared.map(ex => exInfo(cfg, ex).n))} ${shared.length > 1 ? 'are' : 'is'} on Day ${c} and Day ${c + 1}.`];
});
const lexLess = (a: number[], b: number[]) => { const k = a.findIndex((v, i) => v !== b[i]); return k >= 0 && a[k] < b[k]; };
const outcomeOf = (before: number, after: number) => (after ? `leaves ${after} back-to-back repeat${after > 1 ? 's' : ''} instead of ${before}.` : 'fixes it.');

// After column doneCol is finished: the order of the later, unstarted columns (rest days included) with the fewest
// back-to-back repeats. Moving a rest day comes first: if that alone (workouts in the same order) cuts the repeats,
// it is the suggestion. Otherwise workouts may be reordered too. Ties go to the one that reorders the fewest
// workouts, then changes the fewest columns.
// Returns null unless it has fewer repeats than now; otherwise { order, rest, before, after, lines }.
type OrderPlan = { order: number[]; rest: number[]; before: number; after: number; lines: string[]; restOnly: boolean };
function searchOrder(cfg: Cfg, week: WeekIn, slots: Slot[], doneCol: number): OrderPlan | null {
  const cols = currentLayout(week, slots); const skip = dailyOf(cols, week, cfg);
  const rest = restsOf(week); const order = orderOf(week);
  const before = countFrom(cols, week, skip, doneCol);
  if (!before) return null;
  const R = 'R'; const items: (number | 'R')[] = DAYS.map(c => (rest.includes(c) ? R : dayAt(week, c) as number));
  // An empty day stays put: it is where a rest day goes, so moving it could leave a rest day no room on the board.
  const movable = movableCols(week, cols, doneCol);
  if (movable.length < 2) return null;
  const hidden = order.slice(DAY_COUNT - rest.length);
  const seq = items.filter((x): x is number => x !== R); const at = (d: number) => seq.indexOf(d);
  type Cand = { key: number[]; next: (number | 'R')[]; cand: Week };
  let best = null as Cand | null, bestRest = null as Cand | null;
  const better = (key: number[], b: Cand | null) => { const k = b ? key.findIndex((v, i) => v !== b.key[i]) : -1; return !b || (k >= 0 && key[k] < b.key[k]); };
  for (const arr of arrangements(movable.map(c => items[c - 1]))) {
    const next = [...items]; movable.forEach((c, i) => { next[c - 1] = arr[i]; });
    const cand: Week = { ...({ prog: null, done: {}, skipped: {}, moved: {}, ph: {}, warm: {} } as Week), ...week, rest: DAYS.filter(c => next[c - 1] === R), order: [...next.filter((x): x is number => x !== R), ...hidden] };
    const ws = next.filter(x => x !== R); let inv = 0;
    for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) if (at(ws[i]) > at(ws[j])) inv++;
    const key = [countFrom(currentLayout(cand, slots), cand, skip, doneCol), inv, next.filter((x, i) => x !== items[i]).length];
    if (better(key, best)) best = { key, next, cand };
    if (inv === 0 && better(key, bestRest)) bestRest = { key, next, cand };
  }
  if (!best) return null;
  const restOnly = !!(bestRest && bestRest.key[0] < before);
  if (restOnly) best = bestRest as Cand;
  const after = best.key[0];
  if (after >= before) return null;
  // Words: what clashes now, and what the new order changes.
  const lines = clashLines(cfg, cols, week, skip, doneCol);
  const changed = DAYS.filter(c => best.next[c - 1] !== items[c - 1]);
  const empty = (x: number) => !cols[colOf(week, x)].length;
  const label = (x: number | 'R') => (x === R ? 'Rest' : empty(x) ? 'empty day' : `Day ${colOf(week, x)}'s workout`);
  const the = (x: number | 'R') => (x === R ? 'your rest day' : empty(x) ? 'the empty day' : `Day ${colOf(week, x)}'s workout`);
  // Say it plainly when it is one swap of two workouts, or one day moved with the ones between shifting along.
  let what = changed.length === 2 && !changed.some(c => items[c - 1] === R || best.next[c - 1] === R) ? `Swapping Day ${changed[0]} and Day ${changed[1]}` : null;
  const from = [...DAYS.filter(c => items[c - 1] === R), ...DAYS.filter(c => items[c - 1] !== R)].map(c => c - 1); // a rest day first
  for (const p of from) for (let q = 0; !what && q < DAY_COUNT; q++) {
    const m = [...items]; const [x] = m.splice(p, 1); m.splice(q, 0, x);
    if (p !== q && m.every((v, i) => v === best.next[i])) what = `Moving ${the(x)} from Day ${p + 1} to Day ${q + 1}`;
  }
  const outcome = outcomeOf(before, after);
  const first = changed[0], last = changed[changed.length - 1];
  lines.push(what ? `${what} ${outcome}` : `New order for Days ${first} to ${last}: ${DAYS.filter(c => c >= first && c <= last).map(c => label(best.next[c - 1])).join(', ')}. That ${outcome}`);
  return { order: best.cand.order!, rest: best.cand.rest!, before, after, lines, restOnly };
}
export function planOrder(cfg: Cfg, week: WeekIn, slots: Slot[], doneCol: number) {
  const plan = searchOrder(cfg, week, slots, doneCol); if (!plan) return null;
  const { restOnly: _restOnly, ...out } = plan; // eslint-disable-line no-unused-vars
  return out;
}


// After column doneCol is finished: the one card move with the fewest back-to-back repeats. The card sits in a
// movable workout column and counts for clashes; it goes to another movable workout column that doesn't already have
// one of its exercises. The day it leaves keeps a card that counts toward finishing, and the move must not change
// which exercises are on every workout day (that would hide a repeat rather than fix it).
// Ties go to the target nearest the card, then the later day, then the first card on the board.
// Returns null unless it has fewer repeats than now; otherwise { slot, from, to, pd, before, after, lines }.
export function planCard(cfg: Cfg, week: WeekIn, slots: Slot[], doneCol: number) {
  const cols = currentLayout(week, slots); const skip = dailyOf(cols, week, cfg);
  const before = countFrom(cols, week, skip, doneCol);
  if (!before) return null;
  const open = movableCols(week, cols, doneCol).filter(c => dayAt(week, c) != null);
  const exs = (list: Slot[]) => new Set(list.filter(o => !isSkipped(o, week) && countsForClash(o)).flatMap(o => o.items.map(it => it.ex)));
  const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every(x => b.has(x));
  let best = null as { key: number[]; s: Slot; from: number; to: number } | null;
  open.forEach(from => cols[from].forEach(s => {
    if (!countsForClash(s) || isSkipped(s, week)) return;
    if (!cols[from].some(o => o !== s && countsForFinish(o))) return;
    open.forEach(to => {
      if (to === from) return;
      const there = exs(cols[to]); if (s.items.some(it => there.has(it.ex))) return;
      const next = { ...cols, [from]: cols[from].filter(o => o !== s), [to]: [...cols[to], s] };
      if (!sameSet(dailyOf(next, week, cfg), skip)) return;
      const key = [countFrom(next, week, skip, doneCol), Math.abs(to - from), -to];
      if (!best || lexLess(key, best.key)) best = { key, s, from, to };
    });
  }));
  if (!best || best.key[0] >= before) return null;
  const { s, from, to } = best; const after = best.key[0];
  const names = s.items.map(it => exInfo(cfg, it.ex).n);
  const what = s.type === 'superset' ? `the ${names.join(' + ')} superset` : names[0];
  const lines = [...clashLines(cfg, cols, week, skip, doneCol), `Moving ${what} from Day ${from} to Day ${to} ${outcomeOf(before, after)}`];
  return { slot: s.id, from, to, pd: dayAt(week, to), before, after, lines };
}

// What to suggest when a day is finished, smallest change first: moving the rest day (if that alone cuts the
// repeats), then one card, then a new day order, which wins only when it leaves fewer repeats than the card move.
// Returns null, { kind: 'order', order, rest, before, after, lines } or { kind: 'card', slot, from, to, pd, before, after, lines }.
export function planFix(cfg: Cfg, week: WeekIn, slots: Slot[], doneCol: number) {
  const order = searchOrder(cfg, week, slots, doneCol);
  const asOrder = () => { const { restOnly: _restOnly, ...o } = order!; return { kind: 'order' as const, ...o }; }; // eslint-disable-line no-unused-vars
  if (order && order.restOnly) return asOrder();
  const card = planCard(cfg, week, slots, doneCol);
  if (card && (!order || card.after <= order.after)) return { kind: 'card', ...card };
  return order ? asOrder() : null;
}

/* ---------- Yesterday's leftovers ---------- */
export const todayCol = (date: Date) => date.getDay() + 1; // the week runs Sunday (column 1) to Saturday (column 7)
// Cards in column c with nothing checked that aren't skipped; none on the rest column.
export const leftovers = (week: WeekIn, slots: Slot[], c: number): Slot[] => (dayAt(week, c) == null ? [] : currentLayout(week, slots)[c].filter(s => !isSkipped(s, week) && !s.items.some((_, i) => isItemDone(s, i, week))));
// Later columns a batch can move to: not the rest day and not already finished.
export function moveTargets(week: WeekIn, slots: Slot[], c: number) { const cols = currentLayout(week, slots); return DAYS.filter(d => d > c && dayAt(week, d) != null && !tally(cols[d], week).full); }

export function holdPlan(cfg: Cfg, week: WeekIn, logs: Logs, slot: Slot, idx: number) {
  const it = slot.items[idx]; const ph = phaseOf(cfg, week, slot, idx); const rx = rxOf(cfg, it, ph);
  const m = rx.match(/(\d+)\s*×\s*(\d+)(?:\s*[–-]\s*(\d+))?/); const sets = m ? Number(m[1]) : 4;
  const last = lastLog(logs, it.ex, ph); const hold = (last && last.sec) ? Number(last.sec) : (m ? Number(m[2]) : 30);
  return { sets, hold };
}

// Starting set rows for the log sheet: the prescription's set count, prefilled with the target.
export function planRows(cfg: Cfg, logs: Logs, it: CardItem, ph: PhaseKey | null | undefined): LogSet[] {
  const iso = isTimed(ph); const m = rxOf(cfg, it, ph).match(/(\d+)\s*×\s*(\d+)/); const n = m ? Number(m[1]) : 3; const t = targetOf(cfg, logs, it, ph);
  const reps = m ? Number(m[2]) : null; const hold = iso ? ((lastLog(logs, it.ex, ph) || {}).sec || reps) : null;
  return Array.from({ length: n }, () => iso ? { w: t.w ?? null, sec: hold } : { w: t.w ?? null, r: reps });
}

/* ---------- Check-offs log the plan ----------
   Checking an exercise off without logging it records the target shown on its card (marked auto), so it
   shows in Progress. Unchecking removes that entry, and logging real numbers for the slot that week
   replaces it. Returns only the exercises whose entries changed: {exId: entries}. */
export const AUTO_NOTE = 'From check-off';
/** The note on the entry a skip writes for the day it was skipped (an auto entry with no numbers, so stats and last-session lookups ignore it). */
export { SKIPPED_NOTE };
/** Keeps `week.moveTrail` in step with `week.moved` after a change: a card whose place changed gets a leg `{ on: date, day }` (day 0 = back on its own
 *  day); a second change on the same date replaces that leg, and a leg that puts the card back where it already was is dropped, so a move and
 *  its undo on one date leave nothing behind. Earlier legs stay, so a return home on a later date keeps the history. */
export function stampMoves(before: WeekIn, after: Week, date: string): void {
  const was = before.moved || {}; const now = after.moved || {}; const trail: Record<string, MoveLeg[]> = { ...(after.moveTrail || {}) };
  new Set([...Object.keys(was), ...Object.keys(now)]).forEach(id => {
    const day = now[id] ?? 0;
    if ((was[id] ?? 0) === day) return;
    const legs = [...(trail[id] || [])]; const leg = { on: date, day };
    if (legs.length && legs[legs.length - 1].on === date) legs[legs.length - 1] = leg; else legs.push(leg);
    if (legs[legs.length - 1].day === (legs.length > 1 ? legs[legs.length - 2].day : 0)) legs.pop(); // back where that stay began (a move and its undo on one date): no leg
    if (legs.length) trail[id] = legs.slice(-MAX_LEGS); else delete trail[id];
  });
  if (Object.keys(trail).length) after.moveTrail = trail; else delete after.moveTrail;
}
/** The program day a card sat on at the end of `date` (0 = its own day), from its trail. */
const placeOn = (legs: MoveLeg[], date: string) => legs.reduce((day, l) => (l.on <= date ? l.day : day), 0);
const weekOfEntry = (e: LogEntry) => e.wk || ymd(weekStartOf(parseDate(e.d)));
// The day a board was worked: the date most of its cards were logged on (each card counts once, by its earliest entry this week).
// A tie goes to the later date, so a session that runs past midnight shows the day it ended. One card moved in from another day
// therefore cannot take over the stamp.
// A card that is not done only counts by what was logged on it by hand: the entries a check-off writes (`auto`, a skip's too) belong to a day it was ticked on, so
// cards moved in from a day that was worked cannot hand this day their date (Day 5 and 6 reading 0/9 and 0/6 under "Thursday 11/12"). A day with nothing done and nothing logged is never stamped.
// A card counts only by what was written during the stay it is on now (`week.moveTrail`): what it was ticked for on another day, or while it was
// away, belongs to that stay. A move made on the same date as the tick still counts at the new place (the date is all an entry holds). A trail
// that does not end where the card sits (a merge left it behind) is ignored.
export function dayDate(cards: Slot[], logs: Logs, wk: string, week: WeekIn): string | null {
  const count = new Map<string, number>();
  cards.forEach(s => {
    const worked = doneUnitsOf(s, week) > 0; const place = week.moved?.[s.id] ?? 0; const trail = week.moveTrail?.[s.id]; const legs = trail && trail.length && trail[trail.length - 1].day === place ? trail : undefined;
    let first: string | null = null;
    s.items.forEach(it => (logs[it.ex] || []).forEach(e => { if (e.slot === s.id && e.d && weekOfEntry(e) === wk && (worked || !e.auto) && (!legs || placeOn(legs, e.d) === place) && (!first || e.d < first)) first = e.d; }));
    if (first) count.set(first, (count.get(first) || 0) + 1);
  });
  let best: string | null = null;
  count.forEach((n, d) => { if (!best || n > count.get(best)! || (n === count.get(best) && d > best)) best = d; });
  return best;
}
// removeLogged: unticking also removes what you logged yourself for the card this week (the checkboxes do; skipping doesn't).
export const newEntryId = () => 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// The planned numbers a check-off logs for item i of card s.
export function autoEntry(cfg: Cfg, logs: Logs, s: Slot, i: number, week: WeekIn, wk: string, date: string): LogEntry {
  const it = s.items[i]; const ph = phaseOf(cfg, week, s, i);
  return { id: newEntryId(), d: date, ph, ...summarizeSets(planRows(cfg, logs, it, ph), isTimed(ph)), slot: s.id, wk, auto: true, updatedAt: nowStamp() };
}
export function autoLogs(cfg: Cfg, logs: Logs, slots: Slot[], before: WeekIn, after: WeekIn, wk: string, date: string, { removeLogged = false } = {}): Logs {
  const out: Logs = {};
  slots.forEach(s => {
    const here = (e: LogEntry) => e.slot === s.id && weekOfEntry(e) === wk;
    let unticked = false;
    s.items.forEach((it, i) => {
      const was = isItemDone(s, i, before), now = isItemDone(s, i, after);
      const wasSk = isSkipped(s, before) || isItemSkipped(s, i, before), nowSk = isSkipped(s, after) || isItemSkipped(s, i, after);
      if (was === now && wasSk === nowSk) return;
      let L = out[it.ex] || logs[it.ex] || [];
      const isMark = (e: LogEntry) => e.auto && e.n === SKIPPED_NOTE && here(e);
      if (wasSk && !nowSk && L.some(isMark)) { L = L.filter(e => !isMark(e)); out[it.ex] = L; } // skipped no more: its entry goes
      if (was !== now) {
        if (now) {
          if (L.some(here)) return; // already logged for this card this week
          out[it.ex] = [...L, autoEntry(cfg, logs, s, i, after, wk, date)].sort((a, b) => a.d.localeCompare(b.d)); // sort-ok: ISO date strings
          return;
        }
        unticked = true;
        const keep = L.filter(e => !((removeLogged || e.auto) && here(e)));
        if (keep.length !== L.length) { out[it.ex] = keep; L = keep; }
      }
      if (nowSk && !wasSk && !L.some(here)) { // skipped: say so in the log for that day, unless a session is already logged for the card
        out[it.ex] = [...L, { id: newEntryId(), d: date, ph: phaseOf(cfg, after, s, i), slot: s.id, wk, auto: true as const, n: SKIPPED_NOTE, updatedAt: nowStamp() }].sort((a, b) => a.d.localeCompare(b.d)); // sort-ok: ISO date strings
      }
    });
    // A check-off logged under an exercise the card no longer has (it was changed in the Program tab) goes too.
    if (!unticked) return;
    const mine = new Set(s.items.map(it => it.ex));
    Object.keys(logs).forEach(ex => {
      if (mine.has(ex)) return;
      const L = out[ex] || logs[ex] || []; const keep = L.filter(e => !(e.auto && here(e)));
      if (keep.length !== L.length) out[ex] = keep;
    });
  });
  return out;
}

// Today when viewing the current week (or the day after it ends), otherwise the viewed week's Sunday.
// Compared as dates, not instants, so the whole of that next day counts.
export function defaultLogDate(weekStart: Date) { const today = ymd(new Date()); return (today >= ymd(weekStart) && today <= ymd(addDays(weekStart, 7))) ? today : ymd(weekStart); }

