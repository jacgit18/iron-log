/* Whether the phone's Occasional fold is open in each Stretches section (Pre-workout, Post-workout) of each day, remembered on this device only (browser storage, never synced).
   One key per section and day, so opening Monday's Pre-workout fold never opens Tuesday's or Monday's Post-workout. Nothing here throws: a browser that blocks storage, or a value
   that is not exactly '1', means closed. Closed is stored as nothing. The old per-day key (`ironlog:occfold:<day>`) is not read: folds start closed once (ADR 166). */
import { PHASES } from './stretches.js';
import { STRETCH_DAYS } from '../shared/stretchWeek.js';
import type { StretchPhase } from '../types.ts';

const PREFIX = 'ironlog:occfold:';

/** The key a section's fold is stored and held under in state: `<phase>:<day>`. */
export const occKey = (phase: StretchPhase, d: number) => `${phase}:${d}`;

/** The sections (see `occKey`) whose fold was left open. */
export function readOccOpen(storage?: Pick<Storage, 'getItem'>): Record<string, boolean> {
  const open: Record<string, boolean> = {};
  try {
    const s = storage ?? localStorage;
    for (const p of PHASES) for (let d = 0; d < STRETCH_DAYS; d++) if (s.getItem(PREFIX + occKey(p, d)) === '1') open[occKey(p, d)] = true;
  } catch { /* storage blocked: every fold starts closed */ }
  return open;
}

/** Remember day `d`'s fold in that phase's section as open or closed. */
export function writeOccOpen(phase: StretchPhase, d: number, open: boolean, storage?: Pick<Storage, 'setItem' | 'removeItem'>): void {
  if (!PHASES.includes(phase) || !Number.isInteger(d) || d < 0 || d >= STRETCH_DAYS) return;
  try {
    const s = storage ?? localStorage;
    if (open) s.setItem(PREFIX + occKey(phase, d), '1'); else s.removeItem(PREFIX + occKey(phase, d));
  } catch { /* storage blocked: the fold stays as it is until the page is reloaded */ }
}
