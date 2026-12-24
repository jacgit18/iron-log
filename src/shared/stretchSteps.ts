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

/** The editor's textarea: one step per line, the link (if any) as the last word: `name https://...` (or `name | https://...`). */
export const stepsText = (steps?: StretchStep[]) => (steps || []).map(s => (s.url ? `${s.n} ${s.url}` : s.n)).join('\n');
const LINE = /^(.*?)(?:\s*\|\s*|\s+)(https?:\/\/\S+)$/;
/** The typed lines as steps: blank lines dropped, spaces collapsed, a trailing http(s) word split off as the link. A line that is only a link has an empty name (stepsError names it). */
export function parseStepsText(text: string): StretchStep[] {
  const out: StretchStep[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim().replace(/\s+/g, ' ');
    if (!l) continue;
    const m = LINE.exec(l);
    if (m) out.push({ n: m[1].trim(), url: m[2] });
    else if (/^https?:\/\/\S+$/.test(l)) out.push({ n: '', url: l });
    else out.push({ n: l });
  }
  return out;
}
/** The step to be on after the steps are edited: the one that was current keeps its place by name (case ignored; of several with that name, the one nearest its old number). Its name gone: the same number, kept within the list. */
export function followStep(before: StretchStep[] | undefined, current: number | undefined, after: StretchStep[]): number {
  const cur = clampStep(current, before?.length || 1);
  const name = before?.[cur - 1]?.n.toLowerCase();
  let best = -1;
  if (name) after.forEach((s, i) => { if (s.n.toLowerCase() === name && (best < 0 || Math.abs(i + 1 - cur) < Math.abs(best + 1 - cur))) best = i; });
  return best >= 0 ? best + 1 : clampStep(cur, after.length);
}
/** Why the steps cannot be saved, or null (none, or 2 to MAX_STEPS steps, each named, within the length, links at most 500 characters). */
export function stepsError(steps: StretchStep[], opts: { count?: boolean } = {}): string | null {
  if (!steps.length) return null;
  const count = opts.count !== false; // the editor shows the other problems while typing, and the count only on Save
  if (count && steps.length < MIN_STEPS) return `Give at least ${MIN_STEPS} steps, or remove them all for no steps.`;
  if (count && steps.length > MAX_STEPS) return `Keep it to ${MAX_STEPS} steps.`;
  for (const [i, s] of steps.entries()) {
    if (!s.n.trim()) return `Give step ${i + 1} a name.`;
    if (/https?:\/\//i.test(s.n)) return `Step ${i + 1}: use one video link per step, last on the line.`;
    if (s.n.length > MAX_STEP_LEN) return `Keep step ${i + 1} under ${MAX_STEP_LEN + 1} characters.`;
    if (s.url && s.url.trim().length > MAX_STEP_URL) return `Step ${i + 1}: video link is too long.`;
    if (s.url ? !/^https?:\/\//.test(s.url.trim()) : /(^|\s)(\S+:\/\/\S*|www\.\S+)$/i.test(s.n)) return `Step ${i + 1}: video link should start with http:// or https://`;
  }
  return null;
}
