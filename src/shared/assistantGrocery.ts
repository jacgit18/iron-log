import type { Grocery, GroceryItem, GroceryMonth } from '../types.ts';
import { lineCost, lineOf, money, normGrocery, own, removedBought, storeFor } from '../lib/grocery.js';
import { buysOf } from '../lib/groceryPurchases.js';
import { itemHistory } from '../lib/itemHistory.js';
import { MAX_CENTS, MONTH_RE } from './grocery.js';

// What the assistant's get_grocery_prices tool answers (brief assistant-grocery-prices). Pure. Every sum is worked out here, never by the model.
// Only item names, stores, counts, prices and dates leave: no sharing group, person, payer, note or receipt name.

export const MAX_BOUGHT = 60;
const MAX_PAST = 3;

export interface GroceryQuestion { month?: unknown; store?: unknown; latest?: unknown; total?: unknown }

/** Rows as the app cleans them on load, so an item's store reads the same as on the Shopping page. */
export const asLoaded = (rows: Grocery): Grocery => normGrocery(rows);

/** `saved`: a price is on this purchase. Ticking an item copies its last known price onto it, so a saved price is not proof that it was typed or scanned this time. */
type PriceState = 'saved' | 'none';
interface Bought { month: string; item: GroceryItem; at?: string; store: string; qty: number; cents: number | null; prices?: number[]; state: PriceState }

// Items since removed from the list are read too, and stores are decided as the app's own spend decides them, so the sums agree with it.
const boughtIn = (g: Grocery, month: string, m: GroceryMonth): Bought[] => [...g.items, ...removedBought(g, m)].flatMap(item => {
  const raw = m.lines[item.id];
  if (!raw) return [];
  const closed: Bought[] = buysOf(raw).map(b => ({ month, item, ...(b.at ? { at: b.at } : {}), store: b.store ?? storeFor(g, item, m), qty: b.prices ? b.prices.length : b.qty ?? 1, cents: b.cents ?? null, ...(b.prices ? { prices: b.prices } : {}), state: b.prices || b.cents != null ? 'saved' : 'none' }));
  if (raw.got !== true) return closed;
  const line = lineOf(item, m);
  return [...closed, { month, item, ...(raw.at ? { at: raw.at } : {}), store: storeFor(g, item, m), qty: line.qty, cents: line.cents, ...(line.prices ? { prices: line.prices } : {}), state: line.prices || line.cents != null ? 'saved' : 'none' }];
});

const newestFirst = (a: Bought, b: Bought) => (b.at ?? b.month).localeCompare(a.at ?? a.month); // sort-ok: ISO stamps
const perUnit = (item: GroceryItem, cents: number) => `${money(cents)}${item.unit ? `/${item.unit}` : ' each'}`;
const countText = (item: GroceryItem, qty: number) => (item.unit ? `${qty} ${item.unit}` : String(qty));

export function groceryFacts(grocery: Grocery, months: Readonly<Record<string, GroceryMonth>>, today: string, q: GroceryQuestion) {
  const named = typeof q.month === 'string' && MONTH_RE.test(q.month) ? q.month : '';
  const month = named || today.slice(0, 7);
  const store = typeof q.store === 'string' ? q.store.trim().toLowerCase() : '';
  const latest = typeof q.latest === 'number' && Number.isInteger(q.latest) && q.latest > 0 ? Math.min(q.latest, MAX_BOUGHT) : 0;
  const stated = typeof q.total === 'number' && Number.isFinite(q.total) && q.total > 0 && q.total * 100 <= MAX_CENTS ? Math.round(q.total * 100) : null;
  const inMonth = (key: string) => (months[key] ? boughtIn(grocery, key, months[key]!) : []);
  // "The 7 I just ticked": the newest ticks wherever they are (a shop can be on last month's list), and no store filter, which would drop one filed under another store.
  const all = (latest && !named ? Object.keys(months).flatMap(inMonth) : inMonth(month)).sort(newestFirst);
  const atStore = (p: Bought) => !store || (p.store || 'Anywhere').toLowerCase() === store;
  const picked = latest ? all.slice(0, latest) : store ? all.filter(atStore) : all;
  if (!picked.length) {
    const last = Object.keys(months).sort().reverse().find(key => key !== month && inMonth(key).some(atStore)); // sort-ok: YYYY-MM keys
    return { month, ...(all.length ? { nothingAtStore: true, boughtAtOtherStores: all.length } : { nothingBought: true }), ...(last ? { latestMonthWithPurchases: last } : {}) };
  }
  const priced = picked.filter(p => p.state !== 'none');
  const pricedCents = priced.reduce((a, p) => a + lineCost(p), 0);
  const unpriced = picked.length - priced.length;
  const bought = picked.slice(0, MAX_BOUGHT).map(p => {
    // Purchases of the same item made before this one, priced ones only.
    const past = itemHistory(p.item, months).purchases.filter(h => h.each != null && !h.est && (h.month < p.month || (h.month === p.month && (h.at ?? '') < (p.at ?? '')))).slice(0, MAX_PAST).map(h => ({ month: h.month, store: h.store || 'Anywhere', price: perUnit(p.item, h.each!) }));
    return {
      name: p.item.n || 'A removed item',
      ...(p.month === month ? {} : { month: p.month }),
      store: p.store || 'Anywhere',
      ...(p.at ? { boughtAt: p.at } : {}),
      count: countText(p.item, p.qty),
      ...(p.state === 'none' ? {} : { lineCost: money(lineCost(p)) }),
      ...(p.state !== 'none' && !p.prices && p.cents != null ? { price: perUnit(p.item, p.cents) } : {}),
      priceState: p.state,
      ...(p.state === 'none' && p.item.cents != null ? { currentPrice: perUnit(p.item, p.item.cents) } : {}), // on the item now, not what was paid; never summed
      ...(past.length ? { past } : {}),
    };
  });
  const tax = [...new Set(picked.map(p => p.month))].flatMap(key => Object.entries(months[key]!.tax ?? {}).filter(([s]) => picked.some(p => p.month === key && p.store === s)).map(([s, cents]) => ({ month: key, store: s || 'Anywhere', tax: money(cents) }))); // only the stores of the items sent
  // A store's receipt credit for a month. It counts against the total only when every purchase it could belong to is among the picked ones.
  const credits = [...new Set(picked.map(p => p.month))].flatMap(key => Object.entries(months[key]!.credit ?? {}).flatMap(([s, cents]) => {
    const there = all.filter(p => p.month === key && p.store === s);
    const some = there.some(p => picked.includes(p));
    if (!some) return [];
    // As the app's spend does, a credit takes a store no lower than zero. With an unpriced purchase there the store's cost is not known, so the whole credit stands.
    const cost = there.reduce((a, p) => a + lineCost(p), 0) + (own(months[key]!.tax, s) ?? 0); // own keys only, as the app's spend reads them
    const used = there.some(p => p.state === 'none') ? cents : Math.min(cents, cost);
    return [{ month: key, store: s || 'Anywhere', cents, used, counted: there.every(p => picked.includes(p)) }];
  }));
  const paid = stated == null ? null : stated + credits.reduce((a, c) => a + (c.counted ? c.used : 0), 0); // what the items and tax came to before the credit
  return {
    month,
    bought,
    ...(picked.length > bought.length ? { more: picked.length - bought.length } : {}),
    items: picked.length,
    pricedItems: priced.length,
    unpricedItems: unpriced,
    pricedSum: money(pricedCents),
    ...(tax.length ? { taxRecorded: tax } : {}),
    ...(credits.length ? { creditRecorded: credits.map(c => ({ month: c.month, store: c.store, credit: money(c.cents), counted: c.counted, ...(c.counted && c.used < c.cents ? { applied: money(c.used) } : {}) })) } : {}),
    ...(stated == null || paid == null ? {} : paid >= pricedCents
      ? { statedTotal: money(stated), leftAfterPriced: money(paid - pricedCents) }
      : { statedTotal: money(stated), pricedSumIsOverTotalBy: money(pricedCents - paid) }),
  };
}
