// What a revised draft changed against the draft it replaced, for the card's one-line note (brief assistant-revision-before-after). Pure; counts only, no names.
import type { ProgramDraft } from '../shared/programDraft.js';

/** `added`, `removed` and `kept` count exercises by id and day (the same exercise on another day is removed there and added here); `days` is each day's exercise count before and after, the shorter side counting 0. */
export interface DraftChange { added: number; removed: number; kept: number; days: { before: number; after: number }[] }

const keys = (d: ProgramDraft): Set<string> => new Set(d.days.flatMap((day, i) => day.items.map(it => `${i}|${it.ex}`)));

export function draftChange(before: ProgramDraft, after: ProgramDraft): DraftChange {
  const was = keys(before), now = keys(after);
  let kept = 0;
  for (const k of now) if (was.has(k)) kept++;
  const n = Math.max(before.days.length, after.days.length);
  return { added: now.size - kept, removed: was.size - kept, kept, days: Array.from({ length: n }, (_, i) => ({ before: before.days[i]?.items.length ?? 0, after: after.days[i]?.items.length ?? 0 })) };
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
