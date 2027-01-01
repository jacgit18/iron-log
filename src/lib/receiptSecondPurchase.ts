import type { GroceryLine } from '../types.ts';
import { MAX_BUYS } from '../shared/grocery.js';
import { buysOf, stampText } from './groceryPurchases.js';

/* ---------- Receipt: a later receipt is a second purchase (brief receipt-second-purchase). One rule for what a receipt does to an item's month line, used by the sheet and by Apply. Pure. ---------- */

/** `add`: close the open purchase and write the receipt as a new one. `replace`: write over the open one. `skip`: an earlier receipt of this date is already a closed purchase, so nothing changes.
 *  `full`: it would be added, but the line holds MAX_BUYS closed purchases, so nothing changes. `ask`: the row shows the Count as a second purchase checkbox. */
export interface Repeat { kind: 'add' | 'replace' | 'skip' | 'full'; ask: boolean }

const dayOf = (at: string | undefined): string => at?.slice(0, 10) ?? '';

/** Null: nothing special, the receipt ticks or rewrites the line as usual (no date on it or on the line, the same date, or not bought yet).
 *  `chosen` is the person's tick on the checkbox; without one it is on only when a receipt ticked the open purchase. */
export function repeatOf(line: GroceryLine | undefined, receiptDate: string | undefined, chosen?: boolean): Repeat | null {
  const day = dayOf(receiptDate);
  if (!day || (line?.got && dayOf(line.at) === day)) return null;
  if (buysOf(line).some(b => b.rc && dayOf(b.at) === day)) return { kind: 'skip', ask: false };
  if (!line?.got || !line.at) return null;
  if (!(chosen ?? !!line.rc)) return { kind: 'replace', ask: true };
  return { kind: buysOf(line).length >= MAX_BUYS ? 'full' : 'add', ask: true };
}

/** Whether Apply leaves the item's line as it is. */
export const leftAlone = (r: Repeat | undefined | null): boolean => r?.kind === 'skip' || r?.kind === 'full';

/** The row's words. `was` and `now` are the purchase the month holds and the receipt's; `at` is the held purchase's stamp. Empty for a replace, which the Was and Now note already says. */
export function repeatText(r: Repeat, o: { was?: string; now?: string; at?: string; date?: string }, nowYear: number): string {
  if (r.kind === 'add') return `Keeps ${o.was} from ${stampText(dayOf(o.at), nowYear)}, adds ${o.now}.`;
  if (r.kind === 'skip') return `Already recorded for ${stampText(dayOf(o.date), nowYear)}, not changed.`;
  if (r.kind === 'full') return `${MAX_BUYS} earlier purchases are already recorded this month, so this one is not changed.`;
  return '';
}

/** What the Applied notice adds for the items a full purchase log left unchanged. */
export const fullText = (names: readonly string[]): string => (names.length ? ` Not changed, ${MAX_BUYS} purchases already this month: ${names.join(', ')}.` : '');
