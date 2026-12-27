// Turns a checked draft into a saved program (brief ai-assistant-phase-2, ADR 163). Pure: the store action `createProgramFromDraft` adds the result to the library;
// nothing here touches the Board, programs A and B or the log. The weight is the person's own last logged one, never the model's guess (`suggestedLb` is not read here).
import { exInfo, withAllDays } from './data.js';
import { setsOfEntry } from './logic.js';
import { DRAFT_LIMITS, rxText, type ProgramDraft } from '../shared/programDraft.js';
import type { Cfg, Logs, Program, ProgramItem, ProgramSlot } from '../types.ts';

/** The weight of the heaviest set of the exercise's latest session logged by hand (a check-off logs the target, so it never counts); null when never logged or a bodyweight lift with no weight. */
export function lastLoggedWeight(logs: Logs, exId: string): number | null {
  const mine = (logs[exId] ?? []).filter(e => !e.auto);
  if (!mine.length) return null;
  const last = mine.reduce((a, e) => (e.d >= a.d ? e : a));
  const w = Math.max(0, ...setsOfEntry(last).map(s => (typeof s.w === 'number' && Number.isFinite(s.w) ? s.w : 0)));
  return w > 0 ? w : null;
}

/** The name a saved draft gets: the title and " (draft)", all within 60 characters. */
export const savedName = (title: string): string => `${title.trim().slice(0, DRAFT_LIMITS.title - ' (draft)'.length).trim() || 'Drafted program'} (draft)`;

/** The first exercise of the draft that is no longer in the library (another tab removed it), as a sentence that disables Save; null when all are there. `names` is what the card showed. */
export function draftIssue(draft: ProgramDraft, cfg: Cfg, names: Readonly<Record<string, string>> = {}): string | null {
  for (const d of draft.days) for (const it of d.items) {
    if (!Object.hasOwn(cfg.ex ?? {}, it.ex)) return `${names[it.ex] ?? exInfo(cfg, it.ex).n} is no longer in your library. Ask me for a new draft.`;
  }
  return null;
}

/** The program: one single card for each exercise, the section named for the day's title (as the starters do), `Day n` as the day title, padded to seven days by `withAllDays`. `key` is the card id prefix. */
export function programFromDraft(draft: ProgramDraft, logs: Logs, key = 'N', from?: string): Program {
  const days = draft.days.map((d, di) => ({
    title: `Day ${di + 1}`,
    slots: d.items.map((it, si): ProgramSlot => ({
      id: `${key}-d${di + 1}s${si + 1}`,
      sec: d.title,
      ...(from ? { from } : {}),
      items: [{ ex: it.ex, ph: it.phase, w: lastLoggedWeight(logs, it.ex), rx: rxText(it) } satisfies ProgramItem],
    })),
  }));
  return { ...withAllDays({ days, sledAdded: true, sledTop: true } as never), key: 'N' };
}

export interface CardRow { id: string; name: string; rx: string; lastLb: number | null; suggestedLb: number | null }
export interface CardDay { title: string; rows: CardRow[] }

/** What the draft card draws: each day's exercises with the prescription, the person's own last weight (saved on Save) and the model's guess (shown, labelled, never saved). */
export function cardDays(draft: ProgramDraft, cfg: Cfg, logs: Logs): CardDay[] {
  return draft.days.map(d => ({
    title: d.title,
    rows: d.items.map(it => ({ id: it.ex, name: exInfo(cfg, it.ex).n, rx: rxText(it), lastLb: lastLoggedWeight(logs, it.ex), suggestedLb: it.suggestedLb ?? null })),
  }));
}

/** The names the card showed, kept so a later "no longer in your library" sentence can name an exercise that has gone. */
export const namesOf = (draft: ProgramDraft, cfg: Cfg): Record<string, string> => Object.fromEntries(draft.days.flatMap(d => d.items).map(it => [it.ex, exInfo(cfg, it.ex).n]));
