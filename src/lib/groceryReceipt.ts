import type { Grocery, GroceryItem, GroceryLine, GroceryUnit } from '../types.ts';
import type { GroceryForm } from '../store/types.ts';
import type { Receipt, ReceiptLine, ReceiptUnit } from '../shared/receipt.js';
import { MAX_ITEMS, MAX_PRICES, centsText, cleanQty, lineTotal, money, own, parseDollars } from './grocery.js';
import { receiptKey } from './groceryLedger.js';
import { looksNonFood } from './nonFoodGuess.js';
import { groupOfStore } from './grocerySettle.js';
import { leftAlone, repeatOf, type Repeat } from './receiptSecondPurchase.js';

export { applySavedNames } from './groceryAliases.js'; // saved receipt names map a scanned line to its item before any model guess (brief receipt-rename-memory)

/* ---------- Receipt scan (brief receipt-scan): from the lines on a receipt and the person's choices to the grocery writes, and the total check. Pure; the sheet calls
   `planReceipt`, and `applyPlan` / `restoreSnapshot` run it through the store actions that already exist (so the usual price and count rules are the same as
   typing them). Nothing here reads the photo. ---------- */

/** What the person chose for one receipt line: the item it goes to (null: none) and whether it is ticked. */
export interface Choice { itemId: string | null; include: boolean }

export type Step =
  | { kind: 'single'; id: string; qty: number; cents: number } // a count and one unit price (a weighed item: the weight and the price per unit)
  | { kind: 'prices'; id: string; prices: number[] } // one price per pack, when the packs cost different amounts
  | { kind: 'tax'; store: string; cents: number };

/** An item the person added from the sheet (brief receipt-add-item): it exists only in the sheet until Apply creates it. Its id starts with `new:` so a choice can point at it like any item. */
/** `atNew`: the item follows the receipt's store (the person did not choose another): the store picked or added for the receipt, even when that happens after the item was staged, else Anywhere. */
/** `nonFood`: the Not a food tick on the Add to list form (brief grocery-not-food): the item is made flagged, so it makes no Food. */
export interface Staged { id: string; n: string; store: string; qty: number; cents: number | null; unit?: GroceryUnit; atNew?: true; nonFood?: true; /** The name is the receipt's own wording, tidied (the person did not type another): the item is made marked for Tidy names. */ madeTidy?: true }
/** The Store choice in the Add to list form that means "the store this receipt is adding" (no real store name can contain it). */
export const NEW_STORE = '\u0001new';
/** A staged item with its store spelled out: `atNew` items take the receipt's store (null: none chosen, so Anywhere). */
export const stagedAt = (x: Staged, receiptStore: string | null): Staged => (x.atNew ? { ...x, store: receiptStore ?? '' } : x);
export const STAGED_PREFIX = 'new:';
export const isStaged = (id: string | null | undefined): boolean => !!id && id.startsWith(STAGED_PREFIX);

const nameAt = (x: { n: string; store: string }) => `${x.n.toLowerCase()}\u0000${x.store.toLowerCase()}`;
/** Staged items that are, by name and store, an item already on the list (or an earlier staged one): staged id to that item's id. A followed store can make one after the item was staged, and Apply would refuse it and lose its price. */
export function twinsOf(staged: readonly Staged[], listItems: readonly GroceryItem[]): Record<string, string> {
  const seen = new Map<string, string>(listItems.map(i => [nameAt(i), i.id]));
  const out: Record<string, string> = {};
  for (const x of staged) { const id = seen.get(nameAt(x)); if (id) out[x.id] = id; else seen.set(nameAt(x), x.id); }
  return out;
}
/** The choices with each twin swapped for the item it is. */
export const withTwins = (choices: readonly Choice[], twins: Readonly<Record<string, string>>): Choice[] => choices.map(c => (c.itemId && twins[c.itemId] ? { ...c, itemId: twins[c.itemId]! } : c));
/** The form's text fields for a new item: the draft the person edits before it is staged. `store` '' is Anywhere. */
export interface ItemDraft { n: string; store: string; qty: string; price: string; unit: GroceryUnit | ''; /** The Not a food tick: pre-ticked from the name (`looksNonFood`), the person can change it. */ nonFood?: boolean; /** The Store field is still the default, so the item follows the receipt's store. */ follow?: boolean; /** The receipt's own text, so a name left as its tidied wording is known (Tidy names). */ raw?: string }

/** An item Apply marks as bought at the receipt's store (brief receipt-bought-at). `from`: where it counts this month now ('' is Anywhere); `usual`: its usual store (what At home shows); `splitChanges`: the new store's sharing group is not the old one's, so the people it is split with change. */
export interface Move { id: string; name: string; from: string; usual: string; to: string; splitChanges: boolean }
/** Where the receipt was bought and what the month already says: `at` is the receipt's store (null: none known); `makeUsual` also changes the items' usual store (null: not chosen yet, so it is on only when every moved item's usual store is Anywhere); `lines` is the month's lines. */
export interface Where { at: string | null; makeUsual: boolean | null; g: Grocery; lines: Readonly<Record<string, GroceryLine>>; /** The Count as a second purchase ticks the person changed, by item id. */ second?: Readonly<Record<string, boolean>> }

/** `subtotalCents`: the receipt's printed subtotal (null: none); `subtotalDiffCents`: the part of it the lines do not explain (positive: a row is missing from the lines; null when there is no subtotal). */
export interface Check { linesCents: number; taxCents: number; totalCents: number | null; diffCents: number | null; subtotalCents: number | null; subtotalDiffCents: number | null }
/** `receiptKey`: the ledger key Apply files the receipt's tax and rewards under (set when there is a store and an amount; brief receipt-tax-adds-up). */
/** `credit`: the rewards credit in cents Apply writes beside the tax (0 when none, or when no store is set for it); `creditStore` is that store (it does not depend on the receipt having tax). */
/** `coupons`: the cents of the lines tied to no item (a loose coupon or a return, printed negative); part of `credit` when a store is set. */
/** `notes` says why a ticked line was left out of the writes (by line index): a weight that cannot be matched to the item's unit. */
/** `moves`: the items to mark bought at the receipt's store (none when no store is known); `makeUsual`: Apply also makes that store their usual one. */
/** `untick`: ticked items the receipt does not show that the person chose to untick (brief receipt-reconcile-ticked); Apply unticks them and Undo ticks them back. `planReceipt` leaves it empty: the review sheet sets it from the person's choices. */
export interface Plan { receiptKey?: string; steps: Step[]; items: number; itemsCents: number; check: Check; taxStore: string | null; credit: number; coupons: number; creditStore: string | null; notes: Record<number, string>; moves: Move[]; makeUsual: boolean; untick: string[]; /** Items already bought this month on another date (brief receipt-second-purchase); a skipped or full one has no step. */ repeats?: Record<string, Repeat> }

const GRAMS: Record<ReceiptUnit, number> = { lb: 453.59237, kg: 1000, oz: 28.349523125 };
/** A weight in another unit (2.2 lb in kg is 1), to two decimals, the way a count is kept. */
export const convertWeight = (qty: number, from: ReceiptUnit, to: ReceiptUnit): number => Math.round((qty * GRAMS[from] / GRAMS[to]) * 100) / 100;

export const netOf = (l: Pick<ReceiptLine, 'grossCents' | 'discountCents'>): number => l.grossCents - l.discountCents;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
/** The catalogue store a receipt's store name belongs to ("BJS WHOLESALE CLUB" is "BJ's"), or null. A name must be at least 3 letters to match. */
export function matchStore(receiptStore: string | undefined, stores: readonly string[]): string | null {
  const r = norm(receiptStore ?? '');
  if (r.length < 3) return null;
  return stores.find(s => { const n = norm(s); return n.length >= 3 && (r.includes(n) || n.includes(r)); }) ?? null;
}

/** `n` packs that add up to `total` cents exactly: the cents that do not divide evenly go one each to the first packs. */
export function splitCents(total: number, n: number): number[] {
  const base = Math.floor(total / n), rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}

/** Lines plus tax against the receipt total: `diffCents` is the part of the total the lines do not explain (null when the receipt printed no total). */
export function checkTotals(receipt: Receipt): Check {
  const linesCents = receipt.lines.reduce((a, l) => a + netOf(l), 0);
  const taxCents = receipt.taxCents ?? 0;
  const totalCents = receipt.totalCents ?? null;
  const subtotalCents = receipt.subtotalCents ?? null;
  // A store may print SUBTOTAL before its discounts (the sum of the printed line prices) or after them: no gap when either sum matches, so a correct scan of the first kind is not called short.
  const grossCents = receipt.lines.reduce((a, l) => a + l.grossCents, 0);
  const subtotalDiffCents = subtotalCents === null ? null : subtotalCents === grossCents ? 0 : subtotalCents - linesCents;
  return { linesCents, taxCents, totalCents, diffCents: totalCents === null ? null : totalCents - linesCents - taxCents, subtotalCents, subtotalDiffCents };
}

/** The receipt total the sheet compares against and the person paid on: the printed total, else the lines plus tax. */
export const receiptTotal = (receipt: Receipt): number => receipt.totalCents ?? receipt.lines.reduce((a, l) => a + netOf(l), 0) + (receipt.taxCents ?? 0);

/** "You paid": the receipt total less the rewards credit; null when the receipt has no rewards (the sheet then shows no You paid), never below 0. */
export const paidAfterRewards = (receipt: Receipt): number | null => ((receipt.rewardsCents ?? 0) > 0 ? Math.max(0, receiptTotal(receipt) - receipt.rewardsCents!) : null);

/** The Rewards box's text as dollars: empty is none (null), a bad amount is an error and writes nothing, an amount above the receipt total is refused (brief receipt-rewards-credit). */
export function parseRewards(text: string, totalCents: number): { ok: true; cents: number | null } | { ok: false; error: string } {
  if (!text.trim()) return { ok: true, cents: null };
  const c = parseDollars(text);
  if (c == null || c <= 0) return { ok: false, error: 'Discounts are dollars, like 17.27.' };
  if (c > totalCents) return { ok: false, error: `Discounts cannot be more than the receipt total (${money(totalCents)}).` };
  return { ok: true, cents: c };
}

/** The receipt with the rewards the person left or typed: a read of `null` removes the scan's amount (the box was cleared). */
export const withRewards = (receipt: Receipt, cents: number | null): Receipt => { const { rewardsCents: _gone, ...rest } = receipt; return cents ? { ...rest, rewardsCents: cents } : rest; };

/** The writes for the ticked, matched lines. Two lines for one item are added up; a weighed item takes the weight and a price per unit; any other item becomes packs whose prices add up to the net total to the cent. */
export function planReceipt(receipt: Receipt, choices: readonly Choice[], listItems: readonly GroceryItem[], taxStore: string | null, staged: readonly Staged[] = [], where?: Where): Plan {
  const items = staged.length ? [...listItems, ...staged.map((x): GroceryItem => ({ id: x.id, n: x.n, store: x.store, qty: x.qty, cents: x.cents, every: true, out: false, ...(x.unit ? { unit: x.unit } : {}) }))] : listItems; // a staged item plans like a matched one
  const byItem = new Map<string, { l: ReceiptLine; qty: number }[]>();
  const notes: Record<number, string> = {};
  receipt.lines.forEach((l, i) => {
    const c = choices[i];
    if (!c || !c.include || !c.itemId || l.grossCents <= 0) return;
    const item = items.find(x => x.id === c.itemId);
    let qty = l.qty;
    if (item?.unit) {
      // A weighed item takes a weight in its own unit: convert a weighed line, and leave out a line sold by count (its quantity is not a weight).
      if (!l.unit) { notes[i] = `Sold by count on the receipt, but ${item.n} is kept by ${item.unit}. Not applied.`; return; }
      qty = l.unit === item.unit ? l.qty : convertWeight(l.qty, l.unit, item.unit);
    } else if (l.unit) qty = 1; // a weighed line for an item kept by count is one purchase, not a number of packs
    byItem.set(c.itemId, [...(byItem.get(c.itemId) ?? []), { l, qty }]);
  });
  const steps: Step[] = [];
  let itemsCents = 0;
  const repeats: Record<string, Repeat> = {};
  for (const [id, rows] of byItem) {
    const item = items.find(i => i.id === id);
    if (!item) continue;
    const repeat = where && !isStaged(id) ? repeatOf(where.lines[id], receipt.date, where.second?.[id]) : null;
    if (repeat) repeats[id] = repeat;
    if (leftAlone(repeat)) continue;
    const net = rows.reduce((a, r) => a + netOf(r.l), 0);
    if (item.unit) {
      const qty = Math.round(rows.reduce((a, r) => a + r.qty, 0) * 100) / 100;
      if (qty <= 0) continue;
      const cents = Math.round(net / qty);
      steps.push({ kind: 'single', id, qty, cents });
      itemsCents += lineTotal(qty, cents);
      continue;
    }
    const packs = rows.flatMap(r => splitCents(netOf(r.l), Number.isInteger(r.qty) && r.qty >= 1 ? r.qty : 1));
    if (packs.length > MAX_PRICES) { const cents = Math.round(net / packs.length); steps.push({ kind: 'single', id, qty: packs.length, cents }); itemsCents += lineTotal(packs.length, cents); continue; }
    if (packs.every(p => p === packs[0])) steps.push({ kind: 'single', id, qty: packs.length, cents: packs[0]! });
    else steps.push({ kind: 'prices', id, prices: packs });
    itemsCents += packs.reduce((a, p) => a + p, 0);
  }
  const taxOn = taxStore !== null && (receipt.taxCents ?? 0) > 0;
  if (taxOn) steps.push({ kind: 'tax', store: taxStore, cents: receipt.taxCents! });
  const rewards = taxStore !== null && (receipt.rewardsCents ?? 0) > 0 ? receipt.rewardsCents! : 0;
  const coupons = receipt.lines.reduce((a, l) => a + Math.max(0, -netOf(l)), 0);
  const credit = rewards + (taxStore !== null ? coupons : 0); // the printed total already has the coupons off; the items written do not
  const moves = where?.at ? movesFor(steps, items, where.at, where, repeats) : [];
  const receiptKey = taxStore !== null && (taxOn || credit > 0) ? receiptKeyOf(receipt, taxStore, rewards) : undefined;
  return { ...(receiptKey ? { receiptKey } : {}), steps, items: steps.filter(s => s.kind !== 'tax').length, itemsCents, check: checkTotals(receipt), taxStore: taxOn ? taxStore : null, credit, coupons, creditStore: credit > 0 ? taxStore : null, notes, moves, makeUsual: moves.length > 0 && (where?.makeUsual ?? moves.every(m => !m.usual)), untick: [], ...(Object.keys(repeats).length ? { repeats } : {}) };
}

/** The ledger key of a receipt applied at a store: the store, its date, the printed total and the tax. */
const receiptKeyOf = (r: Receipt, store: string, credit: number): string => receiptKey(store, r.date, r.totalCents, r.taxCents, credit);

/** The plan without the receipt's tax and rewards: for a receipt already applied this month, whose money must not be added a second time (the items are written as before, they are idempotent). */
export function withoutReceiptMoney(plan: Plan): Plan {
  const { receiptKey: _k, ...rest } = plan;
  return { ...rest, steps: plan.steps.filter(s => s.kind !== 'tax'), taxStore: null, credit: 0, creditStore: null };
}

/** The items of the plan that are not already bought at `at` this month. An item added from the sheet keeps the store its own form chose; an item with a split of its own (or one on its line) keeps it whatever the store. */
function movesFor(steps: readonly Step[], items: readonly GroceryItem[], at: string, where: Where, repeats: Readonly<Record<string, Repeat>>): Move[] {
  const out: Move[] = [];
  for (const s of steps) {
    if (s.kind === 'tax' || isStaged(s.id)) continue;
    const item = items.find(i => i.id === s.id);
    if (!item) continue;
    const line = repeats[s.id]?.kind === 'add' ? undefined : where.lines[s.id]; // a second purchase starts at the usual store and split, not the old line's
    const from = line?.store ?? item.store;
    if (from.toLowerCase() === at.toLowerCase()) continue;
    const own = !!(item.share || line?.share);
    out.push({ id: s.id, name: item.n, from, usual: item.store, to: at, splitChanges: !own && groupOfStore(where.g, from)?.id !== groupOfStore(where.g, at)?.id });
  }
  return out;
}

/** The sheet's words under the lines: how many items are marked bought at the store, and (when it matters) that moving them changes who shares them. */
export function movesText(moves: readonly Move[]): { summary: string; split: string } {
  if (!moves.length) return { summary: '', split: '' };
  const at = moves[0]!.to, n = moves.length, s = moves.filter(m => m.splitChanges).length;
  return {
    summary: `${n} ${n === 1 ? 'item' : 'items'} will be marked bought at ${at} this month.`,
    split: s ? `Moving ${s === n ? 'these' : `${s} of these`} changes who shares ${s === 1 ? 'it' : 'them'}: the split follows the sharing group for ${at}.` : '',
  };
}

/** One row's note: "Bought at BJ's (usually Aldi)". */
export const moveNote = (m: Move): string => `Bought at ${m.to}${m.usual !== m.to ? ` (usually ${m.usual || 'Anywhere'})` : ''}`;

/** What the Applied notice adds about the move: how many are bought at the store, and the items whose usual store could not change. */
export function movedText(moves: readonly Move[], makeUsual: boolean, refused: readonly string[]): string {
  if (!moves.length) return '';
  const at = moves[0]!.to;
  return ` ${moves.length} marked bought at ${at}${makeUsual ? ` (${at} is now their usual store${refused.length ? ' except ' + refused.join(', ') : ''})` : ''}.`;
}

/** "Total check" in words for the sheet: whether the lines and tax explain the receipt total, and what is left over when they do not. */
export function checkText(c: Check): { ok: boolean; text: string } {
  // The subtotal is the sum of the items alone, so a gap against it names a missing row before tax or rewards can blur it.
  if (c.subtotalDiffCents) {
    const more = c.subtotalDiffCents > 0;
    return { ok: false, text: more ? `Lines do not add up: ${money(c.subtotalDiffCents)} of the receipt subtotal (${money(c.subtotalCents!)}) is not in the lines. A row may be missing or unreadable in the photo. You can still apply.` : `Lines do not add up: the lines are ${money(-c.subtotalDiffCents)} more than the receipt subtotal (${money(c.subtotalCents!)}). A row may have been read twice. You can still apply.` };
  }
  if (c.diffCents === null) return { ok: true, text: 'This receipt shows no total to check against.' };
  if (c.diffCents === 0) return { ok: true, text: 'Total check: lines plus tax match the receipt.' };
  const more = c.diffCents > 0;
  return { ok: false, text: `${money(Math.abs(c.diffCents))} ${more ? 'on the receipt is not in the lines. A line may be missing from the photo.' : 'in the lines is more than the receipt total. A line may have been read twice.'} You can still apply.` };
}

/** The store actions Apply and Undo use. All exist already except `restoreGroceryLine`, which puts back one line exactly as it was. `removeGroceryItem` with `quiet` removes an item Apply created without the usual Removed notice, which would compete with the receipt Undo. */
export interface GroceryApi {
  applyGroceryReceiptMoney?(month: string, key: string, store: string, tax: number, credit: number): boolean;
  undoGroceryReceiptMoney?(month: string, key: string): void;
  removeGroceryItem(id: string, opts?: { quiet?: boolean }): void;
  setGroceryGot(month: string, id: string, on: boolean, at?: string): boolean;
  addGroceryPurchase?(month: string, id: string, at?: string): boolean; // closes the open purchase and ticks a new one, in one write
  markGroceryFromReceipt?(month: string, id: string): void; // the line says a receipt ticked it, so a later receipt does not list it as missing
  setGroceryQty(month: string, id: string, qty: number): void;
  setGroceryCents(month: string, id: string, cents: number | null): void;
  setGroceryPrices(month: string, id: string, prices: number[] | null): void;
  setGroceryTax(month: string, store: string, cents: number | null): void;
  setGroceryCredit?(month: string, store: string, cents: number | null): void;
  restoreGroceryLine(month: string, id: string, line: GroceryLine | null): void;
  updateGroceryItem(id: string, patch: Partial<{ n: string; qty: number; cents: number | null; store: string; aliases: string[] }>): string | null;
  setGroceryLineStore(month: string, id: string, store: string | null): string | null;
  makeGroceryStoreUsual(month: string, id: string): string | null;
  removeGroceryStore?(name: string, opts?: { quiet?: boolean }): string | null;
}
/** `receipt` (brief receipt-tax-adds-up): the ledger key Apply filed the receipt's tax and rewards under; Undo takes that receipt's part back out instead of restoring a number (so `tax` and `credit` are left empty then). */
/** `created`: ids of the items Apply made from staged ones, which Undo removes (left out when there are none). */
/** `names` and `aliases` (brief receipt-rename-memory): each item Apply renamed or gave receipt names, as it was ([] is none); Undo puts them back. */
export interface Snapshot { month: string; addedStore?: string; lines: Record<string, GroceryLine | null>; usual: Record<string, { qty: number; cents: number | null; store?: string }>; tax: { store: string; cents: number | null } | null; receipt?: string; credit?: { store: string; cents: number | null }; created?: string[]; names?: Record<string, string>; aliases?: Record<string, string[]> }

/** What Apply is about to change, so Undo can put it back: each touched line as it is now (null: none), each item's usual count and price, and the store's tax. */
export function takeSnapshot(plan: Plan, month: string, lines: Record<string, GroceryLine>, items: readonly GroceryItem[], tax: Record<string, number> | undefined, created: readonly string[] = [], credit?: Record<string, number>): Snapshot {
  const snap: Snapshot = { month, lines: {}, usual: {}, tax: null, ...(created.length ? { created: [...created] } : {}) };
  for (const s of plan.steps) {
    if (s.kind === 'tax') { if (!plan.receiptKey) snap.tax = { store: s.store, cents: tax?.[s.store] ?? null }; continue; }
    snap.lines[s.id] = lines[s.id] ? structuredClone(lines[s.id]!) : null;
    const it = created.includes(s.id) ? undefined : items.find(i => i.id === s.id); // a created item is removed on Undo, so its usual values need no restoring
    if (it) snap.usual[s.id] = { qty: it.qty, cents: it.cents, ...(plan.makeUsual && plan.moves.some(m => m.id === s.id) ? { store: it.store } : {}) }; // the usual store is put back only when Apply changes it
  }
  if (plan.receiptKey) snap.receipt = plan.receiptKey;
  else if (plan.credit > 0 && plan.creditStore !== null) snap.credit = { store: plan.creditStore, cents: own(credit, plan.creditStore) ?? null }; // the store's credit as it was: set, changed or none
  for (const id of plan.untick) if (!(id in snap.lines)) snap.lines[id] = lines[id] ? structuredClone(lines[id]!) : null; // an unticked line is put back exactly as it was
  return snap;
}

/** Runs the plan: each item is ticked bought for the month, marked bought at the receipt's store when it is not there already, then gets its count and price (or its packs' prices), and the store's tax is set. With `makeUsual` the receipt's store also becomes the item's usual one; an item that action refuses (the name is already there) is named in `out.refused` and stays bought at the store for the month only. Returns how many items were written. */
export function applyPlan(plan: Plan, month: string, api: GroceryApi, out?: { refused: string[]; unticked?: number; moneyFiled?: boolean }, at?: string): number { // `at`: the receipt's date, the stamp of what it buys
  let done = 0;
  for (const s of plan.steps) {
    if (s.kind === 'tax') { if (!plan.receiptKey || !api.applyGroceryReceiptMoney) api.setGroceryTax(month, s.store, s.cents); continue; } // with a ledger the money is filed once, after the items
    const ticked = plan.repeats?.[s.id]?.kind === 'add' ? api.addGroceryPurchase?.(month, s.id, at) : api.setGroceryGot(month, s.id, true, at);
    if (!ticked) continue; // false: nothing changed (sync still loading)
    api.markGroceryFromReceipt?.(month, s.id);
    const move = plan.moves.find(m => m.id === s.id);
    if (move) api.setGroceryLineStore(month, s.id, move.to);
    if (s.kind === 'single') { api.setGroceryQty(month, s.id, s.qty); api.setGroceryCents(month, s.id, s.cents); } else api.setGroceryPrices(month, s.id, s.prices);
    if (move && plan.makeUsual) { const err = api.makeGroceryStoreUsual(month, s.id); if (err) out?.refused.push(`${move.name} (${err})`); }
    done++;
  }
  if (plan.receiptKey && api.applyGroceryReceiptMoney) {
    const tax = plan.steps.find((x): x is Extract<Step, { kind: 'tax' }> => x.kind === 'tax');
    const store = tax?.store ?? plan.creditStore;
    if (store) { const filed = api.applyGroceryReceiptMoney(month, plan.receiptKey, store, tax?.cents ?? 0, plan.credit); if (out) out.moneyFiled = filed; } // adds to what the store already has this month; false when the key was already filed (a sync landed first), so Undo must not take it back
  } else if (plan.credit > 0 && plan.creditStore !== null) api.setGroceryCredit?.(month, plan.creditStore, plan.credit);
  for (const id of plan.untick) if (api.setGroceryGot(month, id, false) && out) out.unticked = (out.unticked ?? 0) + 1; // after the items: a ticked item the receipt does not show, unticked by choice
  return done;
}

export function restoreSnapshot(snap: Snapshot, api: GroceryApi): void {
  for (const [id, n] of Object.entries(snap.names ?? {})) api.updateGroceryItem(id, { n });
  for (const [id, aliases] of Object.entries(snap.aliases ?? {})) api.updateGroceryItem(id, { aliases });
  // An item's usual store goes back before its line: changing a usual store pins the item's bought lines to the store they were counted at, and a line put back first
  // (one ticked before the receipt) would be pinned to the receipt's store. Restored after, the line is simply put back as it was.
  for (const [id, u] of Object.entries(snap.usual)) if (u.store !== undefined) api.updateGroceryItem(id, u);
  for (const [id, line] of Object.entries(snap.lines)) api.restoreGroceryLine(snap.month, id, line);
  for (const [id, u] of Object.entries(snap.usual)) if (u.store === undefined) api.updateGroceryItem(id, u);
  if (snap.receipt) api.undoGroceryReceiptMoney?.(snap.month, snap.receipt);
  if (snap.tax) api.setGroceryTax(snap.month, snap.tax.store, snap.tax.cents);
  if (snap.credit) api.setGroceryCredit?.(snap.month, snap.credit.store, snap.credit.cents);
  for (const id of snap.created ?? []) api.removeGroceryItem(id, { quiet: true }); // after its line is gone
  if (snap.addedStore) api.removeGroceryStore?.(snap.addedStore, { quiet: true }); // last: a store the receipt added (brief receipt-add-store); refused when something else names it, so it stays
}

/* ---------- Add to list (brief receipt-add-item) ---------- */
/** A receipt's capitals tidied for a name: "ZEVIA SODA 12PK" becomes "Zevia soda 12pk"; spaces collapsed, at most 80 characters. */
export function tidyName(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ').slice(0, 80).toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** The form's starting values for a receipt line: a tidied name, the receipt's store (or `pickedStore`) when it is on the list else Anywhere (''), the count and the net price per unit (so a discount is counted); a weighed line gives its weight and unit. */
export function proposeItem(line: ReceiptLine, receiptStore: string | undefined, stores: readonly string[], pickedStore = ''): ItemDraft {
  const qty = line.qty > 0 ? line.qty : 1;
  const net = netOf(line);
  const n = tidyName(line.text);
  return { n, store: matchStore(receiptStore, stores) ?? pickedStore, qty: String(qty), price: net > 0 ? centsText(Math.round(net / qty)) : '', unit: line.unit ?? '', follow: true, raw: line.text, ...(looksNonFood(n) ? { nonFood: true } : {}) };
}

/** The draft as a staged item, or the plain message for what is wrong (the same words the Edit form uses). Nothing is written. */
export function stageDraft(d: ItemDraft, listItems: readonly GroceryItem[], staged: readonly Staged[], id: string): { ok: true; item: Staged } | { ok: false; error: string } {
  const n = d.n.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!n) return { ok: false, error: 'Give the item a name.' };
  const qty = d.qty.trim() === '' ? 1 : cleanQty(d.qty);
  if (qty == null || qty <= 0) return { ok: false, error: 'The count must be a number from 0.01 to 999.' };
  const priceText = d.price.trim();
  const cents = priceText === '' ? null : parseDollars(priceText);
  if (priceText !== '' && cents == null) return { ok: false, error: 'The price must be dollars, like 3.49.' };
  const store = d.store.trim().replace(/\s+/g, ' ').slice(0, 40);
  if (listItems.length + staged.length >= MAX_ITEMS) return { ok: false, error: `The list is full (${MAX_ITEMS} items).` };
  const same = (x: { n: string; store: string }) => x.n.toLowerCase() === n.toLowerCase() && x.store.toLowerCase() === store.toLowerCase();
  if (listItems.some(same) || staged.some(same)) return { ok: false, error: 'That item is already in this store’s list. Pick it in the list instead.' };
  return { ok: true, item: { id, n, store, qty, cents, ...(d.unit ? { unit: d.unit } : {}), ...(d.nonFood ? { nonFood: true as const } : {}), ...(d.raw && tidyName(d.raw).toLowerCase() === n.toLowerCase() ? { madeTidy: true as const } : {}) } };
}

/** What `createStaged` needs from the store: the add action and a fresh read of the list (the new id is found by comparing before and after, since the action returns only an error text). */
export interface CreateApi { addGroceryItem(d: GroceryForm): string | null; items(): readonly GroceryItem[] }
export interface Created { ids: Record<string, string>; created: Staged[]; refused: string[] }

/** Creates each staged item the plan uses, once. A refusal (the name is there already, the list is full) is named and the rest go on. */
export function createStaged(plan: Plan, staged: readonly Staged[], api: CreateApi): Created {
  const used = new Set(plan.steps.flatMap(s => (s.kind === 'tax' ? [] : [s.id])));
  const out: Created = { ids: {}, created: [], refused: [] };
  for (const st of staged) {
    if (!used.has(st.id)) continue;
    const before = new Set(api.items().map(i => i.id));
    const err = api.addGroceryItem({ n: st.n, store: st.store, qty: String(st.qty), price: centsText(st.cents), every: true, unit: st.unit ?? '', ...(st.nonFood ? { nonFood: true } : {}), ...(st.madeTidy ? { tidy: true } : {}) });
    const made = err === null ? api.items().find(i => !before.has(i.id) && i.n.toLowerCase() === st.n.toLowerCase() && i.store.toLowerCase() === st.store.toLowerCase()) : undefined; // new, and the one just added (not a synced arrival)
    if (!made) { out.refused.push(`${st.n} (${err ?? 'it was not saved'})`); continue; }
    out.ids[st.id] = made.id; out.created.push(st);
  }
  return out;
}

/** The plan with each staged id swapped for the id of the item that was made; a step whose item could not be made is dropped. */
export function remapPlan(plan: Plan, ids: Record<string, string>): Plan {
  const steps = plan.steps.flatMap((s): Step[] => {
    if (s.kind === 'tax' || !isStaged(s.id)) return [s];
    const id = ids[s.id];
    return id ? [{ ...s, id }] : [];
  });
  const itemsCents = steps.reduce((a, s) => a + (s.kind === 'single' ? lineTotal(s.qty, s.cents) : s.kind === 'prices' ? s.prices.reduce((x, y) => x + y, 0) : 0), 0);
  return { ...plan, steps, items: steps.filter(s => s.kind !== 'tax').length, itemsCents };
}

/** "Added Zevia soda 12pk to BJ's." for the Undo notice, and what could not be added. */
export function addedText(created: readonly Pick<Staged, 'n' | 'store'>[], refused: readonly string[]): string {
  const added = created.length ? ` Added ${created.map(c => `${c.n} to ${c.store || 'Anywhere'}`).join(' and ')}.` : '';
  return `${added}${refused.length ? ` Could not add: ${refused.join(', ')}.` : ''}`;
}
