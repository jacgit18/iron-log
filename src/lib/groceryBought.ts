import type { GroceryItem, GroceryMonth } from '../types.ts';
import { lineCost, lineOf, money } from './grocery.js';
import { buysOf, closedCost } from './groceryPurchases.js';

// The Bought view (brief groceries-shopping-bought-inventory): what is ticked bought in a month, and which rows "Select all" takes.
// Pure; the page keeps the state (what is picked, which month).

export const boughtRows = (list: GroceryItem[], m: GroceryMonth): GroceryItem[] => list.filter(i => lineOf(i, m).got || !!m.lines[i.id]?.buys?.length); // an item you ran out of stays here, with the purchases it closed

/** What was paid for an item this month: the ticked purchase and every one closed by Ran out or a second receipt, each at its own price. */
export const paidCost = (i: GroceryItem, m: GroceryMonth): number => { const l = lineOf(i, m); return (l.got ? lineCost(l) : 0) + closedCost(m.lines[i.id]); };
export const boughtTotal = (items: GroceryItem[], m: GroceryMonth): number => items.reduce((a, i) => a + paidCost(i, m), 0);
/** The line above a month's rows, saying what was paid (Bought, and a past month's Shopping): the rows on screen, items removed since (`gone`) at the same
 *  stores. With the whole view on screen (`all`: no store chip, no search) every removed item counts. */
export function paidLine(shown: { store: string; items: GroceryItem[] }[], gone: GroceryItem[], all: boolean, m: GroceryMonth): { count: number; got: number; paid: number } {
  const stores = new Set(shown.map(grp => grp.store));
  const rows = [...shown.flatMap(grp => grp.items), ...gone.filter(i => all || stores.has(i.store))];
  const got = rows.filter(i => lineOf(i, m).got || buysOf(m.lines[i.id]).length).length; // bought, even if run out since
  return { count: rows.length, got, paid: boughtTotal(rows, m) };
}
/** What a Bought row sorts by when sorting by price: what was paid, or null (last, as unpriced) when nothing it bought had a price. $0.00 is a price. */
export const paidSort = (i: GroceryItem, m: GroceryMonth): number | null => {
  const l = lineOf(i, m);
  const priced = (l.got && (l.cents != null || !!l.prices)) || buysOf(m.lines[i.id]).some(b => b.cents != null || !!b.prices);
  return priced ? paidCost(i, m) : null;
};
/** The words on a Bought row that has earlier purchases: what they all came to. Null leaves the row's count and price (one purchase, or nothing priced). */
export const paidPill = (i: GroceryItem, m: GroceryMonth): string | null => { const paid = paidCost(i, m); return buysOf(m.lines[i.id]).length && paid ? `${money(paid)} paid` : null; };

/** Whether any purchase in what was paid for an item this month, ticked or closed, has an estimated price (ADR 216). */
export const paidHasEstimate = (i: GroceryItem, m: GroceryMonth): boolean => { const l = lineOf(i, m); return (l.got && !!l.est) || buysOf(m.lines[i.id]).some(b => b.est); };

type Group = { store: string; items: GroceryItem[] };

/** Every row shown, for "Select all". */
export const allIds = (groups: Group[]): string[] => groups.flatMap(grp => grp.items.map(i => i.id));

/** The rows of one store, for "Select all in <store>". */
export const storeIds = (groups: Group[], store: string): string[] => groups.find(grp => grp.store === store)?.items.map(i => i.id) ?? [];

/** Whether every one of `ids` is picked: the button then reads as "Clear" instead of "Select all". An empty list is not all picked. */
export const allPicked = (ids: string[], picked: ReadonlySet<string>): boolean => ids.length > 0 && ids.every(id => picked.has(id));
