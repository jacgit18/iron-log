import type { Stretch } from '../types.ts';

/* ---------- Progression steps of one stretch ----------
   A stretch may carry `steps` (2 to MAX_STEPS short lines, easiest first) and `step` (1-based current step). No steps = an ordinary stretch.
   `step` is stored only when it is not 1, so a stretch on its first step is stored without it. Framework-free, so the client and the API
   share the rules (ADR 015, ADR 107). */

export const MAX_STEPS = 12;
export const MAX_STEP_LEN = 60;
export const MIN_STEPS = 2;

/** Clean list of steps: trimmed, spaces collapsed, blank lines dropped, each cut to MAX_STEP_LEN, at most MAX_STEPS. Fewer than MIN_STEPS is no progression (undefined). */
export function normSteps(x: unknown): string[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const out: string[] = [];
  for (const v of x) {
    if (typeof v !== 'string') continue;
    const s = v.trim().replace(/\s+/g, ' ').slice(0, MAX_STEP_LEN).trim();
    if (s) out.push(s);
    if (out.length === MAX_STEPS) break;
  }
  return out.length >= MIN_STEPS ? out : undefined;
}

/** The current step, 1 to `total`; a missing or bad value is step 1. */
export const clampStep = (step: unknown, total: number) => (typeof step === 'number' && Number.isInteger(step) ? Math.min(Math.max(step, 1), Math.max(total, 1)) : 1);

/** The steps and current step to store on a stretch: `{}` for an ordinary one, `{steps}` on step 1, `{steps, step}` past it. */
export function stepFields(steps: unknown, step: unknown): Pick<Stretch, 'steps' | 'step'> {
  const s = normSteps(steps);
  if (!s) return {};
  const n = clampStep(step, s.length);
  return n > 1 ? { steps: s, step: n } : { steps: s };
}

export interface StepInfo { step: number; total: number; name: string; pct: number; steps: string[]; first: boolean; last: boolean }
/** What the board shows for a stretch with steps, or null for an ordinary stretch. */
export function stepInfo(item: Pick<Stretch, 'steps' | 'step'>): StepInfo | null {
  const steps = normSteps(item.steps);
  if (!steps) return null;
  const step = clampStep(item.step, steps.length);
  return { step, total: steps.length, name: steps[step - 1], pct: Math.round(step / steps.length * 100), steps, first: step === 1, last: step === steps.length };
}
export const stepLabel = (i: StepInfo) => `Step ${i.step} of ${i.total} · ${i.name}`;

/** The step after moving `dir` (-1 back, 1 forward) from the item's current one; stops at the first and last. */
export const movedStep = (item: Pick<Stretch, 'steps' | 'step'>, dir: number) => { const i = stepInfo(item); return i ? clampStep(i.step + (dir < 0 ? -1 : 1), i.total) : 1; };

/** The editor's textarea: one step per line. */
export const stepsText = (steps?: string[]) => (steps || []).join('\n');
export const parseStepsText = (text: string): string[] => text.split(/\r?\n/).map(l => l.trim().replace(/\s+/g, ' ')).filter(Boolean);
/** Why the typed lines cannot be saved, or null (none typed, or 2 to MAX_STEPS lines each within the length). */
export function stepsError(lines: string[]): string | null {
  if (!lines.length) return null;
  if (lines.length < MIN_STEPS) return `Give at least ${MIN_STEPS} steps, one per line, or clear the box for no steps.`;
  if (lines.length > MAX_STEPS) return `Keep it to ${MAX_STEPS} steps.`;
  if (lines.some(l => l.length > MAX_STEP_LEN)) return `Keep each step under ${MAX_STEP_LEN + 1} characters.`;
  return null;
}
