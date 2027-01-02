import type { Grocery, GroceryItem, GroceryMonth } from '../types.ts';
import { lineCost, lineOf, money, normGrocery, own, removedBought, storeFor } from '../lib/grocery.js';
import { buysOf } from '../lib/groceryPurchases.js';
import { itemHistory } from '../lib/itemHistory.js';
import { MAX_CENTS, MONTH_RE } from './grocery.js';
import type { PriceNote, PriceSet } from './priceDraft.js';

// What the assistant's get_grocery_prices tool answers (brief assistant-grocery-prices). Pure. Every sum is worked out here, never by the model.
// Only item names, stores, counts, prices and dates leave: no sharing group, person, payer, note or receipt name.

export const MAX_BOUGHT = 60;
const MAX_PAST = 3;

export interface GroceryQuestion { month?: unknown; store?: unknown; latest?: unknown; total?: unknown }

/** Rows as the app cleans them on load, so an item's store reads the same as on the Shopping page. */
export const asLoaded = (rows: Grocery): Grocery => normGrocery(rows);

/** `saved`: a price is on this purchase. Ticking an item copies its last known price onto it, so a saved price is not proof that it was typed or scanned this time.
 *  `estimate`: the price was saved as a guess (ADR 216); it counts in the sums but is not what they paid. */
type PriceState = 'saved' | 'estimate' | 'none';
/** `open`: the month line's current purchase of an item still on the list, the only kind a price draft can be saved to. */
interface Bought { month: string; item: GroceryItem; at?: string; store: string; qty: number; cents: number | null; prices?: number[]; state: PriceState; open?: true; /** Which closed purchase of the line this is (unset for the open one). */ buy?: number }

const stateOf = (cents: number | null, prices: number[] | undefined, est: boolean | undefined): PriceState => (prices ? 'saved' : cents == null ? 'none' : est ? 'estimate' : 'saved');

// Items since removed from the list are read too, and stores are decided as the app's own spend decides them, so the sums agree with it.
const boughtIn = (g: Grocery, month: string, m: GroceryMonth): Bought[] => [...g.items, ...removedBought(g, m)].flatMap(item => {
  const raw = m.lines[item.id];
  if (!raw) return [];
  const closed: Bought[] = buysOf(raw).map((b, buy) => ({ month, item, buy, ...(b.at ? { at: b.at } : {}), store: b.store ?? storeFor(g, item, m), qty: b.prices ? b.prices.length : b.qty ?? 1, cents: b.cents ?? null, ...(b.prices ? { prices: b.prices } : {}), state: stateOf(b.cents ?? null, b.prices, b.est) }));
  if (raw.got !== true) return closed;
  const line = lineOf(item, m);
  return [...closed, { month, item, ...(raw.at ? { at: raw.at } : {}), store: storeFor(g, item, m), qty: line.qty, cents: line.cents, ...(line.prices ? { prices: line.prices } : {}), state: stateOf(line.cents, line.prices, line.est), ...(g.items.some(i => i.id === item.id) ? { open: true as const } : {}) }];
});

const newestFirst = (a: Bought, b: Bought) => (b.at ?? b.month).localeCompare(a.at ?? a.month); // sort-ok: ISO stamps
const perUnit = (item: GroceryItem, cents: number) => `${money(cents)}${item.unit ? `/${item.unit}` : ' each'}`;
const countText = (item: GroceryItem, qty: number) => (item.unit ? `${qty} ${item.unit}` : String(qty));

/** The answer the model reads, and what a price draft may be made from (never sent to the model). `numberOf` gives an unpriced purchase the number the
 *  model refers to it by; the caller keeps one registry a question, so two reads never give one number to two purchases. */
export function groceryAnswer(grocery: Grocery, months: Readonly<Record<string, GroceryMonth>>, today: string, q: GroceryQuestion, numberOf: (key: string) => number) {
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
    return { facts: { month, ...(all.length ? { nothingAtStore: true, boughtAtOtherStores: all.length } : { nothingBought: true }), ...(last ? { latestMonthWithPurchases: last } : {}) }, set: undefined };
  }
  const priced = picked.filter(p => p.state !== 'none');
  const pricedCents = priced.reduce((a, p) => a + lineCost(p), 0);
  const unpriced = picked.length - priced.length;
  const estimated = priced.filter(p => p.state === 'estimate');
  const offers: PriceSet['items'] = [];
  const offer = (p: Bought) => {
    const n = numberOf(`${p.month}\n${p.item.id}\n${p.buy ?? 'open'}`);
    offers.push({ n, month: p.month, id: p.item.id, name: p.item.n || 'A removed item', qty: p.qty, save: !!p.open });
    return { n, ...(p.open ? {} : { canSave: false }) };
  };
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
      ...(p.state !== 'none' ? {} : offer(p)),
      ...(p.state === 'none' && p.item.cents != null ? { currentPrice: perUnit(p.item, p.item.cents) } : {}), // on the item now, not what was paid; never summed
      ...(past.length ? { past } : {}),
    };
  });
  const taxed = [...new Set(picked.map(p => p.month))].flatMap(key => Object.entries(months[key]!.tax ?? {}).filter(([s]) => picked.some(p => p.month === key && p.store === s)).map(([s, cents]) => ({ key, s, cents }))); // only the stores of the items sent
  const tax = taxed.map(t => ({ month: t.key, store: t.s || 'Anywhere', tax: money(t.cents) }));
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
  const facts = {
    month,
    bought,
    ...(picked.length > bought.length ? { more: picked.length - bought.length } : {}),
    items: picked.length,
    pricedItems: priced.length,
    unpricedItems: unpriced,
    pricedSum: money(pricedCents),
    ...(estimated.length ? { estimatedItems: estimated.length, estimatedSum: money(estimated.reduce((a, p) => a + lineCost(p), 0)) } : {}),
    ...(tax.length ? { taxRecorded: tax } : {}),
    ...(credits.length ? { creditRecorded: credits.map(c => ({ month: c.month, store: c.store, credit: money(c.cents), counted: c.counted, ...(c.counted && c.used < c.cents ? { applied: money(c.used) } : {}) })) } : {}),
    ...(stated == null || paid == null ? {} : paid >= pricedCents
      ? { statedTotal: money(stated), leftAfterPriced: money(paid - pricedCents) }
      : { statedTotal: money(stated), pricedSumIsOverTotalBy: money(pricedCents - paid) }),
  };
  if (!offers.length) return { facts, set: undefined };
  // A draft's prices are fitted to what is left once the recorded tax is taken off too, so the month total comes to what they paid.
  const notFitted = unpriced > offers.length;
  const fit = paid == null || notFitted ? null : paid - pricedCents - taxed.reduce((a, t) => a + t.cents, 0);
  const notes: PriceNote[] = [
    ...(stated != null && credits.some(c => !c.counted) ? ['credit' as const] : []),
    ...(stated != null && taxed.some(t => all.some(p => p.month === t.key && p.store === t.s && !picked.includes(p))) ? ['tax' as const] : []),
    ...(notFitted ? ['more' as const] : []),
  ];
  const tooLow = paid != null && (paid < pricedCents || (fit != null && fit < offers.length));
  const set: PriceSet = { items: offers, statedCents: stated, fitCents: tooLow ? null : fit, ...(tooLow ? { refuse: 'total-too-low' as const } : {}), notes };
  return { facts, set };
}

export function groceryFacts(grocery: Grocery, months: Readonly<Record<string, GroceryMonth>>, today: string, q: GroceryQuestion) {
  const keys = new Map<string, number>();
  return groceryAnswer(grocery, months, today, q, k => keys.get(k) ?? keys.set(k, keys.size + 1).get(k)!).facts;
}
