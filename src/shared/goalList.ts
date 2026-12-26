import type { TodoGoal } from '../types.ts';
import { LIMITS, validDate } from './validate.js';

// The to-do goals list kept in the config document as `goalList` (brief todo-goals). Framework-free, so the client and the API clean it the same way.
export const GOAL_MAX = 60; // goals kept
export const GOAL_TITLE_MAX = 80;
export const GOAL_NOTE_MAX = 500;

/** The list cleaned: rows without a usable title or a unique id are dropped, text trimmed and cut to its cap, a bad date or exercise id removed from its row, at most 60 kept. Empty when nothing is usable. */
export function cleanGoalList(v: unknown): TodoGoal[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>(); const out: TodoGoal[] = [];
  for (const r of v) {
    if (out.length >= GOAL_MAX) break;
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const x = r as Record<string, unknown>;
    if (typeof x.id !== 'string' || !x.id || x.id.length > LIMITS.text.id || seen.has(x.id)) continue;
    if (typeof x.t !== 'string') continue;
    const t = x.t.trim().slice(0, GOAL_TITLE_MAX).trim(); if (!t) continue;
    seen.add(x.id);
    const g: TodoGoal = { id: x.id, t };
    const note = typeof x.note === 'string' ? x.note.trim().slice(0, GOAL_NOTE_MAX).trim() : '';
    if (note) g.note = note;
    if (validDate(x.by)) g.by = x.by;
    if (typeof x.ex === 'string' && x.ex && x.ex.length <= LIMITS.text.id) g.ex = x.ex;
    if (validDate(x.done)) g.done = x.done;
    out.push(g);
  }
  return out;
}
