import type { GroceryItem } from '../types.ts';
import type { ReceiptLine } from '../shared/receipt.js';
import { NEW_STORE, proposeItem, stageDraft, type Choice, type Staged } from './groceryReceipt.js';
import { rowAsLine, type ReceiptRow } from './receiptGroup.js';

/* ---------- Receipt: Add all unmatched lines (brief receipt-add-all-unmatched). One press stages every priced row that has no item as a new item, exactly as the row's own
   Add to list form would with its defaults (`proposeItem`, then `stageDraft`), so there is one way to make an item from a line. Nothing is written: the items are staged in the
   sheet and created at Apply. Pure. ---------- */

export type SkipReason = 'no price' | 'list full' | 'other';
export interface Skipped { text: string; reason: SkipReason }
/** What one press did: the items staged, the rows (by line index) that now point at each, and the rows left alone with why. */
export interface AddAll { added: Staged[]; picks: { lines: number[]; id: string; key: string }[]; skipped: Skipped[]; /** Lines pointed at an item already there (same name and store), with that item. */ attached: Attached[] }
export interface Attached { line: number; id: string }

/** A row with no item, whether or not it can be priced. A row whose item was unticked is still a row with an item, and is left alone. */
const unmatched = (rows: readonly ReceiptRow[], choices: readonly Choice[]) => rows.filter(r => !choices[r.lines[0]!]?.itemId);

/** How many rows the button would add, for showing it: unmatched rows that have a price. */
export const addableCount = (rows: readonly ReceiptRow[], choices: readonly Choice[]): number => unmatched(rows, choices).filter(r => r.grossCents > 0).length;

/** The button shows from two addable rows: one row already has its own Add to list. */
export const showAddAll = (rows: readonly ReceiptRow[], choices: readonly Choice[]): boolean => addableCount(rows, choices) >= 2;

const reasonOf = (error: string): SkipReason => (error.startsWith('The list is full') ? 'list full' : 'other');

/** Stages every unmatched row. `newStore` is the store Apply would create from the receipt (null when none): a row whose draft lands on it is marked `atNew`, as the form does.
 *  `nextId` makes the staged ids, so a caller that counts (`new:1`, `new:2`) keeps its own sequence. */
export function stageAllUnmatched(a: {
  rows: readonly ReceiptRow[]; lines: readonly ReceiptLine[]; choices: readonly Choice[]; receiptStore: string | undefined; stores: readonly string[];
  pickedStore: string; newStore: string | null; listItems: readonly GroceryItem[]; staged: readonly Staged[]; nextId: () => string;
}): AddAll {
  const out: AddAll = { added: [], picks: [], skipped: [], attached: [] };
  let held = [...a.staged];
  for (const row of unmatched(a.rows, a.choices)) {
    if (row.grossCents <= 0) { out.skipped.push({ text: row.text, reason: 'no price' }); continue; }
    const draft = proposeItem(rowAsLine(row, a.lines), a.receiptStore, a.stores, a.newStore ? NEW_STORE : a.pickedStore);
    const at = draft.store === NEW_STORE ? a.newStore ?? '' : draft.store;
    const twin = [...a.listItems, ...held].find(x => x.n.toLowerCase() === draft.n.toLowerCase() && x.store.toLowerCase() === at.toLowerCase());
    if (twin) { out.picks.push({ lines: row.lines, id: twin.id, key: row.key }); out.attached.push(...row.lines.map(line => ({ line, id: twin.id }))); continue; } // already there: its price goes on that item, not lost
    const r = stageDraft({ ...draft, store: at }, a.listItems, held, a.nextId());
    if (!r.ok) { out.skipped.push({ text: row.text, reason: reasonOf(r.error) }); continue; }
    const item: Staged = { ...r.item, atNew: true };
    held = [...held, item];
    out.added.push(item);
    out.picks.push({ lines: row.lines, id: item.id, key: row.key });
  }
  return out;
}

/** Undo of one press: those items leave the staged list and their rows go back to "Not on your list". Hand-staged items and matched rows stay as they were. */
export function undoAddAll(ids: readonly string[], staged: readonly Staged[], choices: readonly Choice[], attached: readonly Attached[] = []): { staged: Staged[]; choices: Choice[] } {
  const gone = new Set(ids);
  return { staged: staged.filter(x => !gone.has(x.id)), choices: choices.map((c, i) => ((c.itemId && gone.has(c.itemId)) || attached.some(a => a.line === i && a.id === c.itemId) ? { itemId: null, include: false } : c)) }; // a line the person re-pointed since keeps their choice
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The status line under the button: what was added and what was skipped, with the reasons counted. */
export function addAllText(r: Pick<AddAll, 'added' | 'skipped'> & { attached?: readonly Attached[] }): string {
  const added = r.added.length, made = new Set(r.added.map(x => x.id));
  const on = r.attached?.filter(a => !made.has(a.id)).length ?? 0; // a line joined to an item this press made is not "already on your list"
  const joined = on ? `Matched ${plural(on, 'line', 'lines')} to items already on your list.` : '';
  const head = [added ? `Added ${plural(added, 'new item', 'new items')} (saved when you press Apply).` : joined ? '' : 'Nothing was added.', joined].filter(Boolean).join(' ');
  if (!r.skipped.length) return head;
  const count = (reason: SkipReason) => r.skipped.filter(s => s.reason === reason).length;
  const parts = [
    count('no price') ? `${count('no price')} with no price` : '',
    count('list full') ? `${count('list full')} left out because the list is full` : '',
    count('other') ? `${count('other')} could not be added` : '',
  ].filter(Boolean);
  return `${head} ${r.skipped.length} skipped: ${parts.join(', ')}.`;
}
