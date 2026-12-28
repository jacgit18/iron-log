/* Cardio on the Board (brief cardio-logging, PR 2, ADR 182). A cardio exercise is a card whose every exercise is in the `cardio` phase. It is never drawn as a workout card:
   it is one thin tracked row in the day's Pre-workout or Post-workout section (`cfg.ex[id].cardioAt`, default Post) and it is not counted in the day or the week bar.
   Pure helpers only; the logic that reads logs and phases lives here so the components just wire it. */
import type { Cfg, FlatSlot, LibraryItem, LogEntry, Logs, Program } from '../types.ts';
import { currentLayout, defaultPhase, isItemDone, isSkipped, phaseOf, rxOf } from './logic.js';
import { cardioLine, cardioPlanEntry, isCardio } from './cardio.js';
import { exInfo, slotsFor } from './data.js';

type WeekIn = Parameters<typeof phaseOf>[1];
type CardLike = { id: string; items: { ex: string }[]; type?: FlatSlot['type'] };
type Slotish = FlatSlot;

/** The card's exercises are all Cardio (a mixed card stays a workout card: the editor refuses to save one). */
export const isCardioSlot = (cfg: Cfg, week: WeekIn, s: CardLike): boolean => s.items.length > 0 && s.items.every((_, i) => isCardio(phaseOf(cfg, week, s as Slotish, i)));

/** The cards the Board draws as workout cards, counts and finishes a day by: everything but the cardio cards. */
export const workoutSlots = <T extends CardLike>(cfg: Cfg, week: WeekIn, slots: T[]): T[] => slots.filter(s => !isCardioSlot(cfg, week, s));

/** Which half of the day a cardio exercise sits in: the exercise's own choice, Post when it has none. */
export const cardioPartOf = (cfg: Cfg, exId: string): 'pre' | 'post' => (exInfo(cfg, exId).cardioAt === 'pre' ? 'pre' : 'post');

export type CardioRowData = { slotId: string; idx: number; ex: string; name: string; done: boolean; line: string; planned: boolean };

/** This week's entry for the exercise on this card (the check-off or the one logged by hand), newest last wins. */
export function cardioEntryFor(logs: Logs, ex: string, slotId: string, wk: string): LogEntry | null {
  const L = (logs[ex] || []).filter(e => e.slot === slotId && e.wk === wk);
  return L.length ? L[L.length - 1]! : null;
}

/** What a tick does on a cardio row: log the planned minutes, open the Log sheet (the target names no minutes), or untick (logged already). */
export type CardioTick = 'log' | 'sheet' | 'untick';
export function cardioTickAction(cfg: Cfg, week: WeekIn, s: Slotish, idx: number): CardioTick {
  if (isItemDone(s, idx, week)) return 'untick';
  const it = s.items[idx]!;
  return cardioPlanEntry(rxOf(cfg, it, phaseOf(cfg, week, s, idx)), 'cardio', '2000-01-01') ? 'log' : 'sheet';
}

/** The row's one line: what was logged (`30 min · effort 6 · 8.2 km · 142 bpm`), else the plan (the target's own minutes and effort), else the target text, else a prompt. */
export function cardioRowLine(cfg: Cfg, week: WeekIn, logs: Logs, wk: string, s: Slotish, idx: number): { line: string; planned: boolean } {
  const it = s.items[idx]!; const done = isItemDone(s, idx, week);
  const entry = done ? cardioEntryFor(logs, it.ex, s.id, wk) : null;
  if (entry) { const l = cardioLine(entry); if (l) return { line: l, planned: false }; }
  const rx = rxOf(cfg, it, phaseOf(cfg, week, s, idx));
  const plan = cardioPlanEntry(rx, 'cardio', '2000-01-01');
  if (plan) return { line: cardioLine(plan as LogEntry), planned: true };
  return { line: rx.trim() || 'Tap to set the time', planned: true };
}

/** The cardio rows one Board column draws in one half of its day, in program order. A skipped card has no row. */
export function cardioRowsOf(cfg: Cfg, week: WeekIn, logs: Logs, wk: string, slots: Slotish[], col: number, part: 'pre' | 'post'): CardioRowData[] {
  const out: CardioRowData[] = [];
  (currentLayout(week, slots)[col] || []).forEach(s => {
    if (!isCardioSlot(cfg, week, s) || isSkipped(s, week)) return;
    s.items.forEach((it, idx) => {
      if (cardioPartOf(cfg, it.ex) !== part) return;
      const { line, planned } = cardioRowLine(cfg, week, logs, wk, s, idx);
      out.push({ slotId: s.id, idx, ex: it.ex, name: exInfo(cfg, it.ex).n, done: isItemDone(s, idx, week), line, planned });
    });
  });
  return out;
}

/** The editor refuses a card that mixes Cardio with lifts (a cardio exercise is a row, a lift is a card): the message, or '' when the phases are fine. */
export const cardioMixError = (phases: readonly (string | null | undefined)[]): string => {
  const n = phases.filter(p => p === 'cardio').length;
  return n > 0 && n < phases.length ? 'Cardio goes on a card of its own: make every exercise on this card Cardio, or none of them.' : '';
};

/** Setting this exercise's default phase to Cardio would put a cardio-phase item on a card that also holds lifts (the default fills every card where the exercise has no phase of its own). */
export function cardioDefaultMixed(cfg: Cfg, programs: Record<string, Program>, library: readonly LibraryItem[], exId: string): boolean {
  const progs = [...Object.values(programs), ...library.map(it => ({ ...it.prog, key: 'N' }))];
  return progs.some(p => { try { return slotsFor(p as Program).some(sl => {
    if (!sl.items.some(x => x.ex === exId)) return false;
    // Saving the default drops the slot defaults of this exercise's items that have no phase of their own (setExerciseDefault), so judge the card without them.
    const phDef = { ...(cfg.phDef || {}) }; sl.items.forEach((x, i) => { if (x.ex === exId && !x.ph) delete phDef[`${sl.id}:${i}`]; });
    const next = { ...cfg, phDef, exPh: { ...(cfg.exPh || {}), [exId]: 'cardio' as const } };
    return !!cardioMixError(sl.items.map((_, i) => defaultPhase(next, sl, i)));
  }); } catch { return false; } }); // a malformed saved program has no card to mix
}
