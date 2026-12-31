import type { Cfg } from '../types.ts';
import { exInfo } from './data.js';
import { liftGoalsOf } from './liftGoal.js';
import { nameCmp } from './sort.js';

/* The Weight goals panel on Progress: every exercise that has a weight goal, logged or not, A to Z by name. */
export const goalExercises = (cfg: Cfg): { id: string; name: string }[] =>
  Object.keys(cfg.liftGoals || {}).filter(id => liftGoalsOf(cfg, id).length)
    .map(id => ({ id, name: exInfo(cfg, id).n })).sort(nameCmp(r => r.name, r => r.id));

/** One goal of an exercise as the compact row needs it. */
export type RowGoal = { key: string; target: number; pct: number; reached: boolean };

/** The goal a compact row leads with: the unreached goal nearest to done (highest percent, the first listed on a tie), or, when every goal is reached, the first one. Null when the exercise has no goal. */
export function headlineGoal<G extends RowGoal>(goals: readonly G[]): { goal: G; reached: boolean } | null {
  if (!goals.length) return null;
  const open = goals.filter(g => !g.reached);
  if (!open.length) return { goal: goals[0], reached: true };
  return { goal: open.reduce((a, b) => (b.pct > a.pct ? b : a)), reached: false };
}

/** Splits rows into the open list and the Reached fold, keeping their order. An exercise with at least one open goal stays open (that goal is its headline); only one whose goals are all reached goes to the fold; one with no goal at all (its last goal was just removed, so its Undo notice has somewhere to show) stays open. */
export function splitGoalRows<R extends { id: string }>(rows: readonly R[], goalsOf: (id: string) => readonly RowGoal[]): { open: R[]; reached: R[] } {
  const open: R[] = []; const reached: R[] = [];
  rows.forEach(r => { const gs = goalsOf(r.id); (gs.length && gs.every(g => g.reached) ? reached : open).push(r); });
  return { open, reached };
}

/** What the compact row reads from a goal's status (`liftGoalStatus`): `now` is the best lift toward that goal, null when nothing is logged. */
export type LiftGoalStatus = RowGoal & { now: number | null };
