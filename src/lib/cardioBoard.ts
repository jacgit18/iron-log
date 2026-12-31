/* Cardio on the Board (brief cardio-logging, PR 2, ADR 182). A cardio exercise is a card whose every exercise is in the `cardio` phase. It is never drawn as a workout card:
   it is one thin tracked row in the day's Pre-workout or Post-workout section (`cfg.ex[id].cardioAt`, default Post) and it is not counted in the day or the week bar.
   Pure helpers only; the logic that reads logs and phases lives here so the components just wire it. */
import type { Cfg, FlatSlot, LibraryItem, LogEntry, Logs, PhaseKey, Program } from '../types.ts';
import { currentLayout, defaultPhase, isItemDone, isSkipped, phaseOf, rxOf } from './logic.js';
import { cardioLine, cardioPlanEntry, isCardio, parseCardioRx } from './cardio.js';
import { maxHrOf, sessionVerdict, zoneTargetText } from './cardioZones.js';
import { LIFT_PH_KEYS, exInfo, slotsFor } from './data.js';

type WeekIn = Parameters<typeof phaseOf>[1];
type CardLike = { id: string; items: { ex: string }[]; type?: FlatSlot['type'] };
type Slotish = FlatSlot;

/** The card's exercises are all Cardio (a mixed card stays a workout card: the editor refuses to save one). */
export const isCardioSlot = (cfg: Cfg, week: WeekIn, s: CardLike): boolean => s.items.length > 0 && s.items.every((_, i) => isCardio(phaseOf(cfg, week, s as Slotish, i)));

/** The cards the Board draws as workout cards, counts and finishes a day by: everything but the cardio cards. */
export const workoutSlots = <T extends CardLike>(cfg: Cfg, week: WeekIn, slots: T[]): T[] => slots.filter(s => !isCardioSlot(cfg, week, s));

/** Which half of the day a cardio exercise sits in: the exercise's own choice, Post when it has none. */
export const cardioPartOf = (cfg: Cfg, exId: string): 'pre' | 'post' => (exInfo(cfg, exId).cardioAt === 'pre' ? 'pre' : 'post');

/** `skipped`: the card is skipped for this week (brief cardio-skip): the row stays, struck through, with an Undo; it is never `done`. */
export type CardioRowData = { slotId: string; idx: number; ex: string; name: string; done: boolean; line: string; planned: boolean; skipped: boolean };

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

/** The row's one line: what was logged (`30 min · effort 6 · 8.2 km · 142 bpm · In zone`), else the plan (the target's own minutes and effort), else the target text, else a prompt. */
export function cardioRowLine(cfg: Cfg, week: WeekIn, logs: Logs, wk: string, s: Slotish, idx: number): { line: string; planned: boolean } {
  const it = s.items[idx]!; const done = isItemDone(s, idx, week);
  const rx = rxOf(cfg, it, phaseOf(cfg, week, s, idx));
  const zone = parseCardioRx(rx).zone ?? null; // brief cardio-zones: a "Zone 2" target adds the band, and a logged average gets its chip
  const max = zone == null ? null : maxHrOf(cfg, logs).max;
  const entry = done ? cardioEntryFor(logs, it.ex, s.id, wk) : null;
  if (entry) { const l = cardioLine(entry, sessionVerdict(entry, zone, max)); if (l) return { line: l, planned: false }; }
  const plan = cardioPlanEntry(rx, 'cardio', '2000-01-01');
  if (plan) { const l = cardioLine(plan as LogEntry); return { line: zone == null ? l : `${l} · ${zoneTargetText(zone, max)}`, planned: true }; }
  return { line: rx.trim() || 'Tap to set the time', planned: true };
}

/** The line a skipped row shows in place of its plan. */
export const CARDIO_SKIPPED_LINE = 'Skipped for this week';

/** The cardio rows one Board column draws in one half of its day, in program order. A card skipped for the week keeps its row, flagged `skipped` (struck through, with an Undo). */
export function cardioRowsOf(cfg: Cfg, week: WeekIn, logs: Logs, wk: string, slots: Slotish[], col: number, part: 'pre' | 'post'): CardioRowData[] {
  const out: CardioRowData[] = [];
  (currentLayout(week, slots)[col] || []).forEach(s => {
    if (!isCardioSlot(cfg, week, s)) return;
    const skipped = isSkipped(s, week);
    s.items.forEach((it, idx) => {
      if (cardioPartOf(cfg, it.ex) !== part) return;
      if (skipped) { out.push({ slotId: s.id, idx, ex: it.ex, name: exInfo(cfg, it.ex).n, done: false, line: CARDIO_SKIPPED_LINE, planned: false, skipped: true }); return; }
      const { line, planned } = cardioRowLine(cfg, week, logs, wk, s, idx);
      out.push({ slotId: s.id, idx, ex: it.ex, name: exInfo(cfg, it.ex).n, done: isItemDone(s, idx, week), line, planned, skipped: false });
    });
  });
  return out;
}

/** The editor refuses a card that mixes Cardio with lifts (a cardio exercise is a row, a lift is a card): the message, or '' when the phases are fine. */
export const cardioMixError = (phases: readonly (string | null | undefined)[]): string => {
  const n = phases.filter(p => p === 'cardio').length;
  return n > 0 && n < phases.length ? 'Cardio goes on a card of its own: make every exercise on this card Cardio, or none of them.' : '';
};

/** Every card of every program and saved version, with `shared`: its id does not name one card, so its slot defaults (`cfg.phDef`, keyed by card id) are neither trusted by the Cardio guard nor deleted by `setExerciseDefault`.
 * One rule: a card is shared when its id is a generated `N-d1s1` id (a saved version has no key, so every version's unnamed cards read `N-d1s1`, `N-d1s2`...), or when another card, live or saved, has the same stored id with different items.
 * Same id and same items (a live card and its own saved copy, a card saved twice) is one card and is not shared. */
export function programCards(programs: Record<string, Program>, library: readonly LibraryItem[]): { sl: FlatSlot; shared: boolean }[] {
  const out: FlatSlot[] = [];
  [...Object.values(programs), ...library.map(it => ({ ...it.prog, key: 'N' }))].forEach(p => { try { out.push(...slotsFor(p as Program)); } catch { /* a malformed saved program has no card */ } });
  const look = (sl: FlatSlot) => sl.items.map(x => `${x.ex}|${x.ph || ''}`).join(','); // the least that identifies a card: its exercises and own phases, in order
  const kinds = new Map<string, Set<string>>(); out.forEach(sl => { const k = kinds.get(sl.id) || new Set<string>(); k.add(look(sl)); kinds.set(sl.id, k); });
  return out.map(sl => ({ sl, shared: /^N-d\d+s\d+$/.test(sl.id) || (kinds.get(sl.id)?.size || 0) > 1 }));
}

/** The phases the Day add sheet offers: the lift phases, plus Cardio only when the chosen exercise's default is Cardio (a week-only card holds one exercise, so a cardio card there is always valid). */
export const dayAddPhaseKeys = (ph: string | null | undefined): readonly PhaseKey[] => (ph === 'cardio' ? [...LIFT_PH_KEYS, 'cardio'] : LIFT_PH_KEYS);

/** Setting this exercise's default phase to Cardio would put a cardio-phase item on a card that also holds lifts (the default fills every card where the exercise has no phase of its own). Cards added for one week only hold one exercise each, so they never mix. */
export function cardioDefaultMixed(cfg: Cfg, programs: Record<string, Program>, library: readonly LibraryItem[], exId: string): boolean {
  return programCards(programs, library).some(({ sl, shared }) => {
    if (!sl.items.some(x => x.ex === exId)) return false;
    // Saving the default drops the slot defaults of this exercise's items that have no phase of their own (setExerciseDefault), so judge the card without them.
    // A shared card keeps every slot default (setExerciseDefault leaves them alone) and they may belong to another card: refuse if the card is mixed with them or without them.
    const dropped = { ...(cfg.phDef || {}) }; sl.items.forEach((x, i) => { if (x.ex === exId && !x.ph) delete dropped[`${sl.id}:${i}`]; });
    const variants = shared ? [{ ...(cfg.phDef || {}) }, {}] : [dropped];
    return variants.some(phDef => { const next = { ...cfg, phDef, exPh: { ...(cfg.exPh || {}), [exId]: 'cardio' as const } }; return !!cardioMixError(sl.items.map((_, i) => defaultPhase(next, sl, i))); });
  });
}
