import type { Grocery, GroceryMonth } from '../types.ts';
import type { PriceDraftEvent } from '../shared/priceDraft.js';
import { MAX_CENTS } from '../shared/grocery.js';
import { lineOf, lineTotal, money, parseDollars, unitWords } from './grocery.js';

// What the price draft card shows (brief assistant-price-estimates, ADR 217), worked out from the live Shopping list so the card never claims a line that has
// changed since the draft was made. Pure.

export interface PriceRow {
  key: string;
  month: string;
  id: string;
  name: string;
  /** The live count and unit words; `count` is empty for one of a thing with no unit. */
  qty: number;
  count: string;
  per: string;
  /** Still bought with no price: the only kind Save writes. */
  open: boolean;
  /** The price on the line now (per unit), and whether it is an estimate. */
  cents: number | null;
  est: boolean;
  /** The drafted price. */
  drafted: number;
}

export function priceRows(event: PriceDraftEvent, grocery: Grocery, months: Readonly<Record<string, GroceryMonth>>): PriceRow[] {
  return event.lines.map(l => {
    const item = grocery.items.find(i => i.id === l.id);
    const m = months[l.month];
    const line = item && m?.lines[l.id] ? lineOf(item, m) : null;
    const words = unitWords(item?.unit);
    const qty = line?.qty ?? 1;
    return {
      key: `${l.month}/${l.id}`, month: l.month, id: l.id, name: item?.n || l.name, qty,
      count: item?.unit || qty !== 1 ? words.qty(qty) : '', per: words.per,
      open: !!line?.got && line.cents === null && !line.prices,
      cents: line?.cents ?? null, est: !!line?.est, drafted: l.cents,
    };
  });
}

/** The price in a box, or null when it is not a price above zero that can be saved. */
export function typedCents(text: string): number | null {
  const c = parseDollars(text);
  return c != null && c > 0 && c <= MAX_CENTS ? c : null;
}

/** What the card's open rows add up to with the prices in the boxes; null while a box holds no price. */
export function draftTotal(rows: readonly PriceRow[], boxes: Readonly<Record<string, string>>, initial: (cents: number) => string): number | null {
  let sum = 0;
  for (const r of rows) {
    if (!r.open) continue;
    const c = typedCents(boxes[r.key] ?? initial(r.drafted));
    if (c == null) return null;
    sum += lineTotal(r.qty, c);
  }
  return sum;
}

/** How the total stands against what the person said they paid. */
export function totalText(event: PriceDraftEvent, rows: readonly PriceRow[], sum: number): string {
  if (event.statedCents == null) return 'Not fitted to a total: you did not give one.';
  if (event.fitCents == null) return 'Not fitted to your total: there are more unpriced items than one card takes.';
  if (rows.some(r => !r.open)) return 'Some lines have changed since this draft, so it no longer adds up to your total. Ask again.';
  const gap = sum - event.fitCents;
  if (gap === 0) return `With the rest: ${money(event.statedCents)}, what you paid.`;
  return `With the rest: ${money(event.statedCents + gap)}, ${money(Math.abs(gap))} ${gap > 0 ? 'over' : 'under'} what you paid.`;
}

/** The line under the heading, then any sentences about what the card could not account for. */
export function draftNotes(event: PriceDraftEvent): string[] {
  const n = event.others;
  return [
    event.fitCents == null ? 'These are guesses. Nothing is saved until you tap Save prices.' : `These are guesses, fitted to the ${money(event.fitCents)} left. Nothing is saved until you tap Save prices.`,
    ...(n ? [`${n} more bought with no price ${n === 1 ? 'is' : 'are'} not on this card: closed by Ran out, removed from the list, or past the card’s limit.${event.fitCents == null ? '' : ' Their share of your total is left out here.'}`] : []),
    ...(event.notes.includes('credit') ? ['A receipt credit may belong to another trip, so the amount left may be off by it.'] : []),
    ...(event.notes.includes('tax') ? ['The tax taken off may include another trip’s.'] : []),
  ];
}
