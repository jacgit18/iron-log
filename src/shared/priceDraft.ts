import { lineTotal, money } from '../lib/grocery.js';
import { MAX_CENTS, MONTH_RE } from './grocery.js';

// The assistant's price draft (brief assistant-price-estimates, ADR 217). Pure. The model sends one rough guess per unpriced purchase, by a number it was
// given in this question; code scales the guesses to what is left of the stated total, to the cent. The model never sends a total and never sees a fitted price.

/** One bought purchase with no price, as the grocery read numbered it. `save` is false for one the card cannot write (closed by Ran out, or its item removed):
 *  it still takes its share of the amount left, so the others are not overpriced. */
export interface PriceOffer { n: number; month: string; id: string; name: string; qty: number; save: boolean }

/** What one grocery read leaves for a price draft: the purchases it numbered and what their prices should add up to. */
export interface PriceSet {
  items: PriceOffer[];
  /** The total the person said they paid, in cents. */
  statedCents: number | null;
  /** What the unpriced purchases should add up to: the total less the priced items and the recorded tax. Null: no total stated, or not every unpriced purchase is numbered. */
  fitCents: number | null;
  /** Why no card can be made, when none can. */
  refuse?: 'total-too-low';
  notes: PriceNote[];
}

/** `credit`: a receipt credit may belong to another trip. `tax`: recorded tax may. `more`: too many unpriced purchases to fit. */
export type PriceNote = 'credit' | 'tax' | 'more';
const NOTES: readonly PriceNote[] = ['credit', 'tax', 'more'];

export interface PriceDraftLine { month: string; id: string; name: string; cents: number }

/** What the page is sent: its own item ids, the drafted price of each (per unit), and the totals the card compares them with. */
export interface PriceDraftEvent {
  lines: PriceDraftLine[];
  statedCents?: number;
  /** What the card's own lines should add up to: the fit less the share of purchases that cannot be saved from here. */
  fitCents?: number;
  /** Purchases with no price that the card cannot save. */
  others: number;
  notes: PriceNote[];
}

interface FitItem { qty: number; guess: number }

/** A price for each item (per unit, whole cents, at least 1) so the line costs add up to `target`. Exact when an item's count is 1: those take up the
 *  rounding of the others. Otherwise the nearest the counts allow. */
export function fitPrices(items: readonly FitItem[], target: number): number[] {
  const raw = items.reduce((a, i) => a + i.qty * i.guess, 0);
  const factor = raw > 0 ? target / raw : 0;
  const out = items.map(i => Math.max(1, Math.round(i.guess * factor)));
  const ones = items.flatMap((i, k) => (i.qty === 1 ? [k] : []));
  if (!ones.length) return out;
  const rest = target - items.reduce((a, i, k) => a + (i.qty === 1 ? 0 : lineTotal(i.qty, out[k]!)), 0);
  const spare = Math.max(0, rest - ones.length); // every count-1 item gets 1 cent first
  const weight = ones.reduce((a, k) => a + items[k]!.guess, 0);
  const shares = ones.map(k => (spare * items[k]!.guess) / weight);
  const cents = shares.map(s => Math.floor(s));
  let left = spare - cents.reduce((a, c) => a + c, 0);
  const order = shares.map((s, j) => [s - cents[j]!, j] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]); // sort-ok: numbers
  for (const [, j] of order) { if (left <= 0) break; cents[j]! += 1; left--; }
  ones.forEach((k, j) => { out[k] = 1 + cents[j]!; });
  return out;
}

export type PriceDraftResult =
  | { ok: true; event: PriceDraftEvent; /** Line costs of the card's lines. */ sum: number }
  | { ok: false; why: 'none' | 'total-too-low' | 'unknown' | 'missing' | 'nothing-to-save'; missing?: number[] };

/** The model's guesses (`[{ n, price }]`, price in dollars for one unit) turned into the card, or why not. Every numbered purchase needs one guess. */
export function draftPrices(set: PriceSet | undefined, raw: unknown): PriceDraftResult {
  if (set?.refuse) return { ok: false, why: set.refuse };
  if (!set || !set.items.length) return { ok: false, why: 'none' };
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { prices?: unknown }).prices) ? (raw as { prices: unknown[] }).prices : [];
  const guesses = new Map<number, number>();
  for (const g of list) {
    const { n, price } = (g && typeof g === 'object' ? g : {}) as { n?: unknown; price?: unknown };
    if (typeof n !== 'number' || !set.items.some(i => i.n === n)) return { ok: false, why: 'unknown' };
    if (typeof price === 'number' && Number.isFinite(price) && price > 0 && price * 100 <= MAX_CENTS) guesses.set(n, Math.max(1, Math.round(price * 100)));
  }
  const missing = set.items.filter(i => !guesses.has(i.n)).map(i => i.n);
  if (missing.length) return { ok: false, why: 'missing', missing };
  if (!set.items.some(i => i.save)) return { ok: false, why: 'nothing-to-save' };
  const guessed = set.items.map(i => ({ qty: i.qty, guess: guesses.get(i.n)! }));
  const cents = (set.fitCents == null ? guessed.map(g => g.guess) : fitPrices(guessed, set.fitCents)).map(c => Math.min(c, MAX_CENTS));
  const otherCents = set.items.reduce((a, i, k) => a + (i.save ? 0 : lineTotal(i.qty, cents[k]!)), 0);
  const lines = set.items.flatMap((i, k) => (i.save ? [{ month: i.month, id: i.id, name: i.name, cents: cents[k]! }] : []));
  const sum = set.items.reduce((a, i, k) => a + (i.save ? lineTotal(i.qty, cents[k]!) : 0), 0);
  return {
    ok: true,
    sum,
    event: {
      lines,
      ...(set.statedCents == null ? {} : { statedCents: set.statedCents }),
      ...(set.fitCents == null ? {} : { fitCents: set.fitCents - otherCents }),
      others: set.items.length - lines.length,
      notes: set.notes,
    },
  };
}

const NO_CARD: Record<'none' | 'total-too-low' | 'nothing-to-save', string> = {
  none: 'no card: call get_grocery_prices first; there may be no bought purchase without a price.',
  'total-too-low': 'no card: the total stated is not enough for the priced purchases, the recorded tax and one cent for each purchase with no price. Say that, and that a saved price may be out of date.',
  'nothing-to-save': 'no card: the purchases with no price were closed by Ran out or their items removed, so a price cannot be saved from here.',
};

/** What the model is told of a draft: counts and the amount fitted to, never a fitted price. `ok` false asks it to call again. */
export function priceResult(out: PriceDraftResult): { ok: boolean; body: Record<string, unknown> } {
  if (!out.ok) {
    if (out.why === 'missing') return { ok: false, body: { error: 'give one guess for every purchase that has a number', missing: out.missing } };
    if (out.why === 'unknown') return { ok: false, body: { error: 'use only the numbers from your latest get_grocery_prices call; call it once for everything you mean to price' } };
    return { ok: true, body: { shown: false, note: NO_CARD[out.why] } };
  }
  const { fitCents, lines, others, notes } = out.event;
  const gap = fitCents == null ? 0 : out.sum - fitCents;
  return { ok: true, body: { shown: true, items: lines.length, ...(others ? { notOnCard: others } : {}), ...(fitCents == null ? { fitted: false } : { fitted: true, fittedTo: money(fitCents), ...(gap ? { [gap > 0 ? 'overBy' : 'underBy']: money(Math.abs(gap)) } : {}) }), ...(notes.length ? { notes } : {}) } };
}

const cents = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_CENTS;

/** The event as the page reads it off the stream; null when it is not one. */
export function readPriceEvent(raw: unknown): PriceDraftEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.lines)) return null;
  const lines = o.lines.flatMap((l: unknown): PriceDraftLine[] => {
    const { month, id, name, cents: c } = (l && typeof l === 'object' ? l : {}) as Record<string, unknown>;
    return typeof month === 'string' && MONTH_RE.test(month) && typeof id === 'string' && id && typeof name === 'string' && cents(c) && c > 0 ? [{ month, id, name, cents: c }] : [];
  });
  if (!lines.length) return null;
  return {
    lines,
    ...(cents(o.statedCents) ? { statedCents: o.statedCents } : {}),
    ...(typeof o.fitCents === 'number' && Number.isInteger(o.fitCents) ? { fitCents: o.fitCents } : {}),
    others: cents(o.others) ? o.others : 0,
    notes: Array.isArray(o.notes) ? NOTES.filter(n => (o.notes as unknown[]).includes(n)) : [],
  };
}
