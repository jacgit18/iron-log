// What a revised draft changed against the draft it replaced, for the card's one-line note (brief assistant-revision-before-after). Pure; counts only, no names.
import type { ProgramDraft } from '../shared/programDraft.js';

/** `added`, `removed` and `kept` count exercises by id across the whole draft, so reordering or moving an exercise to another day changes no count (`days` shows the sizes); `days` is each day's exercise count before and after, the shorter side counting 0. */
export interface DraftChange { added: number; removed: number; kept: number; days: { before: number; after: number }[] }

const tally = (d: ProgramDraft): Map<string, number> => { const m = new Map<string, number>(); for (const day of d.days) for (const it of day.items) m.set(it.ex, (m.get(it.ex) ?? 0) + 1); return m; };

export function draftChange(before: ProgramDraft, after: ProgramDraft): DraftChange {
  const was = tally(before), now = tally(after);
  let kept = 0, total = 0, prior = 0;
  for (const [ex, n] of now) { total += n; kept += Math.min(n, was.get(ex) ?? 0); }
  for (const n of was.values()) prior += n;
  const n = Math.max(before.days.length, after.days.length);
  return { added: total - kept, removed: prior - kept, kept, days: Array.from({ length: n }, (_, i) => ({ before: before.days[i]?.items.length ?? 0, after: after.days[i]?.items.length ?? 0 })) };
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1000;
/** A stored change, or undefined when it is not exactly the shape above (a saved record is untrusted). */
export function cleanChange(v: unknown): DraftChange | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const c = v as Record<string, unknown>;
  if (!num(c.added) || !num(c.removed) || !num(c.kept) || !Array.isArray(c.days) || c.days.length > 14) return undefined;
  const days: DraftChange['days'] = [];
  for (const d of c.days) {
    if (typeof d !== 'object' || d === null || !num((d as Record<string, unknown>).before) || !num((d as Record<string, unknown>).after)) return undefined;
    days.push({ before: (d as { before: number }).before, after: (d as { after: number }).after });
  }
  return { added: c.added, removed: c.removed, kept: c.kept, days };
}

/** The line on the card: the counts, then the days whose size changed. */
export function changeText(c: DraftChange): string {
  const counts = c.added === 0 && c.removed === 0 ? 'the same exercises (sets or reps may differ)' : `${c.added} added, ${c.removed} removed, ${c.kept} kept`;
  const moved = c.days.flatMap((d, i) => (d.before === d.after ? [] : [`Day ${i + 1}: ${d.before} → ${d.after}`]));
  return `Compared with the draft it changed: ${counts}.${moved.length ? ` ${moved.join(', ')}.` : ''}`;
}
