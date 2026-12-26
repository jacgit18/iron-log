import { GOAL_MAX, GOAL_NOTE_MAX, GOAL_TITLE_MAX } from '../shared/goalList.js';
import { exerciseStepInfo, stepCaption } from './exerciseStep.js';
import type { Experiment, ProgramCfg, TodoGoal } from '../types.ts';

// The to-do goals list (brief todo-goals): what is open, what is done, what a row shows. Pure, so the panel only wires it.
export { GOAL_MAX, GOAL_NOTE_MAX, GOAL_TITLE_MAX };

/** The goals still to do, in stored order (newest first). */
export const openGoals = (list: readonly TodoGoal[]): TodoGoal[] => list.filter(g => !g.done);

/** The ticked goals, the latest tick first; goals ticked the same day keep their stored order. */
export const doneGoals = (list: readonly TodoGoal[]): TodoGoal[] =>
  list.map((g, i) => ({ g, i })).filter(x => x.g.done).sort((a, b) => (a.g.done! < b.g.done! ? 1 : a.g.done! > b.g.done! ? -1 : a.i - b.i)).map(x => x.g);

/** Counts for the switch label and the Done list. */
export const goalCounts = (list: readonly TodoGoal[]) => { const done = list.filter(g => g.done).length; return { open: list.length - done, done, total: list.length }; };

/** True when the list is full: the quick add says so. */
export const atGoalCap = (list: readonly TodoGoal[]) => list.length >= GOAL_MAX;

/** An open goal whose target date is before `today` (YYYY-MM-DD). */
export const isOverdue = (g: TodoGoal, today: string) => !g.done && !!g.by && g.by < today;

/** The title as typed, ready to store: trimmed and cut to its cap; '' when nothing is left. */
export const goalTitle = (raw: string) => raw.trim().slice(0, GOAL_TITLE_MAX).trim();

/** The exercise a goal links to, or '' when it has none or the exercise is no longer in the library (the goal keeps its text and drops the link). */
export const linkedExercise = (cfg: Pick<ProgramCfg, 'ex'>, g: TodoGoal) => (g.ex && cfg.ex?.[g.ex] ? g.ex : '');

/** True when the goal's exercise is already on the Ideas to try list (derived, never stored). */
export const inIdeas = (cfg: Pick<ProgramCfg, 'ex'>, g: TodoGoal, ideas: readonly Pick<Experiment, 'ex'>[]) => { const ex = linkedExercise(cfg, g); return !!ex && ideas.some(x => x.ex === ex); };

/** "Step 2 of 5 · Box pistol" for a goal whose exercise has two or more progression steps, from the exercise's own steps; null otherwise. */
export function goalStepLine(cfg: ProgramCfg, g: TodoGoal): { caption: string; name: string } | null {
  const ex = linkedExercise(cfg, g); if (!ex) return null;
  const info = exerciseStepInfo(cfg, ex);
  return info ? { caption: stepCaption(info), name: info.name } : null;
}

export type NoteBit = { text: string; url?: string };
/** A note split into plain text and web links (http or https), so the links can open; trailing punctuation stays outside the link. */
export function noteParts(note: string): NoteBit[] {
  const out: NoteBit[] = []; let at = 0;
  for (const m of note.matchAll(/https?:\/\/[^\s<>"]+/g)) {
    const url = m[0].replace(/[.,;:!?)\]]+$/, '');
    if (m.index > at) out.push({ text: note.slice(at, m.index) });
    out.push({ text: url, url });
    at = m.index + url.length;
  }
  if (at < note.length) out.push({ text: note.slice(at) });
  return out;
}
