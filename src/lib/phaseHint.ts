// A note for a phase the exercise has never been logged in: what you last lifted in another phase. The target stays the program weight
// (reps and weight differ by phase, so one phase's weight is not carried over); this only tells you where you were.
import type { LogEntry, PhaseKey } from '../types.ts';
import { PHASES } from './data.js';

/** "Last in Hypertrophy: 25 lb", or null when this phase already has a session you logged yourself, or no other phase has a weight. A check-off (`auto`) is a plan, not a lift, so it never counts. */
export function otherPhaseHint(entries: readonly LogEntry[] | null | undefined, ph: PhaseKey | null | undefined): string | null {
  const mine = (entries || []).filter(e => !e.auto);
  if (mine.some(e => (e.ph || null) === (ph || null))) return null;
  const last = [...mine].reverse().find(e => Number(e.w) > 0 && (e.ph || null) !== (ph || null));
  if (!last) return null;
  return last.ph ? `Last in ${PHASES[last.ph].label}: ${Number(last.w)} lb` : `Last logged with no phase: ${Number(last.w)} lb`;
}
