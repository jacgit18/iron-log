import { DAY_NAMES } from '../shared/dates.js';
import type { Stretch, StretchPhase } from '../types.ts';
import { PHASES, PHASE_HEAD, emptyPhaseNote, groupsOf, moveStretchIn, onDay, phaseOf, stretchMoveTarget } from './stretches.js';

/* The Stretches section of a Program day (brief stretches-in-program-tab). Program Day n is weekday n - 1 (0 = Sunday): the Board's columns run Sunday (column 1,
   `todayCol` in logic.ts is `getDay() + 1`) to Saturday, and the editor's Day n is the Board's column n. The stretch list is one shared document, not per program. */

/** The weekday index (0 = Sunday) a Program day number (1 to 7) lines up with. */
export const weekdayOfProgramDay = (dayNo: number) => Math.min(6, Math.max(0, Math.trunc(dayNo) - 1));
export const programDayName = (dayNo: number) => DAY_NAMES[weekdayOfProgramDay(dayNo)]!;

export type StretchGroup = { name: string; items: Stretch[] };
export type ProgramStretchSection = {
  phase: StretchPhase;
  head: string;
  /** Every day and Pick days stretches on this weekday, grouped, Warm-up first. */
  groups: StretchGroup[];
  /** Occasional stretches of this phase (shown on every day). */
  occasional: StretchGroup[];
  /** The line for an empty section ("Nothing pre-workout on Sunday"); null when there are every-day stretches. */
  empty: string | null;
};

/** The two sections (Pre-workout, Post-workout) of one Program day. */
export function programStretches(items: Stretch[], dayNo: number): ProgramStretchSection[] {
  const day = weekdayOfProgramDay(dayNo);
  return PHASES.map(phase => {
    const groups = groupsOf(items, 'primary', day, phase);
    return { phase, head: PHASE_HEAD[phase], groups, occasional: groupsOf(items, 'secondary', undefined, phase), empty: groups.length ? null : emptyPhaseNote(phase, DAY_NAMES[day]!) };
  });
}

/** The phase a "Move to the other phase" button sends a stretch to, and its label ("Move to post-workout"). */
export const otherPhase = (s: Pick<Stretch, 'group' | 'phase'>): StretchPhase => (phaseOf(s) === 'dynamic' ? 'static' : 'dynamic');
export const movePhaseLabel = (s: Pick<Stretch, 'group' | 'phase'>) => `Move to ${PHASE_HEAD[otherPhase(s)].toLowerCase()}`;

/** How many one-step moves (`moveStretch`) take this stretch up (-1) or down (+1) past the nearest stretch that shows on this Program day, so the move is visible. Stretches hidden that
 *  weekday (Pick days on other days) are passed on the way. 0 when there is none to pass. The form's Order rule decides each step. */
export function stepsToShownNeighbour(items: Stretch[], id: string, dir: number, dayNo: number): number {
  const day = weekdayOfProgramDay(dayNo); let cur = items;
  for (let n = 1; n <= items.length; n++) {
    const j = stretchMoveTarget(cur, id, dir); if (j < 0) return 0;
    const other = cur[j]!;
    if (other.tier === 'secondary' || onDay(other, day)) return n;
    cur = moveStretchIn(cur, id, dir);
  }
  return 0;
}
/** Can this stretch move up (-1) or down (+1) on this Program day? */
export const canMoveStretch = (items: Stretch[], id: string, dir: number, dayNo: number) => stepsToShownNeighbour(items, id, dir, dayNo) > 0;

/** The line under the heading: the list is one document for every program. */
export const SHARED_NOTE = 'Shared by every program: a change here changes them all.';
