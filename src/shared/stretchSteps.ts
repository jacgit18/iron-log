import type { Stretch, StretchStep } from '../types.ts';
import { isVideoUrl } from '../lib/data.js';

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
const cleanUrl = (v: unknown) => { const u = typeof v === 'string' ? v.trim().slice(0, MAX_STEP_URL) : ''; return u && isVideoUrl(u) ? u : ''; };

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

export interface StepInfo { step: number; total: number; name: string; url?: string; steps: StretchStep[]; first: boolean; last: boolean }
/** What the board shows for a stretch with steps, or null for an ordinary stretch. */
export function stepInfo(item: Pick<Stretch, 'steps' | 'step'>): StepInfo | null {
  const steps = normSteps(item.steps);
  if (!steps) return null;
  const step = clampStep(item.step, steps.length);
  return { step, total: steps.length, name: steps[step - 1].n, ...(steps[step - 1].url ? { url: steps[step - 1].url } : {}), steps, first: step === 1, last: step === steps.length };
}

/** The step after moving `dir` (-1 back, 1 forward) from the item's current one; stops at the first and last. */
export const movedStep = (item: Pick<Stretch, 'steps' | 'step'>, dir: number) => { const i = stepInfo(item); return i ? clampStep(i.step + (dir < 0 ? -1 : 1), i.total) : 1; };

/* ---------- Progression steps of one exercise (brief exercise-progression-steps) ----------
   The same steps, stored on the exercise as `prog` and `progAt` (`ExerciseInfo.step` is the weight step in lb). */
type ProgInfo = { prog?: unknown; progAt?: unknown };
/** The `prog` and `progAt` to store on an exercise: `{}` for none, `{prog}` on step 1, `{prog, progAt}` past it. */
export function progFields(steps: unknown, at: unknown): { prog?: StretchStep[]; progAt?: number } {
  const f = stepFields(steps, at);
  return f.steps ? { prog: f.steps, ...(f.step ? { progAt: f.step } : {}) } : {};
}
/** The exercise's current step (name, link, place), or null for an exercise with no steps. */
export const progInfo = (info: ProgInfo | undefined | null): StepInfo | null => (info ? stepInfo({ steps: info.prog as StretchStep[] | undefined, step: info.progAt as number | undefined }) : null);
/** The name noted on a log entry for an exercise on a step: the current step's name, or undefined. */
export const progStepName = (info: ProgInfo | undefined | null): string | undefined => progInfo(info)?.name;

/* ---------- The editor's rows: one per step, a name field and a link field (brief stretch-step-rows) ---------- */

/** One editor row. `key` is its identity while the sheet is open (it survives moves and removals), never stored. */
export interface StepRow { key: number; n: string; url: string }
export const blankRow = (key: number): StepRow => ({ key, n: '', url: '' });
/** The rows to show for a stretch's steps; keys start at `from`. */
export const stepsToRows = (steps: StretchStep[] | undefined, from = 1): StepRow[] => (steps || []).map((s, i) => ({ key: from + i, n: s.n, url: s.url || '' }));
/** The rows after moving row `i` by `dir` (-1 up, 1 down); the same list when it cannot move. */
export function moveRow(rows: StepRow[], i: number, dir: number): StepRow[] {
  const j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || i >= rows.length || j < 0 || j >= rows.length) return rows;
  const out = rows.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
const isEmpty = (r: StepRow) => !r.n.trim() && !r.url.trim();
/** The steps to save: a row with neither name nor link is ignored; spaces in a name collapsed; a link trimmed. */
export const rowsToSteps = (rows: StepRow[]): StretchStep[] =>
  rows.filter(r => !isEmpty(r)).map(r => { const n = r.n.trim().replace(/\s+/g, ' '); const url = r.url.trim(); return url ? { n, url } : { n }; });
/** The step number to keep when row `i` (the current one) is removed: the rows above it that are not empty, plus one (an empty row is dropped on Save, so it holds no number). */
export const numberAfterRemoving = (rows: StepRow[], i: number) => rows.slice(0, i).filter(r => !isEmpty(r)).length + 1;
/** Text pasted into a name box: a link in it goes to the link box and the rest is the name, or null when it holds no http(s) link (nothing to move). The name is not cut here: a name that is too long shows the length error. */
export function splitPastedLink(text: string): { name: string; url: string } | null {
  const m = /https?:\/\/\S+/i.exec(text);
  if (!m) return null;
  return { name: (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(), url: m[0] };
}
/** The step to be on after the rows are edited: the row that was current keeps its place by identity (its key), wherever it was moved.
    Its row removed or empty: `fallback` (the number it had), kept within the list. */
export function stepAfterEdit(rows: StepRow[], curKey: number | null, fallback: number): number {
  const kept = rows.filter(r => !isEmpty(r));
  const at = curKey === null ? -1 : kept.findIndex(r => r.key === curKey);
  return at >= 0 ? at + 1 : clampStep(fallback, kept.length);
}
/** Why the rows cannot be saved, or null. Numbers are the rows as shown. `count: false` leaves out the count (the editor shows the rest while typing). */
export function rowsError(rows: StepRow[], opts: { count?: boolean } = {}): string | null {
  const used = rows.filter(r => !isEmpty(r));
  if (!used.length) return null;
  for (const [i, r] of rows.entries()) {
    if (isEmpty(r)) continue;
    if (!r.n.trim()) return `Give step ${i + 1} a name.`;
    if (r.n.trim().length > MAX_STEP_LEN) return `Keep step ${i + 1} under ${MAX_STEP_LEN + 1} characters.`;
    if (NAME_HAS_LINK.test(r.n)) return `Step ${i + 1}: put the video link in its own box, not in the name.`;
    const u = r.url.trim();
    if (u && !isVideoUrl(u)) return `Step ${i + 1}: video link should start with http:// or https://`;
    if (u.length > MAX_STEP_URL) return `Step ${i + 1}: video link is too long.`;
  }
  if (opts.count !== false) {
    if (used.length < MIN_STEPS) return `Give at least ${MIN_STEPS} steps, or remove them all for no steps.`;
    if (used.length > MAX_STEPS) return `Keep it to ${MAX_STEPS} steps.`;
  }
  return null;
}

/** What the name check refuses: an http(s) link in the name (as before step rows; a saved name with `://` or `www.` in it never blocks a later save). */
const NAME_HAS_LINK = /https?:\/\//i;
/** Why the steps cannot be saved, or null (none, or 2 to MAX_STEPS steps, each named, within the length, links at most 500 characters). The store's own check. */
export function stepsError(steps: StretchStep[], opts: { count?: boolean } = {}): string | null {
  if (!steps.length) return null;
  const count = opts.count !== false;
  if (count && steps.length < MIN_STEPS) return `Give at least ${MIN_STEPS} steps, or remove them all for no steps.`;
  if (count && steps.length > MAX_STEPS) return `Keep it to ${MAX_STEPS} steps.`;
  for (const [i, s] of steps.entries()) {
    if (!s.n.trim()) return `Give step ${i + 1} a name.`;
    if (s.n.length > MAX_STEP_LEN) return `Keep step ${i + 1} under ${MAX_STEP_LEN + 1} characters.`;
    if (NAME_HAS_LINK.test(s.n)) return `Step ${i + 1}: put the video link in its own box, not in the name.`;
    if (s.url && s.url.trim().length > MAX_STEP_URL) return `Step ${i + 1}: video link is too long.`;
    if (s.url && !isVideoUrl(s.url)) return `Step ${i + 1}: video link should start with http:// or https://`;
  }
  return null;
}
