/* Whether the phone's Occasional fold is open on each Stretches day, remembered on this device only (browser storage, never synced).
   One key per day, so opening Monday never opens Tuesday. Nothing here throws: a browser that blocks storage, or a value that is not
   exactly '1', means closed. Closed is stored as nothing. */
import { STRETCH_DAYS } from '../shared/stretchWeek.js';

const PREFIX = 'ironlog:occfold:';

/** The days (0 to STRETCH_DAYS - 1) whose fold was left open. */
export function readOccOpen(storage?: Pick<Storage, 'getItem'>): Record<number, boolean> {
  const open: Record<number, boolean> = {};
  try {
    const s = storage ?? localStorage;
    for (let d = 0; d < STRETCH_DAYS; d++) if (s.getItem(PREFIX + d) === '1') open[d] = true;
  } catch { /* storage blocked: every fold starts closed */ }
  return open;
}

/** Remember day `d`'s fold as open or closed. */
export function writeOccOpen(d: number, open: boolean, storage?: Pick<Storage, 'setItem' | 'removeItem'>): void {
  if (!Number.isInteger(d) || d < 0 || d >= STRETCH_DAYS) return;
  try {
    const s = storage ?? localStorage;
    if (open) s.setItem(PREFIX + d, '1'); else s.removeItem(PREFIX + d);
  } catch { /* storage blocked: the fold stays as it is until the page is reloaded */ }
}
