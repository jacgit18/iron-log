import type { GroceryItem } from '../types.ts';
import { MAX_NAME } from '../shared/grocery.js';
import { tidyName } from './groceryReceipt.js';

/* ---------- Tidy names (brief receipt-tidy-names): the items a receipt made that still carry its wording, listed so they can be renamed in one go. Pure; the sheet and the store call it. ---------- */

/** An untidy item with the receipt text to show under it (the saved receipt name that matches its wording, else the first one; '' when it has none). */
export interface Untidy { item: GroceryItem; text: string }

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The items a receipt made that still carry its wording and that the person has not confirmed: the ones with the `tidy` marker (set when Apply creates an item named from the receipt, cleared by Looks fine, Save names or any rename), in list order, the newest first. An item the person named is never listed. */
export function untidyItems(items: readonly GroceryItem[]): Untidy[] {
  return items.filter(i => i.tidy === 'receipt').map(item => ({ item, text: item.aliases?.find(a => same(tidyName(a), item.n)) ?? item.aliases?.[0] ?? '' }));
}

export const EMPTY_NAME = 'Give the item a name.';
export const LONG_NAME = `A name can be at most ${MAX_NAME} characters.`;
export const CLASH_NAME = 'That item is already in this store’s list.';

/** One row as the person left it. */
export interface TidyInput { id: string; typed: string }
export interface TidyRename { id: string; from: string; to: string }
export interface TidyPlan {
  /** The renames to make, in row order. */
  renames: TidyRename[];
  /** Rows whose name did not change (skipped, not an error). */
  unchanged: string[];
  /** Rows that cannot be saved, with the plain reason; the rest still save. */
  refused: { id: string; reason: string }[];
  /** Rows whose item is gone (deleted or renamed elsewhere): dropped with a short note. */
  gone: string[];
}

/** What Save names does for the typed names: a row left as it was is skipped, an empty, over-long or clashing name (another item in the same store, or an earlier row typed the same) is refused for that row only, and an item that is no longer marked is dropped. */
export function planTidy(items: readonly GroceryItem[], rows: readonly TidyInput[]): TidyPlan {
  const plan: TidyPlan = { renames: [], unchanged: [], refused: [], gone: [] };
  const still = new Set(untidyItems(items).map(u => u.item.id));
  const now = new Map(items.map(i => [i.id, i.n])); // names as the plan leaves them, so two rows typed the same refuse the second
  for (const row of rows) {
    const it = items.find(i => i.id === row.id);
    if (!it || !still.has(row.id)) { plan.gone.push(row.id); continue; }
    const typed = row.typed.replace(/\s+/g, ' ').trim();
    if (typed === it.n) { plan.unchanged.push(row.id); continue; }
    if (!typed) { plan.refused.push({ id: row.id, reason: EMPTY_NAME }); continue; }
    if (typed.length > MAX_NAME) { plan.refused.push({ id: row.id, reason: LONG_NAME }); continue; }
    if (items.some(o => o.id !== it.id && o.store === it.store && same(now.get(o.id) ?? o.n, typed))) { plan.refused.push({ id: row.id, reason: CLASH_NAME }); continue; }
    now.set(it.id, typed);
    plan.renames.push({ id: it.id, from: it.n, to: typed });
  }
  return plan;
}

/** The count on the Groceries row and the sheet's save button: "Tidy names (14)". */
export const tidyRowText = (n: number): string => `Tidy names (${n})`;
export const saveNamesText = (n: number): string => (n === 1 ? 'Save 1 name' : `Save ${n} names`);
export const renamedText = (n: number): string => `${n} ${n === 1 ? 'item' : 'items'}`;

/** The status after a save where some rows could not be saved ("Renamed 2 items. 1 name could not be saved." or, when none were, "No names were saved: ..."). */
export function refusedStatus(done: number, refused: readonly string[]): string {
  const n = refused.length;
  const bad = n === 1 ? '1 name could not be saved' : `${n} names could not be saved`;
  if (done > 0) return `Renamed ${renamedText(done)}. ${bad}.`;
  return `No names were saved: ${[...new Set(refused)].join(' ')}`;
}
