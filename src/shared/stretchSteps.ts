import type { Stretch, StretchStep } from '../types.ts';

/* ---------- Progression steps of one stretch ----------
   A stretch may carry `steps` (2 to MAX_STEPS short lines, easiest first) and `step` (1-based current step). No steps = an ordinary stretch.
   `step` is stored only when it is not 1, so a stretch on its first step is stored without it. Framework-free, so the client and the API
   share the rules (ADR 015, ADR 154). */

export const MAX_STEPS = 12;
export const MAX_STEP_LEN = 60;
export const MIN_STEPS = 2;

/** One step: its short name and an optional video link. */
const MAX_STEP_URL = 500;
const cleanName = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, MAX_STEP_LEN).trim() : '');
const cleanUrl = (v: unknown) => { const u = typeof v === 'string' ? v.trim().slice(0, MAX_STEP_URL) : ''; return /^https?:\/\//.test(u) ? u : ''; };

/** Clean list of steps: each a name (trimmed, spaces collapsed, cut to MAX_STEP_LEN) and an optional http(s) link, blank names dropped, at most MAX_STEPS.
    A plain string, as PR 1104 stored them, is read as a step with no link; everything returned is an object. Fewer than MIN_STEPS is no progression (undefined). */
export function normSteps(x: unknown): StretchStep[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const out: StretchStep[] = [];
  for (const v of x) {
    const n = cleanName(typeof v === 'string' ? v : v && typeof v === 'object' ? (v as { n?: unknown }).n : undefined);
    if (!n) continue;
    const url = v && typeof v === 'object' ? cleanUrl((v as { url?: unknown }).url) : '';
    out.push(url ? { n, url } : { n });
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

export interface StepInfo { step: number; total: number; name: string; url?: string; pct: number; steps: StretchStep[]; first: boolean; last: boolean }
/** What the board shows for a stretch with steps, or null for an ordinary stretch. */
export function stepInfo(item: Pick<Stretch, 'steps' | 'step'>): StepInfo | null {
  const steps = normSteps(item.steps);
  if (!steps) return null;
  const step = clampStep(item.step, steps.length);
  return { step, total: steps.length, name: steps[step - 1].n, ...(steps[step - 1].url ? { url: steps[step - 1].url } : {}), pct: Math.round(step / steps.length * 100), steps, first: step === 1, last: step === steps.length };
}
export const stepLabel = (i: StepInfo) => `Step ${i.step} of ${i.total} · ${i.name}`;

/** The step after moving `dir` (-1 back, 1 forward) from the item's current one; stops at the first and last. */
export const movedStep = (item: Pick<Stretch, 'steps' | 'step'>, dir: number) => { const i = stepInfo(item); return i ? clampStep(i.step + (dir < 0 ? -1 : 1), i.total) : 1; };

/** The editor's rows: one per step. `from` is the step's 1-based place when the editor opened (0 for a row added since), so the current step can follow its row. */
export interface StepRow { key: string; n: string; url: string; from: number }
let rowSeq = 0;
const newKey = () => `r${++rowSeq}`;
export const rowsOf = (steps?: StretchStep[]): StepRow[] => (steps || []).map((s, i) => ({ key: newKey(), n: s.n, url: s.url || '', from: i + 1 }));
export const addRow = (rows: StepRow[]): StepRow[] => (rows.length >= MAX_STEPS ? rows : [...rows, { key: newKey(), n: '', url: '', from: 0 }]);
export const removeRow = (rows: StepRow[], i: number): StepRow[] => rows.filter((_, j) => j !== i);
/** Swaps row `i` with its neighbour (dir -1 up, 1 down); unchanged at the ends. */
export function moveRow(rows: StepRow[], i: number, dir: number): StepRow[] {
  const j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || i >= rows.length || j < 0 || j >= rows.length) return rows;
  const out = rows.slice(); [out[i], out[j]] = [out[j], out[i]]; return out;
}
export const changeRow = (rows: StepRow[], i: number, patch: Partial<Pick<StepRow, 'n' | 'url'>>): StepRow[] => rows.map((r, j) => (j === i ? { ...r, ...patch } : r));
/** A row left wholly blank is not a step (it is dropped on save). */
const kept = (rows: StepRow[]) => rows.filter(r => r.n.trim() || r.url.trim());
export const rowsToSteps = (rows: StepRow[]): StretchStep[] => kept(rows).map(r => { const n = r.n.trim().replace(/\s+/g, ' '); const url = r.url.trim(); return url ? { n, url } : { n }; });
/** The step to be on after saving the rows: the one that was current keeps its place by following its row (moved, or others added or removed). Its row removed: the same number, kept within the list. */
export function followStep(rows: StepRow[], current: number): number {
  const k = kept(rows);
  const i = k.findIndex(r => r.from === current);
  return i >= 0 ? i + 1 : clampStep(current, k.length);
}
/** Why the rows cannot be saved, or null (none, or 2 to MAX_STEPS steps, each named, within the length, links starting http:// or https://). */
export function stepsError(steps: StretchStep[]): string | null {
  if (!steps.length) return null;
  if (steps.length < MIN_STEPS) return `Give at least ${MIN_STEPS} steps, or remove them all for no steps.`;
  if (steps.length > MAX_STEPS) return `Keep it to ${MAX_STEPS} steps.`;
  for (const [i, s] of steps.entries()) {
    if (!s.n.trim()) return `Give step ${i + 1} a name.`;
    if (s.n.length > MAX_STEP_LEN) return `Keep step ${i + 1} under ${MAX_STEP_LEN + 1} characters.`;
    if (s.url && s.url.trim().length > MAX_STEP_URL) return `Step ${i + 1}: video link is too long.`;
    if (s.url && !/^https?:\/\//.test(s.url.trim())) return `Step ${i + 1}: video link should start with http:// or https://`;
  }
  return null;
}
