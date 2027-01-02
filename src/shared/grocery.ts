import type { GroceryBuy, GroceryGroup, GroceryItem, GroceryLine, GroceryMonth, GroceryPerson, GroceryShare, GroceryStore, GroceryUnit, RcptEntry } from '../types.ts';
import { str } from './stretchWeek.js';
import { validDate } from './validate.js';

/* ---------- Grocery list shapes: one item, one store, one month ----------
   The cleaning rules for the grocery list, shared by the app and the API (ADR 015), so the server holds what the app would.
   The cleaners take anything and return the clean value (or null when it can't be used); the `valid*` checks are stricter and
   say whether a value is already clean, for the API to refuse what the app would never send (ADR 039). */

export const MAX_ITEMS = 500, MAX_STORES = 30, MAX_QTY = 999, MAX_CENTS = 99_999_999, MAX_PRICES = 50;
export const MAX_ID = 60, MAX_NAME = 80, MAX_STORE = 40, MAX_NOTE = 120, MAX_PAID = 600, MAX_RCPTS = 300, MAX_RCPT_KEY = 120;
export const MAX_ALIASES = 20, MAX_ALIAS = 60; // receipt names per item (brief receipt-rename-memory); a receipt line's text is at most 60 characters
export const MAX_BUYS = 20; // closed purchases of one item in one month (brief grocery-purchase-log)
export const MAX_GROUPS = 10, MAX_PEOPLE = 10, MAX_PERSON = 40;
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export const UNITS: readonly GroceryUnit[] = ['kg', 'lb', 'oz'];
const cleanUnit = (v: unknown): GroceryUnit | null => UNITS.find(u => u === v) ?? null;

export const emptyMonth = (): GroceryMonth => ({ lines: {}, pulled: [] });

export const cleanQty = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= MAX_QTY ? Math.round(n * 100) / 100 : null;
};
export const cleanCents = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_CENTS ? v : null);

/** A list of prices in whole cents (1 to MAX_PRICES of them), or null when it is not one. */
export const cleanPrices = (v: unknown): number[] | null => {
  if (!Array.isArray(v) || !v.length || v.length > MAX_PRICES) return null;
  const out = v.map(cleanCents);
  return out.every((c): c is number => c != null) ? out : null;
};

/** An id or name that would collide with a member every object inherits ('constructor', 'toString', '__proto__' ...): refused as an id, because ids are used as keys. */
export const reservedId = (s: string): boolean => s in Object.prototype;

const asObject = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null);

/** Who shares one purchase with you (the people's ids; none = just you), or null when it is not one. `notMine` is kept only when there is
 *  someone for it to be for. */
export function cleanShare(v: unknown): GroceryShare | null {
  const o = asObject(v);
  if (!o || !Array.isArray(o.with)) return null;
  const ids = [...new Set(o.with.filter((x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= MAX_ID && !reservedId(x)))].slice(0, MAX_PEOPLE);
  return ids.length && o.notMine === true ? { with: ids, notMine: true } : { with: ids };
}
/** Whether `v` is a share exactly as the app writes one (the API refuses anything else). */
export function validShare(v: unknown): v is GroceryShare {
  const c = cleanShare(v); const o = asObject(v);
  return !!c && !!o && Object.keys(o).every(k => k === 'with' || k === 'notMine') && c.with.length === (o.with as unknown[]).length && c.with.every((id, i) => id === (o.with as unknown[])[i]) && c.notMine === o.notMine;
}

/** The key a receipt text is matched by: lowercase, trimmed, spaces collapsed. */
export const aliasKey = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** A list of receipt names cleaned: text spaces collapsed, cut to MAX_ALIAS, one per key (the first wins), at most MAX_ALIASES. Null when there is none to keep. */
export function cleanAliases(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const seen = new Set<string>(); const out: string[] = [];
  for (const x of v) {
    const t = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, MAX_ALIAS).trim() : '';
    if (!t || seen.has(aliasKey(t)) || out.length >= MAX_ALIASES) continue;
    seen.add(aliasKey(t)); out.push(t);
  }
  return out.length ? out : null;
}

/** One catalogue item, cleaned. Older data has `once` (an occasional item) instead of `every`: it becomes a When-out item that is
 *  not out, which is how it behaved (ADR 038). */
export function normGroceryItem(x: unknown): GroceryItem | null {
  const o = asObject(x);
  if (!o) return null;
  const id = str(o.id, MAX_ID), n = str(o.n, MAX_NAME);
  if (!id || !n || reservedId(id)) return null;
  const every = o.every === true || (o.every === undefined && o.once !== true);
  const qty = cleanQty(o.qty);
  const note = str(o.note, MAX_NOTE); const unit = cleanUnit(o.unit); const share = cleanShare(o.share); const aliases = cleanAliases(o.aliases);
  return { id, n, store: str(o.store, MAX_STORE), qty: qty && qty > 0 ? qty : 1, cents: cleanCents(o.cents), every, out: !every && o.out === true, ...(note ? { note } : {}), ...(unit ? { unit } : {}), ...(share ? { share } : {}), ...(aliases ? { aliases } : {}), ...(typeof o.oneTime === 'string' && MONTH_RE.test(o.oneTime) ? { oneTime: o.oneTime } : {}), ...(o.nonFood === true ? { nonFood: true as const } : {}), ...(o.tidy === 'receipt' ? { tidy: 'receipt' as const } : {}), ...(validDate(o.keptAt) ? { keptAt: o.keptAt } : {}) };
}

/** One store, as a row of its own: the name is its id. */
export function normGroceryStore(x: unknown): GroceryStore | null {
  const o = asObject(x);
  const n = o ? str(o.n ?? o.id, MAX_STORE) : '';
  return n && !reservedId(n) ? { id: n, n, ...(o && o.retired === true ? { retired: true as const } : {}) } : null;
}

const exact = (v: unknown, max: number, allowEmpty = false) => typeof v === 'string' && v === v.trim() && v.length <= max && (allowEmpty || v.length > 0);

/** One sharing group, cleaned: people and stores are capped and de-duplicated. */
export function normGroceryGroup(x: unknown): GroceryGroup | null {
  const o = asObject(x);
  if (!o) return null;
  const id = str(o.id, MAX_ID), n = str(o.n, MAX_PERSON);
  if (!id || !n || reservedId(id)) return null;
  const seen = new Set<string>(); const people: GroceryPerson[] = [];
  (Array.isArray(o.people) ? o.people : []).forEach((p: unknown) => {
    const po = asObject(p); const pid = po ? str(po.id, MAX_ID) : ''; const pn = po ? str(po.n, MAX_PERSON) : '';
    if (!po || !pid || !pn || reservedId(pid) || pid === 'me' || seen.has(pid) || people.length >= MAX_PEOPLE * 2 || (po.gone !== true && people.filter(x => !x.gone).length >= MAX_PEOPLE)) return; // up to MAX_PEOPLE who are in the group, and at most twice that in all with those who are gone (what validGroceryGroup allows)
    seen.add(pid); people.push({ id: pid, n: pn, ...(po.covered === true ? { covered: true as const } : {}), ...(po.gone === true ? { gone: true as const } : {}) });
  });
  const stores = [...new Set((Array.isArray(o.stores) ? o.stores : []).map((s: unknown) => str(s, MAX_STORE)).filter(Boolean))].slice(0, MAX_STORES);
  return { id, n, people, stores, ...(o.allStores === true ? { allStores: true as const } : {}), ...(o.gone === true ? { gone: true as const } : {}) };
}

/** True when `x` is a group exactly as the app writes one. */
export function validGroceryGroup(x: unknown): x is GroceryGroup {
  const o = asObject(x);
  if (!o || !exact(o.id, MAX_ID) || reservedId(o.id as string) || !exact(o.n, MAX_PERSON) || (o.gone !== undefined && o.gone !== true) || (o.allStores !== undefined && o.allStores !== true)) return false;
  if (!Array.isArray(o.people) || o.people.length > MAX_PEOPLE * 2 || o.people.filter((p: unknown) => asObject(p)?.gone !== true).length > MAX_PEOPLE || !Array.isArray(o.stores) || o.stores.length > MAX_STORES) return false;
  const ids = new Set<string>();
  for (const p of o.people) {
    const po = asObject(p);
    if (!po || !exact(po.id, MAX_ID) || reservedId(po.id as string) || po.id === 'me' || ids.has(po.id as string) || !exact(po.n, MAX_PERSON) || (po.covered !== undefined && po.covered !== true) || (po.gone !== undefined && po.gone !== true)) return false;
    ids.add(po.id as string);
  }
  return o.stores.every((s: unknown) => exact(s, MAX_STORE)) && new Set(o.stores).size === o.stores.length;
}

/** True when `x` is a catalogue item exactly as the app writes one: names within their lengths, a count from 0.01 to 999, a price in whole
 *  cents or none, and the two mode flags. The API refuses anything else rather than cleaning it into something the user never typed. */
export function validGroceryItem(x: unknown): x is GroceryItem {
  const o = asObject(x);
  if (!o || !exact(o.id, MAX_ID) || reservedId(o.id as string) || !exact(o.n, MAX_NAME) || !exact(o.store, MAX_STORE, true)) return false;
  if (typeof o.qty !== 'number' || cleanQty(o.qty) !== o.qty || o.qty <= 0) return false;
  if (o.cents !== null && cleanCents(o.cents) === null) return false;
  if (o.note !== undefined && !exact(o.note, MAX_NOTE)) return false;
  if (o.unit !== undefined && cleanUnit(o.unit) === null) return false;
  if (o.share !== undefined && !validShare(o.share)) return false;
  if (o.aliases !== undefined) { const c = cleanAliases(o.aliases); const raw = o.aliases as unknown[]; if (!c || !Array.isArray(raw) || c.length !== raw.length || c.some((a, i) => a !== raw[i])) return false; }
  if (o.oneTime !== undefined && !(typeof o.oneTime === 'string' && MONTH_RE.test(o.oneTime))) return false; // `once` is older data (an occasional item); `oneTime` is the quick-add item that leaves after it is bought
  if (o.tidy !== undefined && o.tidy !== 'receipt') return false; // `tidy` is written only as `'receipt'` (brief receipt-tidy-names); absent means the person named it
  if (o.nonFood !== undefined && o.nonFood !== true) return false; // `nonFood` is written only as `true` (brief grocery-not-food); absent means food
  if (o.keptAt !== undefined && !validDate(o.keptAt)) return false; // a real calendar day; one later than the server's today is fine (the device's date can be ahead)
  if (typeof o.every !== 'boolean' || typeof o.out !== 'boolean' || (o.every && o.out)) return false;
  return true;
}

export function validGroceryStore(x: unknown): x is GroceryStore {
  const o = asObject(x);
  return !!o && exact(o.n, MAX_STORE) && o.id === o.n && !reservedId(o.n as string) && (o.retired === undefined || o.retired === true);
}

/** A purchase stamp: local `YYYY-MM-DDTHH:mm`, or a date alone (a receipt's), or null when it is not one. */
export const cleanStamp = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d)?$/.test(v) ? v : null);

/** The closed purchases of a line (brief grocery-purchase-log), cleaned: at most MAX_BUYS, each with only the fields a purchase has. Null when none is usable. */
export function cleanBuys(v: unknown): GroceryBuy[] | null {
  if (!Array.isArray(v)) return null;
  const out: GroceryBuy[] = [];
  v.slice(0, MAX_BUYS).forEach(x => {
    const o = asObject(x); if (!o) return;
    const b: GroceryBuy = {};
    const at = cleanStamp(o.at); if (at) b.at = at;
    const prices = cleanPrices(o.prices); if (prices) b.prices = prices;
    const qty = cleanQty(o.qty); if (qty != null && !prices) b.qty = qty;
    const cents = cleanCents(o.cents); if (cents != null && !prices) b.cents = cents;
    if (o.est === true && b.cents !== undefined) b.est = true; // only a price can be an estimate (ADR 216)
    if (o.unpriced === true && b.cents === undefined && !prices) b.unpriced = true;
    const share = cleanShare(o.share); if (share) b.share = share;
    if (typeof o.store === 'string' && o.store !== '__proto__') b.store = str(o.store, MAX_STORE);
    if (prices && Array.isArray(o.packShares)) {
      const ps = prices.map((_, i) => (o.packShares as unknown[])[i] == null ? null : cleanShare((o.packShares as unknown[])[i]));
      if (ps.some(Boolean)) b.packShares = ps;
    }
    if (o.rc === true) b.rc = true;
    if (Object.keys(b).length) out.push(b); // nothing usable in it: not a purchase
  });
  return out.length ? out : null;
}

/** One month's list: ticks, counts and prices by item id, and the old `pulled` ids. At most MAX_ITEMS of each. */
export function normGroceryMonth(d: unknown): GroceryMonth {
  const raw = asObject(d) ?? {};
  const lines: Record<string, GroceryLine> = {};
  const rawLines = asObject(raw.lines);
  if (rawLines) {
    Object.entries(rawLines).slice(0, MAX_ITEMS).forEach(([id, v]) => {
      const o = asObject(v);
      if (reservedId(id) || !id || id.length > MAX_ID || !o) return;
      const line: GroceryLine = {};
      if (o.got === true) line.got = true;
      if (o.have === true && !line.got) line.have = true;
      if (o.rc === true && line.got) line.rc = true; // a bought tick that a scanned receipt wrote
      const qty = cleanQty(o.qty); if (qty != null) line.qty = qty;
      const cents = cleanCents(o.cents); if (cents != null) line.cents = cents;
      const prices = cleanPrices(o.prices); if (prices) line.prices = prices;
      if (o.est === true && line.cents !== undefined && !prices) line.est = true; // an estimated price (ADR 216): only a single price can be one
      if (o.unpriced === true && o.got === true && line.cents === undefined && !prices) line.unpriced = true; // only a bought line with no price of its own
      const share = cleanShare(o.share); if (share) line.share = share;
      if (typeof o.store === 'string' && o.store !== '__proto__') line.store = str(o.store, MAX_STORE); // this month's store for the item ('' is Anywhere)
      if (prices && Array.isArray(o.packShares)) { // one share per pack, kept in step with the prices; null is the line's own
        const ps = prices.map((_, i) => (o.packShares as unknown[])[i] == null ? null : cleanShare((o.packShares as unknown[])[i]));
        if (ps.some(Boolean)) line.packShares = ps;
      }
      const at = cleanStamp(o.at); if (at && line.got) line.at = at; // the stamp of the open purchase
      const buys = cleanBuys(o.buys); if (buys) line.buys = buys;
      if (Object.keys(line).length) lines[id] = line;
    });
  }
  const pulled = [...new Set((Array.isArray(raw.pulled) ? raw.pulled : []).filter((x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= MAX_ID))].slice(0, MAX_ITEMS);
  const payer: Record<string, string> = {}; // who paid for each store this month (a person's id); no entry = you
  Object.entries(asObject(raw.payer) ?? {}).slice(0, MAX_STORES).forEach(([store, id]) => {
    if (store !== '__proto__' && store.length <= MAX_STORE && typeof id === 'string' && id.length > 0 && id.length <= MAX_ID && id !== 'me') payer[store] = id;
  });
  const tax: Record<string, number> = {}; // sales tax in cents, as typed from the receipt, for each store this month; no entry = none
  Object.entries(asObject(raw.tax) ?? {}).slice(0, MAX_STORES).forEach(([store, c]) => {
    const cents = cleanCents(c);
    if (store !== '__proto__' && store.length <= MAX_STORE && cents) tax[store] = cents;
  });
  const credit: Record<string, number> = {}; // rewards credit in cents for each store this month (brief receipt-rewards-credit); no entry = none
  Object.entries(asObject(raw.credit) ?? {}).slice(0, MAX_STORES).forEach(([store, c]) => {
    const cents = cleanCents(c);
    if (store !== '__proto__' && store.length <= MAX_STORE && cents) credit[store] = cents;
  });
  const rcpts: Record<string, RcptEntry> = {}; // the receipts Apply added to tax and credit (brief receipt-tax-adds-up): key to the store and the cents that receipt put in
  Object.entries(asObject(raw.rcpts) ?? {}).slice(0, MAX_RCPTS).forEach(([key, v]) => {
    const e = asObject(v), store = typeof e?.store === 'string' ? e.store : '';
    const t = cleanCents(e?.tax), c = cleanCents(e?.credit);
    if (key !== '__proto__' && key.length <= MAX_RCPT_KEY && store && store.length <= MAX_STORE && (t || c)) rcpts[key] = { store, ...(t ? { tax: t } : {}), ...(c ? { credit: c } : {}) };
  });
  // Which owed amounts are settled, flat so that two devices merge it key by key: "store\npayer\nperson" (a store name never holds a newline) to the cents settled, or false for not paid.
  const paid: Record<string, number | false> = {};
  Object.entries(asObject(raw.paid) ?? {}).slice(0, MAX_PAID).forEach(([key, v]) => {
    const [store, by, who, ...rest] = key.split('\n');
    if ((v === false || (typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= MAX_CENTS)) && !rest.length && store !== undefined && store.length <= MAX_STORE && by && who && by.length <= MAX_ID && who.length <= MAX_ID && who !== 'me') paid[key] = v; // a "you owe" row has the payer as its person: payer and person are the same id there
  });
  const carried = typeof raw.carried === 'string' && MONTH_RE.test(raw.carried) ? raw.carried : undefined; // the month whose At home ticks this one started from (ADR 079)
  return { lines, pulled, ...(Object.keys(payer).length ? { payer } : {}), ...(Object.keys(tax).length ? { tax } : {}), ...(Object.keys(credit).length ? { credit } : {}), ...(Object.keys(rcpts).length ? { rcpts } : {}), ...(Object.keys(paid).length ? { paid } : {}), ...(carried ? { carried } : {}) };
}
/** The key a settled mark is kept under: the store, who paid the bill ('me' or a person's id) and the person whose amount it is. */
export const paidKey = (store: string, payer: string, person: string) => `${store}\n${payer}\n${person}`;
export const monthEmpty = (m: GroceryMonth) => !m.pulled.length && !Object.keys(m.lines).length && !Object.keys(m.payer ?? {}).length && !Object.keys(m.tax ?? {}).length && !Object.keys(m.credit ?? {}).length && !Object.keys(m.rcpts ?? {}).length && !Object.keys(m.paid ?? {}).length && !m.carried; // the marker keeps an emptied month from being seeded again
