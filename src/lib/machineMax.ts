import { PHASES } from './data.js';
import { validMax } from '../shared/validate.js';
import type { PhaseKey } from '../types.ts';

/* ---------- Machine max weight (brief machine-max-weight) ----------
   cfg.ex[id].max = the heaviest weight (lb) the machine goes to. Absent means no limit. Pure helpers: what the field accepts, whether a weight
   is above it, and the one line a Board card shows once the weight is at it. The suggestion clamp and the card's state are in logic.ts. */
export const MAX_ERR = 'Enter a max above 0, up to 2000, in 0.5 steps.';
export const REP_BONUS = 3; // at the max, "more reps" means the prescription's reps plus this

export type MaxInput = { ok: true; max: number | null } | { ok: false };

/** What was typed: empty means "no max", a good number is the max, anything else is refused. */
export function parseMax(text: string): MaxInput {
  const t = text.trim().replace(',', '.');
  if (t === '') return { ok: true, max: null };
  const n = /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  return validMax(n) ? { ok: true, max: n } : { ok: false };
}

/** The max that "Raise max" saves for a weight above it: the weight rounded up to the next 0.5 lb, never over the 2000 lb limit. */
export const raisedMax = (weight: number): number => Math.min(2000, Math.ceil(weight * 2) / 2);

/** The saved max as the field shows it ('' when none is saved or the stored value is not usable). */
export const maxText = (max: unknown): string => (validMax(max) ? String(max) : '');

/** An exercise's max, or null when it has none (or the stored value is not usable). */
export const maxOf = (cfg: { ex?: Record<string, { max?: unknown } | undefined> }, exId: string): number | null => {
  const m = cfg.ex?.[exId]?.max;
  return validMax(m) ? m : null;
};

/** The heaviest weight typed in a log form that is above the max, else null (no max, no weights, or nothing above it). */
export function aboveMax(weights: readonly unknown[], max: number | null): number | null {
  if (max == null) return null;
  const top = Math.max(0, ...weights.map(w => (w == null || (w as unknown) === '' ? 0 : Number(w))).filter(Number.isFinite));
  return top > max ? top : null;
}

/** The rep goal at the max: the prescription's reps plus 3 ("4 × 6" gives 9), or null for a hold ("4 × 15–30 s") or no prescription. */
export function repGoalOf(rx: string): number | null {
  if (/\d\s*s\b/.test(rx)) return null;
  const m = rx.match(/\d+\s*×\s*(\d+)/);
  return m ? Number(m[1]) + REP_BONUS : null;
}

// Where a lift goes when it cannot get heavier: a higher-rep phase. Isometric has none; Explosive and Mobility never get advice.
const NEXT_PHASE: Partial<Record<PhaseKey, PhaseKey>> = { strength: 'hyp', hyp: 'iso' };
const NO_ADVICE: readonly PhaseKey[] = ['exp', 'mob', 'cardio'];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lb = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} lb`;

export interface MaxAdviceIn {
  max: number;
  ph: PhaseKey | null | undefined;
  /** The rep goal (`repGoalOf` of the prescription), null for a hold or no prescription. */
  repGoal: number | null;
  /** The last session lifted the goal on every set at the max. */
  repsReached: boolean;
  /** The name of the exercise's next progression step, null when it has none or is on the last. */
  nextStep: string | null;
}

/** The one line under the weight at the max: what is left, in order (next progression step, more reps, a different phase, a harder variation or
 *  a new exercise), naming only what exists. '' for a phase that never suggests weight. */
export function maxAdviceOf(i: MaxAdviceIn): string {
  if (i.ph && NO_ADVICE.includes(i.ph)) return '';
  const held = i.ph === 'iso';
  const parts: string[] = [];
  if (i.nextStep) parts.push(`move to the next step (${i.nextStep})`);
  if (held) parts.push('hold each set longer');
  else if (!i.repsReached) parts.push(i.repGoal ? `go for ${i.repGoal} reps a set` : 'add reps');
  const to = i.ph ? NEXT_PHASE[i.ph] : undefined;
  if (to) parts.push(`switch to ${PHASES[to].label}`);
  if (!i.nextStep) parts.push('try a harder variation or a new exercise');
  const head = `At your machine max (${lb(i.max)})${i.repsReached && i.repGoal ? ` and ${i.repGoal} reps a set` : ''}.`;
  const list = parts.length === 1 ? parts[0] : parts.length === 2 ? `${parts[0]}, or ${parts[1]}` : `${parts.slice(0, -1).join(', ')}, or ${parts[parts.length - 1]}`;
  return `${head} ${cap(list)}.`;
}
