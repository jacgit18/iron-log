/* Take all per time of day in a day's Supplements (brief quick-water-supplement-log). Pure logic: the button's label and which items it changes, the "Now" time of day, and how an Undo checks nothing moved. */

export interface SlotItem { id: string; taken: boolean }
export interface TakeAll { label: string; mode: 'take' | 'undo'; ids: string[]; aria: string }

/** "Take all (n)" with the n untaken items; "Undo all" once every item of the time is taken. No items, no button (null). */
export function takeAllView(items: readonly SlotItem[], slotLabel: string): TakeAll | null {
  if (items.length === 0) return null;
  const left = items.filter(i => !i.taken).map(i => i.id);
  if (left.length === 0) return { label: 'Undo all', mode: 'undo', ids: items.map(i => i.id), aria: `Undo all, ${slotLabel}` };
  return { label: `Take all (${left.length})`, mode: 'take', ids: left, aria: `Take all ${left.length}, ${slotLabel}` };
}

/** The time of day that is due at an hour (0 to 23): morning before 11, noon before 17, then night. */
export const dueSlot = (hour: number): 'morning' | 'noon' | 'night' => (hour < 11 ? 'morning' : hour < 17 ? 'noon' : 'night');

/** The Now tag shows on today only, on the time of day that is due. */
export const nowSlot = (day: string, today: string, hour: number): string | null => (day === today ? dueSlot(hour) : null);

/** The ids Undo may change: those still in the state Take all left them (taken for a take, not taken for an undo). Anything another device changed since is left alone. */
export const undoIds = (ids: readonly string[], mode: 'take' | 'undo', takenNow: (id: string) => boolean): string[] =>
  ids.filter(id => takenNow(id) === (mode === 'take'));

/** The toast text: "2 supplements, Morning" taken, or put back. */
export const takeAllNote = (n: number, slotLabel: string) => `${n} supplement${n === 1 ? '' : 's'} (${slotLabel})`;
