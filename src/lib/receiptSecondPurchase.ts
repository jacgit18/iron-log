import type { GroceryLine } from '../types.ts';
import { MAX_BUYS } from '../shared/grocery.js';
import { buysOf, stampText } from './groceryPurchases.js';

/* ---------- Receipt: a later receipt is a second purchase (brief receipt-second-purchase). One rule for what a receipt does to an item's month line, used by the sheet and by Apply. Pure. ---------- */

/** `add`: close the open purchase, if there is one, and write the receipt as a new one. `replace`: write over the open one. `skip`: an earlier receipt of this date is already a closed purchase, so nothing changes unless the checkbox is turned on.
 *  `full`: it would be added, but the line holds MAX_BUYS closed purchases, so nothing changes. `ask`: the row shows the Count as a second purchase checkbox. */
export interface Repeat { kind: 'add' | 'replace' | 'skip' | 'full'; ask: boolean }

const dayOf = (at: string | undefined): string => at?.slice(0, 10) ?? '';

/** Null: nothing special, the receipt ticks or rewrites the line as usual (no date on it or on the line, the same date, or not bought yet).
 *  `chosen` is the person's tick on the checkbox; without one it is on only when a receipt ticked the open purchase,
 *  and off when the receipt's date is already recorded (a rescan, unless the person says it was another shop). */
export function repeatOf(line: GroceryLine | undefined, receiptDate: string | undefined, chosen?: boolean): Repeat | null {
  const day = dayOf(receiptDate);
  if (!day || (line?.got && dayOf(line.at) === day)) return null;
  const recorded = buysOf(line).some(b => b.rc && dayOf(b.at) === day);
  if (recorded && !chosen) return { kind: 'skip', ask: true };
  if (!recorded) {
    if (!line?.got || !line.at) return null;
    if (!(chosen ?? !!line.rc)) return { kind: 'replace', ask: true };
  }
  return { kind: line?.got && buysOf(line).length >= MAX_BUYS ? 'full' : 'add', ask: true }; // with nothing open there is nothing to close, so a full log does not block
}

/** Whether Apply leaves the item's line as it is. */
export const leftAlone = (r: Repeat | undefined | null): boolean => r?.kind === 'skip' || r?.kind === 'full';

/** Whether the receipt becomes a purchase of its own, which is what the checkbox shows. */
export const counted = (r: Repeat): boolean => r.kind === 'add' || r.kind === 'full';

/** How many receipt items matched the list: the ones written plus the ones left alone. */
export const matchedCount = (written: number, repeats: Readonly<Record<string, Repeat>> | undefined): number => written + Object.values(repeats ?? {}).filter(leftAlone).length;

/** Whether Apply has something to do although no line changes: a name typed on a row left alone, the full-log notice, or a To log receipt to mark as logged. */
export function worthApplying(repeats: Readonly<Record<string, Repeat>> | undefined, renamed: readonly string[], toLog: boolean): boolean {
  const left = Object.entries(repeats ?? {}).filter(([, r]) => leftAlone(r));
  return left.some(([id, r]) => toLog || r.kind === 'full' || renamed.includes(id));
}

/** The row's words. `was` and `now` are the purchase the month holds and the receipt's; `at` is the held purchase's stamp. Empty for a replace, which the Was and Now note already says. */
export function repeatText(r: Repeat, o: { was?: string; now?: string; at?: string; date?: string }, nowYear: number): string {
  if (r.kind === 'add' && !o.at) return `Adds another purchase for ${stampText(dayOf(o.date), nowYear)}.`; // nothing open (Ran out): nothing to name as kept
  if (r.kind === 'add') return `Keeps ${o.was} from ${stampText(dayOf(o.at), nowYear)}, adds ${o.now}.`;
  if (r.kind === 'skip') return `Already recorded for ${stampText(dayOf(o.date), nowYear)}, not changed.`;
  if (r.kind === 'full') return `${MAX_BUYS} earlier purchases are already recorded this month, so this one is not changed.`;
  return '';
}

/** What the Applied notice adds for the items a full purchase log left unchanged. */
export const fullText = (names: readonly string[]): string => (names.length ? ` Not changed, ${MAX_BUYS} purchases already this month: ${names.join(', ')}.` : '');
