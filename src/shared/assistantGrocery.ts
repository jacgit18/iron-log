import type { Grocery, GroceryItem, GroceryMonth } from '../types.ts';
import { lineCost, money } from '../lib/grocery.js';
import { buysOf } from '../lib/groceryPurchases.js';
import { itemHistory } from '../lib/itemHistory.js';
import { MAX_CENTS, MONTH_RE } from './grocery.js';

// What the assistant's get_grocery_prices tool answers (brief assistant-grocery-prices). Pure. Every sum is worked out here, never by the model.
// Only item names, stores, counts, prices and dates leave: no sharing group, person, payer, note or receipt name.

export const MAX_BOUGHT = 60;
const MAX_PAST = 3;

export interface GroceryQuestion { month?: unknown; store?: unknown; latest?: unknown; total?: unknown }

/** Where a purchase's price came from: typed or scanned for this purchase, the item's usual (last known) price, or none. */
type PriceFrom = 'this_purchase' | 'usual_price' | 'none';
interface Bought { item: GroceryItem; index: number; at?: string; store: string; qty: number; cents: number | null; prices?: number[]; from: PriceFrom }

const boughtIn = (items: readonly GroceryItem[], m: GroceryMonth): Bought[] => items.flatMap(item => {
  const raw = m.lines[item.id];
  if (!raw) return [];
  const closed: Omit<Bought, 'index'>[] = buysOf(raw).map(b => ({ item, ...(b.at ? { at: b.at } : {}), store: b.store ?? item.store, qty: b.prices ? b.prices.length : b.qty ?? 1, cents: b.cents ?? null, ...(b.prices ? { prices: b.prices } : {}), from: b.prices || b.cents != null ? 'this_purchase' : 'none' }));
  const own = !!raw.prices?.length || raw.cents != null;
  const cents = raw.cents ?? (raw.unpriced ? null : item.cents);
  const open: Omit<Bought, 'index'>[] = raw.got === true ? [{ item, ...(raw.at ? { at: raw.at } : {}), store: raw.store ?? item.store, qty: raw.prices?.length ? raw.prices.length : raw.qty ?? item.qty, cents, ...(raw.prices?.length ? { prices: raw.prices } : {}), from: own ? 'this_purchase' : cents != null ? 'usual_price' : 'none' }] : [];
  return [...closed, ...open].map((p, index) => ({ ...p, index }));
});

const perUnit = (item: GroceryItem, cents: number) => `${money(cents)}${item.unit ? `/${item.unit}` : ' each'}`;
const countText = (item: GroceryItem, qty: number) => (item.unit ? `${qty} ${item.unit}` : String(qty));

export function groceryFacts(grocery: Grocery, months: Readonly<Record<string, GroceryMonth>>, today: string, q: GroceryQuestion) {
  const month = typeof q.month === 'string' && MONTH_RE.test(q.month) ? q.month : today.slice(0, 7);
  const store = typeof q.store === 'string' ? q.store.trim().toLowerCase() : '';
  const latest = typeof q.latest === 'number' && Number.isInteger(q.latest) && q.latest > 0 ? Math.min(q.latest, MAX_BOUGHT) : 0;
  const stated = typeof q.total === 'number' && Number.isFinite(q.total) && q.total > 0 && q.total * 100 <= MAX_CENTS ? Math.round(q.total * 100) : null;
  const m = months[month];
  const all = m ? boughtIn(grocery.items, m).filter(p => !store || p.store.toLowerCase() === store).sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '')) : []; // newest ticked first; one with no stamp goes last. sort-ok: ISO stamps
  if (!all.length) return { month, nothingBought: true };
  const picked = latest ? all.slice(0, latest) : all;
  const priced = picked.filter(p => p.from !== 'none');
  const pricedCents = priced.reduce((a, p) => a + lineCost(p), 0);
  const unpriced = picked.length - priced.length;
  const bought = picked.slice(0, MAX_BOUGHT).map(p => {
    // Earlier purchases of the same item: this month's own entry is left out, and only priced ones count.
    const past = itemHistory(p.item, months).purchases.filter(h => h.each != null && h.month < month).slice(0, MAX_PAST).map(h => ({ month: h.month, store: h.store || 'Anywhere', price: perUnit(p.item, h.each!) }));
    return {
      name: p.item.n,
      store: p.store || 'Anywhere',
      ...(p.at ? { boughtAt: p.at } : {}),
      count: countText(p.item, p.qty),
      ...(p.from === 'none' ? {} : { lineCost: money(lineCost(p)) }),
      ...(p.from !== 'none' && !p.prices && p.cents != null ? { price: perUnit(p.item, p.cents) } : {}),
      priceFrom: p.from,
      ...(past.length ? { past } : {}),
    };
  });
  const tax = Object.entries(m?.tax ?? {}).filter(([s]) => !store || s.toLowerCase() === store).map(([s, cents]) => ({ store: s || 'Anywhere', tax: money(cents) }));
  return {
    month,
    bought,
    ...(picked.length > bought.length ? { more: picked.length - bought.length } : {}),
    items: picked.length,
    pricedItems: priced.length,
    unpricedItems: unpriced,
    pricedSum: money(pricedCents),
    usualPriceItems: priced.filter(p => p.from === 'usual_price').length,
    ...(tax.length ? { taxRecordedThisMonth: tax } : {}),
    ...(stated == null ? {} : stated >= pricedCents
      ? { statedTotal: money(stated), leftAfterPriced: money(stated - pricedCents) }
      : { statedTotal: money(stated), pricedSumIsOverTotalBy: money(pricedCents - stated) }),
  };
}
