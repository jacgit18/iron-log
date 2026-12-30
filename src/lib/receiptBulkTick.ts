import type { Choice } from './groceryReceipt.js';

/* ---------- Receipt: Tick all and Untick all (brief receipt-bulk-ticks-close-guard). Sets `include` on every line that has an item; a line with no item has no tick and stays as it is.
   Returns the same array when nothing would change, so a press on a sheet already in that state is not an edit. Pure. ---------- */

/** The choices with every item line ticked (`include` true) or unticked (false). */
export function setAllIncluded(choices: readonly Choice[], include: boolean): readonly Choice[] {
  if (!choices.some(c => c.itemId && c.include !== include)) return choices;
  return choices.map(c => (c.itemId && c.include !== include ? { ...c, include } : c));
}

/** Whether the buttons show: some line has an item to tick. */
export const hasTickable = (choices: readonly Choice[]): boolean => choices.some(c => !!c.itemId);
