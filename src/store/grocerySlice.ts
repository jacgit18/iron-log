import { findByAlias, withoutAlias } from '../lib/groceryAliases.js';
import { closeOpen, stampNow } from '../lib/groceryPurchases.js';
import * as settle from '../lib/grocerySettle.js';
import { ME as SELF } from '../lib/grocerySplit.js';
import { LS } from '../lib/storage.js';
import {
  MAX_GROUPS, MAX_ITEMS, MAX_NOTE, MAX_PEOPLE, MAX_PERSON, MAX_STORES, MONTH_RE, RESERVED_STORE, UNITS, carryOver, cleanCents, cleanPrices, cleanQty, emptyMonth, isReservedName, lineOf, mergeGrocery, monthEmpty, monthKey, newGroceryId, newShareId, normGrocery, normGroceryData, onList, own, parseDollars, storeFor, untickBlock, usedOneTime
} from '../lib/grocery.js';
import { addReceiptMoney, removeReceiptMoney } from '../lib/groceryLedger.js';
import { MAX_RCPT_KEY, MAX_STORE, cleanAliases, cleanShare } from '../shared/grocery.js';
import { ymd } from '../shared/dates.js';
import { validGroceryBudget } from '../shared/validate.js';
import { storeStatus } from '../lib/grocerySettle.js';
import type { Grocery, GroceryData, GroceryItem, GroceryLine, GroceryMonth, GroceryShare } from '../types.ts';
import type { GroceryEstimate, GrocerySlice, StoreGet, StoreSet } from './types.ts';
import { activePeople, knownPeople, partiesFor } from '../lib/grocerySettle.js';
import { ME } from '../lib/grocerySplit.js';

// The grocery list is the account's, like the rest of the data (ADR 039, replacing ADR 019's device-only list): it is saved through the
// same path as every other document (saveDoc / removeDoc), so with syncing on it goes to the server (grocery/main as list rows,
// grocery/YYYY-MM as one row per month) and with syncing off it stays in this browser's storage, as everything does then.
// It is in the data file and the backups.
const MAIN = 'grocery/main';
const monthPath = (key: string) => 'grocery/' + key;

/** The line with its open purchase closed, frozen as it reads now: its count and price, the store it was counted at and who shared it. Null at MAX_BUYS. */
function closeLine(g: Grocery, it: GroceryItem, m: GroceryMonth, raw: GroceryLine): GroceryLine | null {
  const store = storeFor(g, it, m);
  const parties = settle.partiesFor(g, store === it.store ? it : { ...it, store }, raw);
  const share: GroceryShare = { with: parties.filter(p => p !== SELF), ...(parties.includes(SELF) ? {} : { notMine: true as const }) };
  return closeOpen(raw, { qty: raw.qty ?? it.qty, cents: raw.cents ?? (raw.unpriced ? null : it.cents), store, share });
}

/** The grocery list this browser holds in its own storage: the whole list with syncing off, and the copy from before the list synced
 *  (ADR 019) with it on. Null when there is none. */
export function deviceGrocery(): GroceryData | null {
  const months: Record<string, GroceryMonth> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('ironlog:grocery/')) continue;
      const key = k.slice('ironlog:grocery/'.length);
      if (MONTH_RE.test(key)) months[key] = LS.get(monthPath(key));
    }
  } catch { /* storage unavailable: nothing here */ }
  return normGroceryData({ ...(LS.get(MAIN) || {}), months });
}

// `flag` (the save-status helper) is not needed here: the save queue says when storage is full or a write was refused.
export const grocerySlice = (set: StoreSet, get: StoreGet): GrocerySlice => {
  const saveMain = (g: Grocery) => get().saveDoc(MAIN, g);
  const saveMonth = (key: string, m: GroceryMonth) => {
    if (monthEmpty(m)) get().removeDoc(monthPath(key)); // an untouched month is the fresh list: nothing to keep
    else get().saveDoc(monthPath(key), m);
  };
  // A store typed in another case ("aldi") is the store you already have ("Aldi"), as addGroceryStore treats it.
  const sameStore = (g: Grocery, store: string) => [...g.stores, ...(g.retired ?? [])].find(x => x.toLowerCase() === store.toLowerCase()) ?? store;
  // Makes a store live: a retired one of that name comes back (its past months read the same), a new one is added. Returns an error when the list is full.
  const ensureStore = (g: Grocery, store: string): string | null => {
    if (!store || g.stores.includes(store)) return null;
    if (g.stores.length >= MAX_STORES) return `Too many stores (${MAX_STORES}).`;
    g.stores.push(store);
    if (g.retired?.includes(store)) { g.retired = g.retired.filter(x => x !== store); if (!g.retired.length) delete g.retired; }
    return null;
  };
  // Whether any past month still leans on a store: a bought line pinned to it, its tax, or who paid there.
  // A settled mark (`store\npayer\nperson`, paidKey) names it too: dropping the store would orphan the mark and the card it belongs to (N-17b).
  const historyUses = (name: string) => Object.values(get().groceryMonths).some(m => Object.values(m.lines).some(l => l.got && l.store === name) || own(m.tax, name) !== undefined || own(m.credit, name) !== undefined || own(m.payer, name) !== undefined || Object.values(m.rcpts ?? {}).some(e => e.store === name) || Object.keys(m.paid ?? {}).some(k => k.split('\n')[0] === name));
  const mutateCatalogue = (fn: (g: Grocery) => string | null): string | null => {
    if (get().blocked()) return 'Still loading your data…';
    const g = structuredClone(get().grocery);
    const err = fn(g);
    if (err) return err;
    set({ grocery: g }); saveMain(g); return null;
  };
  // "Still have it" (brief grocery-still-have) writes its one field itself: updateGroceryItem would refuse an item whose name a twin shares (two devices can make one).
  const setKeptAt = (id: string, day: string | undefined) => mutateCatalogue(g => {
    const it = g.items.find(i => i.id === id);
    if (!it) return 'That item is gone.';
    if (day) it.keptAt = day; else delete it.keptAt;
    return null;
  });
  const mutateMonth = (key: string, fn: (m: GroceryMonth) => void) => {
    if (!MONTH_RE.test(key) || get().blocked()) return;
    const m = structuredClone(get().groceryMonths[key] || emptyMonth());
    fn(m);
    const months = { ...get().groceryMonths };
    if (monthEmpty(m)) delete months[key]; else months[key] = m;
    set({ groceryMonths: months }); saveMonth(key, m);
  };

  // Before the people or the groups change, every bought line of an earlier month that has no split of its own is pinned to the split it was counted with
  // (the item's, else the store group's people, else just you), so adding or removing a person, or changing which group a store splits with, never rewrites
  // a month already bought (code audit M-05, and G-2 of the overnight audit). The month being lived in is left to follow the change.
  const pinPastParties = () => {
    const g = get().grocery; if (!g.groups?.length) return;
    const now = monthKey(new Date());
    Object.entries(get().groceryMonths).forEach(([key, m]) => {
      if (key >= now) return;
      const pins: Record<string, GroceryShare> = {};
      Object.entries(m.lines).forEach(([id, raw]) => {
        const item = g.items.find(i => i.id === id);
        if (!raw.got || raw.share || !item) return; // a removed item's line is pinned when it is removed
        const at = storeFor(g, item, m);
        pins[id] = shareOf(partiesFor(g, at === item.store ? item : { ...item, store: at }, raw));
      });
      if (Object.keys(pins).length) mutateMonth(key, mm => { Object.entries(pins).forEach(([id, share]) => { mm.lines[id] = { ...mm.lines[id], share }; }); });
    });
  };

  // Before a person's `covered` flag flips, each earlier month pins what it showed: a row of theirs with no settled mark of its own gets one for the state it is in
  // now (paid at its cents, or false for not paid), because an unmarked row follows `covered` (storeStatus `usual`) and a later toggle would otherwise settle or
  // reopen a month already lived (N-16). No new month key: the pin is an ordinary settled mark, which the cleaner and the merge already carry. This month follows the flag.
  const pinPastCovered = (personId: string) => {
    const g = get().grocery; const now = monthKey(new Date());
    Object.entries(get().groceryMonths).forEach(([key, m]) => {
      if (key >= now) return;
      const purchases = settle.purchasesOf(g, m); const marks: Record<string, number | false> = {};
      settle.storesBought(g, purchases).forEach(store => {
        settle.storeStatus(g, m, store, purchases).rows.forEach(r => {
          if (r.id !== personId || r.kind === 'youOwe' || own(m.paid, r.key) !== undefined) return;
          marks[r.key] = r.paid ? r.cents : false;
        });
      });
      if (Object.keys(marks).length) mutateMonth(key, mm => { mm.paid = { ...(mm.paid ?? {}), ...marks }; });
    });
  };

  // A split as the parties it came to (you included unless it was for others only): the form a line keeps when it is pinned.
  const shareOf = (parties: string[]): GroceryShare => ({ with: parties.filter(p => p !== ME), ...(parties.includes(ME) ? {} : { notMine: true as const }) });

  // Before an item's usual split changes to `next`, a month earlier than `before` (the month being edited, so a bought line this month is
  // pinned when next month's split is set) whose bought line that has no split of its own gets the one it was counted
  // with (the old usual, else the store's group), so changing the usual only moves things on from this month and never rewrites what was paid.
  const pinPastShares = (id: string, next: GroceryShare | null, before: string) => {
    const g = get().grocery; const item = g.items.find(i => i.id === id);
    if (!item || JSON.stringify(item.share ?? null) === JSON.stringify(next)) return;
    Object.entries(get().groceryMonths).forEach(([key, m]) => {
      const raw = m.lines[id];
      if (key >= before || !raw?.got || raw.share) return;
      const at = storeFor(g, item, m); // what it was counted with: people who are gone are not in the usual split or the store's group
      const live = (id: string) => activePeople(g).has(id) || !knownPeople(g).has(id); // a person who is gone is left out; an id that names nobody is kept as it is
      const pin = item.share ? { ...item.share, with: item.share.with.filter(live) } : shareOf(partiesFor(g, at === item.store ? item : { ...item, store: at }, raw));
      mutateMonth(key, mm => { mm.lines[id] = { ...mm.lines[id], share: pin }; });
    });
  };

  // Before an item's usual store changes, every bought line of it that has no store of its own is pinned to the store it was bought at (the old usual),
  // so its bill, its store's tax, who paid and the group's split stay as they were; the new store applies to what is bought from now on (code audit M-02).
  const pinPastStores = (id: string, was: string) => {
    Object.entries(get().groceryMonths).forEach(([key, m]) => {
      const raw = m.lines[id];
      if (!raw?.got || raw.store !== undefined) return;
      mutateMonth(key, mm => { mm.lines[id] = { ...mm.lines[id], store: was }; });
    });
  };

  // An item that is removed leaves its bought lines in their months as purchases (only the line's own price and count remain). Each is pinned to the store it
  // was bought at and the split it was counted with (read through partiesFor, so people who are gone are left out as they were), so its bill, its store's tax and
  // who shares it stay as they were (code audit M-04). The pins stay if the removal is undone: they are the split and store it was bought with.
  const pinRemoved = (item: GroceryItem) => {
    const g = get().grocery;
    Object.entries(get().groceryMonths).forEach(([key, m]) => {
      const raw = m.lines[item.id];
      if (!raw?.got) return;
      const at = storeFor(g, item, m);
      const valid = raw.store !== undefined && (raw.store === '' || g.stores.includes(raw.store)); // a month store that no longer exists reads as the item's usual store, so it is pinned too
      const store = !valid; const share = !raw.share;
      if (!store && !share) return;
      const parties = settle.partiesFor(g, at === item.store ? item : { ...item, store: at }, raw); // no group and no split of its own pins "just you", so a group made later does not reach back
      const usual: GroceryShare = { with: parties.filter(p => p !== SELF), ...(parties.includes(SELF) ? {} : { notMine: true as const }) };
      mutateMonth(key, mm => { const l = { ...mm.lines[item.id] }; if (store) l.store = at; if (share) l.share = usual; mm.lines[item.id] = l; });
    });
  };

  return {
    grocery: normGrocery(null),
    groceryMonths: {},

    // Syncing off: the list is this browser's storage, read at startup.
    loadGrocery() {
      const d = deviceGrocery();
      const { months = {}, ...g } = d ?? { ...normGrocery(null), months: {} };
      set(state => ({ grocery: g, groceryMonths: months, ready: { ...state.ready, groc: true, grocMonths: true } }));
    },

    // An import replaces the list. The file's data is written first; the old months go only if every write went through, so a full storage loses nothing.
    // `deferRemoves` (inside a transact, where the writes are only held and `unsaved` is not up to date yet): the old months are
    // not touched; their paths come back for the caller to remove once the new ones are committed and known to be stored.
    setGrocery(data, deferRemoves) {
      const inc = normGroceryData(data) || { ...normGrocery(null), months: {} };
      const { months, ...clean } = inc;
      const old = Object.keys(get().groceryMonths);
      set({ grocery: clean, groceryMonths: months });
      saveMain(clean); Object.entries(months).forEach(([k, m]) => saveMonth(k, m));
      if (deferRemoves) return old.filter(k => !months[k]).map(monthPath);
      const failed = new Set(get().unsaved);
      if (![MAIN, ...Object.keys(months).map(monthPath)].some(p => failed.has(p))) old.forEach(k => { if (!months[k]) get().removeDoc(monthPath(k)); });
      return [];
    },

    // "Add to my data", and the one-time upload of this device's list into the account (useAppStore adoptDeviceGrocery): what is
    // here stays, and only what is missing is added, matched by name and store, so nothing is lost or doubled.
    addGrocery(data) {
      const inc = normGroceryData(data);
      if (!inc || get().blocked()) return;
      const r = mergeGrocery(get().grocery, get().groceryMonths, inc);
      if (!r.changed) return;
      const before = get().grocery; const beforeMonths = get().groceryMonths;
      set({ grocery: r.grocery, groceryMonths: r.months });
      if (JSON.stringify(r.grocery) !== JSON.stringify(before)) saveMain(r.grocery);
      Object.entries(r.months).forEach(([k, m]) => { if (JSON.stringify(m) !== JSON.stringify(beforeMonths[k])) saveMonth(k, m); });
    },

    addGroceryItem(d) {
      const n = d.n.trim().replace(/\s+/g, ' ').slice(0, 80);
      if (!n) return 'Give the item a name.';
      const qty = d.qty.trim() === '' ? 1 : cleanQty(d.qty);
      if (qty == null || qty <= 0) return 'The count must be a number from 0.01 to 999.';
      const priceText = d.price.trim();
      const cents = priceText === '' ? null : parseDollars(priceText);
      if (priceText !== '' && cents == null) return 'The price must be dollars, like 3.49.';
      const typedStore = d.store.trim().replace(/\s+/g, ' ').slice(0, 40);
      if (isReservedName(typedStore)) return RESERVED_STORE;
      const note = (d.note ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_NOTE);
      const unit = UNITS.find(u => u === d.unit);
      const made: { it?: GroceryItem } = {};
      const err = mutateCatalogue(g => {
        const store = sameStore(g, typedStore);
        if (g.items.length >= MAX_ITEMS) return `The list is full (${MAX_ITEMS} items).`;
        const used = usedOneTime(g, get().groceryMonths); // a used one-time item is out of the list, so it does not block the same name
        if (g.items.some(i => !used.has(i.id) && i.n.toLowerCase() === n.toLowerCase() && i.store === store)) return 'That item is already in this store’s list.';
        const full = ensureStore(g, store); if (full) return full;
        const item: GroceryItem = { id: newGroceryId(g.items, n, Object.values(get().groceryMonths).flatMap(m => Object.keys(m.lines))), n, store, qty, cents, every: !d.oneTime, out: !!d.oneTime, ...(d.oneTime ? { oneTime: monthKey(new Date()) } : {}), ...(d.nonFood ? { nonFood: true as const } : {}), ...(d.tidy ? { tidy: 'receipt' as const } : {}), ...(note ? { note } : {}), ...(unit ? { unit } : {}) };
        g.items.unshift(item); made.it = item;
        return null;
      });
      if (!err && made.it) get().foodForNewItem(made.it); // brief groceries-make-foods: every add path (Inventory, receipt line) ends here; the Food never blocks the add
      return err;
    },

    updateGroceryItem(id, patch) {
      const was = get().grocery.items.find(i => i.id === id)?.store;
      const wasName = get().grocery.items.find(i => i.id === id)?.n;
      const err = mutateCatalogue(g => {
        const it = g.items.find(i => i.id === id);
        if (!it) return 'That item is gone.';
        if (patch.n !== undefined) {
          const n = patch.n.trim().replace(/\s+/g, ' ').slice(0, 80);
          if (!n) return 'Give the item a name.';
          it.n = n;
        }
        if (patch.store !== undefined) {
          const typed = patch.store.trim().replace(/\s+/g, ' ').slice(0, 40);
          if (isReservedName(typed)) return RESERVED_STORE;
          const store = sameStore(g, typed);
          const full = ensureStore(g, store); if (full) return full;
          it.store = store;
        }
        if (patch.qty !== undefined) { const q = cleanQty(patch.qty); if (q == null || q <= 0) return 'The count must be a number from 0.01 to 999.'; it.qty = q; }
        if (patch.cents !== undefined) { if (patch.cents !== null && cleanCents(patch.cents) == null) return 'That price is not valid.'; it.cents = patch.cents; }
        if (patch.note !== undefined) { const note = patch.note.trim().replace(/\s+/g, ' ').slice(0, MAX_NOTE); if (note) it.note = note; else delete it.note; }
        if (patch.unit !== undefined) { const unit = UNITS.find(u => u === patch.unit); if (unit) it.unit = unit; else delete it.unit; }
        if (patch.aliases !== undefined) { const a = cleanAliases(patch.aliases); if (a) it.aliases = a; else delete it.aliases; } // receipt names (brief receipt-rename-memory); an empty list clears them
        if (patch.oneTime !== undefined) { if (patch.oneTime) it.oneTime = monthKey(new Date()); else delete it.oneTime; } // the Edit row's One-time item box
        if (patch.nonFood !== undefined) { if (patch.nonFood) it.nonFood = true; else delete it.nonFood; } // the Edit row's Not a food box (brief grocery-not-food)
        if (patch.tidy !== undefined) { if (patch.tidy) it.tidy = 'receipt'; else delete it.tidy; } // the Tidy names marker (brief receipt-tidy-names)
        else if (patch.n !== undefined && wasName !== undefined && it.n !== wasName) delete it.tidy; // a name the person set is confirmed
        if (patch.every !== undefined) { it.every = patch.every; if (it.every) it.out = false; }
        const used = usedOneTime(g, get().groceryMonths);
        if (g.items.some(i => i !== it && !used.has(i.id) && i.n.toLowerCase() === it.n.toLowerCase() && i.store === it.store)) return 'That item is already in this store’s list.';
        // A renamed item keeps its Food's name (brief groceries-make-foods); the old name becomes a receipt name so receipts and matching still find it.
        if (wasName && wasName.toLowerCase() !== it.n.toLowerCase() && get().recipes.some(r => r.cat === 'ready' && r.home === id) && !findByAlias(g.items.filter(x => x !== it), wasName)) { const a = cleanAliases([...(it.aliases ?? []), wasName]); if (a) it.aliases = a; }
        return null;
      });
      if (!err && patch.store !== undefined && was !== undefined && get().grocery.items.find(i => i.id === id)?.store !== was) pinPastStores(id, was);
      return err;
    },

    flagNotFood(ids) {
      const want = new Set(ids);
      if (!want.size) return;
      mutateCatalogue(g => { for (const it of g.items) if (want.has(it.id)) it.nonFood = true; return null; });
    },

    // Undo puts it back in its place (its ticks in each month were never removed), and its store if that went meanwhile.
    removeGroceryItem(id, opts) {
      const i = get().grocery.items.findIndex(x => x.id === id); if (i < 0) return;
      const it = get().grocery.items[i];
      pinRemoved(it);
      if (mutateCatalogue(g => { g.items = g.items.filter(x => x.id !== id); return null; }) !== null) return;
      const unpinned = get().foodOfRemovedItem(it, !!opts?.quiet); // quiet is an Undo of an add: it takes back an untouched Food; a delete keeps the Food and clears its pin (brief groceries-make-foods)
      if (opts?.quiet) return; // the receipt Undo removes what Apply made and has its own notice
      get().noteRemoved('grocery', it.n, () => {
        const back = mutateCatalogue(g => {
          if (g.items.some(x => x.id === id)) return 'back';
          if (it.store) ensureStore(g, it.store);
          g.items.splice(Math.min(i, g.items.length), 0, it); return null;
        }) === null;
        if (back) get().repinFoods(unpinned, id);
        return back;
      });
    },

    // Forget a receipt name (brief receipt-rename-memory): the text goes off the item and Undo puts the item's names back as they were (unless it changed meanwhile).
    forgetGroceryAlias(id, text) {
      const it = get().grocery.items.find(x => x.id === id);
      const before = it?.aliases;
      if (!it || !before) return;
      const left = withoutAlias(before, text);
      if (left.length === before.length || mutateCatalogue(g => { const x = g.items.find(y => y.id === id); if (!x) return 'gone'; if (left.length) x.aliases = left; else delete x.aliases; return null; }) !== null) return;
      get().noteRemoved('grocery', `the receipt name “${text}” from ${it.n}`, () => mutateCatalogue(g => {
        const x = g.items.find(y => y.id === id);
        if (!x) return 'gone';
        const now = x.aliases ?? [];
        if (now.length !== left.length || now.some((a, i) => a !== left[i])) return 'changed'; // the item's names moved on: put nothing back over them
        const other = findByAlias(g.items, text);
        if (other && other.id !== id) return 'taken'; // another item saved this text meanwhile: one text, one item
        x.aliases = before;
        return null;
      }) === null);
    },

    // Looks fine (brief receipt-tidy-names): the marker comes off the items that still have it, read as they are now (a name changed on another device already cleared it).
    confirmGroceryTidy(ids) {
      const want = new Set(ids);
      if (!get().grocery.items.some(i => want.has(i.id) && i.tidy)) return;
      mutateCatalogue(g => { for (const it of g.items) if (want.has(it.id)) delete it.tidy; return null; });
    },

    // Tidy names (brief receipt-tidy-names): renames each item through updateGroceryItem (its rules, its refusals) and the Food made for it while that Food is untouched,
    // then offers one Undo for all of it. A refused row stops only itself; Undo puts back what still holds the new name.
    tidyGroceryNames(renames) {
      const done: string[] = []; const refused: { id: string; reason: string }[] = [];
      const was: { id: string; from: string; to: string; aliases: string[]; marked: boolean; food?: string }[] = [];
      let skipped = 0, back = 0; // rows Undo could not put back (the old name is taken, or the item changed meanwhile)
      for (const { id, n } of renames) {
        const it = get().grocery.items.find(i => i.id === id);
        if (!it) { refused.push({ id, reason: 'That item is gone.' }); continue; }
        const food = get().recipes.find(r => r.cat === 'ready' && r.home === id && r.fromGroc && r.n.toLowerCase() === it.n.toLowerCase())?.id;
        const from = it.n, aliases = [...(it.aliases ?? [])];
        const err = get().updateGroceryItem(id, { n });
        if (err) { refused.push({ id, reason: err }); continue; }
        const to = get().grocery.items.find(i => i.id === id)?.n ?? n;
        const renamed = food && get().renameMadeFood(food, from, to) ? food : undefined;
        was.push({ id, from, to, aliases, marked: !!it.tidy, ...(renamed ? { food: renamed } : {}) });
        done.push(id);
      }
      const foods = was.filter(w => w.food).length;
      if (was.length) {
        get().noteRemoved('grocerytidy', `${was.length} ${was.length === 1 ? 'item' : 'items'}`, () => {
          back = 0; skipped = 0;
          for (const w of was) {
            const cur = get().grocery.items.find(i => i.id === w.id);
            if (!cur || cur.n !== w.to) { skipped++; continue; } // gone, or renamed again meanwhile: leave it
            if (get().updateGroceryItem(w.id, { n: w.from }) !== null) { skipped++; continue; }
            if (w.marked) get().updateGroceryItem(w.id, { tidy: true });
            get().updateGroceryItem(w.id, { aliases: w.aliases }); // after the name, so the rename's own receipt-name note is taken off again
            if (w.food) get().renameMadeFood(w.food, w.to, w.from);
            back++;
          }
          return back > 0;
        }, { verb: 'Renamed', undone: () => (skipped ? `${back} ${back === 1 ? 'name' : 'names'} put back, ${skipped} left as they are now (renamed or taken since)` : 'Names put back') });
      }
      return { done, refused, foods };
    },

    addGroceryStore(name) {
      const store = name.trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!store) return 'Give the store a name.';
      if (isReservedName(store)) return RESERVED_STORE;
      return mutateCatalogue(g => {
        if (g.stores.some(s => s.toLowerCase() === store.toLowerCase())) return 'You already have that store.';
        return ensureStore(g, sameStore(g, store)); // a retired store of that name comes back with its history
      });
    },

    removeGroceryStore(name, opts) {
      pinPastParties(); // the store leaves its group below: past months keep the split they were counted with
      const i = get().grocery.stores.indexOf(name);
      const retire = i >= 0 && historyUses(name);
      const held = (get().grocery.groups ?? []).filter(x => x.stores.includes(name)).map(x => x.id); // the group it defaulted to, for Undo
      const err = mutateCatalogue(g => {
        if (g.items.some(it => it.store === name)) return 'Move or remove this store’s items first.';
        g.stores = g.stores.filter(s => s !== name);
        if (retire) g.retired = [...(g.retired ?? []).filter(x => x !== name && historyUses(x)), name].slice(-MAX_STORES); // past months still name it: hidden, not forgotten; retired names no month names any more are dropped, which keeps the list from filling
        g.groups?.forEach(x => { x.stores = x.stores.filter(s => s !== name); });
        return null;
      });
      if (!err && i >= 0 && !opts?.quiet) {
        get().noteRemoved('grocerystores', name, () => mutateCatalogue(g => {
          if (g.stores.includes(name)) return 'back';
          if (g.stores.length >= MAX_STORES) return 'full';
          g.stores.splice(Math.min(i, g.stores.length), 0, name);
          if (g.retired?.includes(name)) { g.retired = g.retired.filter(x => x !== name); if (!g.retired.length) delete g.retired; }
          held.forEach(id => { const x = g.groups?.find(y => y.id === id); if (x && !g.groups!.some(y => y.stores.includes(name))) x.stores.push(name); }); // back in its group, if that still exists and no other group took it
          return null;
        }) === null);
      }
      return err;
    },

    setGroceryOut(id, out) {
      const it = get().grocery.items.find(i => i.id === id);
      if (!it || it.every || it.out === out) return;
      mutateCatalogue(g => { const x = g.items.find(i => i.id === id); if (x) x.out = out; return null; });
    },

    // Ticking records the count and price paid, so a later change to the catalogue does not rewrite that month. Bought means you have it,
    // so a "have" tick is dropped; unticking puts it back on the list. Each month keeps its own ticks (ADR 054).
    setGroceryBudget(cents) {
      if (get().blocked() || (cents != null && !validGroceryBudget(cents))) return false;
      return get().mutateCfg(c => { if (cents == null) delete c.groceryBudget; else c.groceryBudget = cents; });
    },
    setGroceryGot(month, id, on, at) {
      const it = get().grocery.items.find(i => i.id === id);
      if (!it || !MONTH_RE.test(month) || get().blocked()) return false; // false: nothing changed (sync is loading), so the screen shows no Undo for it
      if (!on && untickBlock(get().grocery, get().groceryMonths, month, id)) return false; // it would come back beside an item with the same name; the screen says why before it gets here
      mutateMonth(month, m => {
        const l = { ...(m.lines[id] || {}) };
        if (on) {
          delete l.have; l.got = true; l.at = at ?? l.at ?? stampNow(); // when it was bought: a receipt gives its own date
          if (!l.prices) {
            l.qty = l.qty ?? it.qty; if (l.cents == null && it.cents != null) l.cents = it.cents;
            if (l.cents == null) l.unpriced = true; else delete l.unpriced; // bought with no price: a price the item gets later must not price this month
          }
        } else { delete l.got; delete l.unpriced; delete l.rc; delete l.at; } // an undo takes back the open purchase only; the ones Ran out closed stay
        if (Object.keys(l).length) m.lines[id] = l; else delete m.lines[id];
      });
      return true;
    },

    // A later receipt for an item already bought (brief receipt-second-purchase): the open purchase is closed and a new one ticked, in one write. False: nothing changed.
    addGroceryPurchase(month, id, at) {
      const it = get().grocery.items.find(i => i.id === id);
      if (!it || !MONTH_RE.test(month) || get().blocked()) return false;
      if (!get().groceryMonths[month]?.lines[id]?.got) return get().setGroceryGot(month, id, true, at); // unticked since the plan was made (a sync): nothing to keep, so a plain tick
      let done = false;
      mutateMonth(month, m => {
        const raw = m.lines[id];
        const closed = raw && closeLine(get().grocery, it, m, raw);
        if (!closed) return;
        m.lines[id] = { ...closed, got: true, rc: true, at: at ?? stampNow(), qty: it.qty, ...(it.cents != null ? { cents: it.cents } : { unpriced: true as const }) };
        done = true;
      });
      return done;
    },

    // The At home tick: you have it this month, so it is off that month's list. Unticking is "I ran out": a purchase is kept (closed, with its stamp, store and split) and the item
    // is back on To get unticked, so buying it again is a second purchase (brief grocery-purchase-log). A bought item ticked here changes nothing. False: the item already holds
    // MAX_BUYS closed purchases this month, so nothing changed.
    setGroceryHave(month, id, on) {
      const it = get().grocery.items.find(i => i.id === id);
      if (!it || !MONTH_RE.test(month)) return true;
      let refused = false;
      mutateMonth(month, m => {
        const raw = m.lines[id] || {};
        const l = { ...raw };
        if (on) { if (!l.got) l.have = true; }
        else if (l.got) {
          const closed = closeLine(get().grocery, it, m, raw);
          if (!closed) { refused = true; return; }
          m.lines[id] = closed;
          return;
        } else delete l.have;
        if (Object.keys(l).length) m.lines[id] = l; else delete m.lines[id];
      });
      return !refused;
    },

    // The "Still have these?" list on Shopping (brief grocery-still-have). Both act only on a Have tick (a bought line is never listed), so no purchase is closed.
    ranOutGroceryItem(month, id) {
      if (!MONTH_RE.test(month) || get().blocked()) return false;
      const it = get().grocery.items.find(i => i.id === id);
      const l = get().groceryMonths[month]?.lines[id];
      if (!it || !l?.have || l.got) return false;
      get().setGroceryHave(month, id, false);
      const closed = () => get().groceryMonths[month]?.lines[id]?.buys?.length ?? 0; // purchases closed so far: one more means it was bought and ran out again
      const before = closed();
      get().noteRemoved('grocerystill', it.n, () => {
        if (get().blocked() || !get().grocery.items.some(i => i.id === id) || get().groceryMonths[month]?.lines[id]?.got || closed() !== before) return false; // bought since: leave it
        get().setGroceryHave(month, id, true);
        return true;
      }, { verb: 'Ran out of' });
      return true;
    },
    keepGroceryItem(month, id) {
      if (!MONTH_RE.test(month) || get().blocked()) return false;
      const it = get().grocery.items.find(i => i.id === id);
      const l = get().groceryMonths[month]?.lines[id];
      if (!it || !l?.have || l.got) return false;
      const before = it.keptAt, today = ymd(new Date());
      if (setKeptAt(id, today) !== null) return false;
      get().noteRemoved('grocerystill', it.n, () => {
        if (get().blocked() || get().grocery.items.find(i => i.id === id)?.keptAt !== today) return false; // changed since: leave it
        return setKeptAt(id, before) === null;
      }, { verb: 'Kept' });
      return true;
    },

    setGroceryQty(month, id, qty) {
      const q = cleanQty(qty);
      if (q == null || q <= 0 || !get().grocery.items.some(i => i.id === id)) return;
      const it = get().grocery.items.find(i => i.id === id)!;
      mutateMonth(month, m => {
        const { prices: _p, packShares: _s, ...l } = m.lines[id] || {};
        const next: GroceryLine = { ...l, qty: q }; // a typed count goes back to one price for all
        // A bought line keeps what it was bought for: with no price of its own it takes the item's price as it is now, or stays unpriced, so a later price change does not reach back.
        if (next.got && next.cents === undefined && !next.unpriced) { if (it.cents != null) next.cents = it.cents; else next.unpriced = true; } // a line already bought unpriced stays so
        m.lines[id] = next;
      });
      // The count typed this month is remembered as the item's usual count, like the price, but only for the current month: fixing an old month must not change today's.
      // A bought line pinned its own count when it was ticked, so no earlier month moves.
      if (month === monthKey(new Date()) && it.qty !== q) get().updateGroceryItem(id, { qty: q });
    },

    // The price of each one bought this month, when they differ (beef: 8.99, 10.49, 9.25). The count follows how many there are. Null (or
    // an empty list) goes back to a count and one price. The usual price of the item is left alone: it belongs to the single-price way.
    setGroceryPrices(month, id, prices) {
      const list = prices === null ? null : cleanPrices(prices);
      if ((prices !== null && !list) || !get().grocery.items.some(i => i.id === id)) return;
      mutateMonth(month, m => {
        const { prices: _p, qty: _q, cents: _c, est: _e, unpriced: _u, packShares: ps, ...l } = m.lines[id] || {};
        const fit = ps && list ? list.map((_, i) => ps[i] ?? null) : null; // each pack keeps its share while the count changes
        const next: GroceryLine = list ? { ...l, prices: list, ...(fit?.some(Boolean) ? { packShares: fit } : {}) } : l.got ? { ...l, unpriced: true } : l; // back to one price with none typed: a bought line stays unpriced
        if (Object.keys(next).length) m.lines[id] = next; else delete m.lines[id];
      });
    },

    // The price typed this month is remembered as the item's usual price, but only for the current month: fixing an old month must not change today's.
    setGroceryCents(month, id, cents) {
      if (cents !== null && cleanCents(cents) == null) return;
      const it = get().grocery.items.find(i => i.id === id);
      if (!it) return;
      mutateMonth(month, m => {
        const l = { ...(m.lines[id] || {}) };
        delete l.prices; delete l.packShares; // one price for all
        delete l.est; // a typed or scanned price is not an estimate
        if (cents === null) { delete l.cents; if (l.got) l.unpriced = true; } else { l.cents = cents; delete l.unpriced; }
        if (Object.keys(l).length) m.lines[id] = l; else delete m.lines[id];
      });
      // Clearing the price this month clears the usual price too; otherwise the item falls back to it and still shows a price.
      if (month === monthKey(new Date()) && it.cents !== cents) get().updateGroceryItem(id, { cents });
    },

    // Saves estimated prices to month lines only (ADR 216): never the item's usual price, and the tick, receipt mark and date are left alone. A line that is no longer
    // bought and unpriced (priced, unticked or removed since the draft was made) is skipped. One Undo takes back every price that still reads as it was written.
    saveGroceryEstimates(estimates) {
      const saved: GroceryEstimate[] = []; const skipped: GroceryEstimate[] = [];
      if (get().blocked()) return { saved, skipped: [...estimates] };
      const wrote: (GroceryEstimate & { unpriced: boolean })[] = [];
      for (const e of estimates) {
        const { month, id, cents } = e;
        const it = get().grocery.items.find(i => i.id === id);
        const m = get().groceryMonths[month];
        const raw = m?.lines[id];
        const l = it && m ? lineOf(it, m) : null;
        if (!MONTH_RE.test(month) || cleanCents(cents) == null || cents <= 0 || !raw || !l?.got || l.cents !== null || l.prices) { skipped.push(e); continue; }
        mutateMonth(month, mm => { const { unpriced: _u, ...rest } = mm.lines[id]!; mm.lines[id] = { ...rest, cents, est: true }; });
        saved.push(e); wrote.push({ ...e, unpriced: raw.unpriced === true });
      }
      if (wrote.length) {
        get().noteRemoved('groceryest', `${wrote.length} estimated ${wrote.length === 1 ? 'price' : 'prices'}`, () => {
          if (get().blocked()) return false;
          let back = 0;
          for (const w of wrote) {
            const now = get().groceryMonths[w.month]?.lines[w.id];
            if (!now?.est || now.cents !== w.cents) continue; // a price typed or scanned since stays
            mutateMonth(w.month, mm => { const { cents: _c, est: _e, ...rest } = mm.lines[w.id]!; mm.lines[w.id] = { ...rest, ...(w.unpriced && rest.got ? { unpriced: true as const } : {}) }; }); // unticked since: an unbought line carries no unpriced mark
            back++;
          }
          return back > 0;
        }, { verb: 'Saved', undone: 'Estimated prices removed' });
      }
      return { saved, skipped };
    },

    // "Take off the list": you don't need it this month. It is marked as had, so it is off that month's list, and its other lines stay.
    takeGroceryOff(month, id) { get().setGroceryHave(month, id, true); },
    // Move to: where an item was bought this month, when it is not its usual store (a month's choice, so next month it is back where it was).
    setGroceryLineStore(month, id, store) {
      const it = get().grocery.items.find(i => i.id === id);
      if (!it || !MONTH_RE.test(month)) return 'That item is gone.';
      if (store !== null && store !== '' && !get().grocery.stores.includes(store)) return 'That store is gone.';
      mutateMonth(month, m => {
        const l = { ...(m.lines[id] || {}) };
        if (store === null || store === it.store) delete l.store; else l.store = store; // its usual store is no choice at all
        if (Object.keys(l).length) m.lines[id] = l; else delete m.lines[id];
      });
      return null;
    },
    makeGroceryStoreUsual(month, id) {
      const it = get().grocery.items.find(i => i.id === id);
      if (!it || !MONTH_RE.test(month)) return 'That item is gone.';
      const store = storeFor(get().grocery, it, get().groceryMonths[month] || emptyMonth());
      if (store === it.store) return null;
      const err = get().updateGroceryItem(id, { store }); // the same rules as moving it on At home (a name already in that store is refused)
      if (err) return err;
      return get().setGroceryLineStore(month, id, null);
    },
    // A new month starts with the At home ticks of the latest month that had any (ADR 079). Waits for the stored months to load, so a tick another device
    // already wrote is seen first; the `carried` marker means it happens once, even if every tick is cleared afterwards.
    carryGroceryTicks(key) {
      if (!MONTH_RE.test(key) || !get().isReady()) return; // the month the screen shows as this month, so the one seeded is the one seen
      const r = carryOver(get().grocery, get().groceryMonths, key);
      if (!r) return;
      mutateMonth(key, m => { r.ids.forEach(id => { m.lines[id] = { ...(m.lines[id] || {}), have: true }; }); m.carried = r.from; });
    },

    // Skip everything still to get this month: each unticked item is marked as had (off the list until the 1st), as Take off the list does for one.
    // Undo takes that mark off again (a count or price typed since stays), except on one you bought since. Returns how many were skipped.
    takeGroceryAllOff(month) {
      if (!MONTH_RE.test(month) || get().blocked()) return 0;
      const m = get().groceryMonths[month] || emptyMonth();
      const ids = onList(get().grocery, m, true, usedOneTime(get().grocery, get().groceryMonths)).filter(i => !lineOf(i, m).got).map(i => i.id);
      if (!ids.length) return 0;
      mutateMonth(month, mm => ids.forEach(id => { mm.lines[id] = { ...(mm.lines[id] || {}), have: true }; }));
      get().noteRemoved('groceryoff', `${ids.length} ${ids.length === 1 ? 'item' : 'items'} from this month’s list`, () => {
        if (get().blocked()) return false; // sync is loading: nothing was put back, so say so
        mutateMonth(month, mm => ids.forEach(id => {
          const l = { ...(mm.lines[id] || {}) }; if (l.got) return; // bought since: leave it
          delete l.have;
          if (Object.keys(l).length) mm.lines[id] = l; else delete mm.lines[id];
        }));
        return true;
      });
      return ids.length;
    },

    // ---- Sharing what you buy with other people. Groups live in the catalogue (grocery/main); shares and who paid live on the item or the month. ----
    addGroceryGroup(name, people) {
      const n = name.trim().replace(/\s+/g, ' ').slice(0, MAX_PERSON);
      if (!n) return 'Give the group a name.';
      const names = people.map(p => p.trim().replace(/\s+/g, ' ').slice(0, MAX_PERSON)).filter(Boolean);
      if (names.length > MAX_PEOPLE) return `A group holds up to ${MAX_PEOPLE} people besides you.`;
      return mutateCatalogue(g => {
        const groups = g.groups ?? []; const live = groups.filter(x => !x.gone); // a group that is gone does not count, and its name can be used again
        if (live.length >= MAX_GROUPS || groups.length >= MAX_GROUPS * 2) return `Too many groups (${MAX_GROUPS}).`;
        if (live.some(x => x.n.toLowerCase() === n.toLowerCase())) return 'You already have a group with that name.';
        g.groups = [...groups, { id: newShareId(), n, people: names.map(pn => ({ id: newShareId(), n: pn })), stores: [] }];
        return null;
      });
    },
    renameGroceryGroup(id, name) {
      const n = name.trim().replace(/\s+/g, ' ').slice(0, MAX_PERSON);
      if (!n) return 'Give the group a name.';
      return mutateCatalogue(g => {
        const x = g.groups?.find(y => y.id === id);
        if (!x) return 'That group is gone.';
        if (g.groups!.some(y => y !== x && !y.gone && y.n.toLowerCase() === n.toLowerCase())) return 'You already have a group with that name.';
        x.n = n; return null;
      });
    },
    // Past months keep the group's people: when a month names one of them (a pinned split, a payer) the group is kept hidden, marked gone with its people, so those
    // months read as they did; with no month naming them it is deleted outright. An item's own split and anything new leave the people out (partiesOf, activePeople).
    removeGroceryGroup(id) {
      pinPastParties();
      const members = new Set((get().grocery.groups ?? []).find(x => x.id === id)?.people.map(p => p.id));
      const named = Object.values(get().groceryMonths).some(m =>
        Object.values(m.payer ?? {}).some(p => members.has(p)) || Object.values(m.lines).some(l => l.share?.with.some(p => members.has(p)) || l.packShares?.some(s => s?.with.some(p => members.has(p)))));
      mutateCatalogue(g => {
        const x = g.groups?.find(y => y.id === id);
        if (!x) return null;
        if (named) { x.gone = true; x.stores = []; delete x.allStores; x.people.forEach(p => { p.gone = true; }); } else g.groups = g.groups!.filter(y => y.id !== id);
        if (!g.groups!.length) delete g.groups;
        return null;
      });
    },
    addGroceryPerson(groupId, name) {
      const n = name.trim().replace(/\s+/g, ' ').slice(0, MAX_PERSON);
      if (!n) return 'Give the person a name.';
      pinPastParties();
      return mutateCatalogue(g => {
        const x = g.groups?.find(y => y.id === groupId);
        if (!x) return 'That group is gone.';
        const here = x.people.filter(p => !p.gone); // a person who is gone does not count, and their name can be used again
        if (here.length >= MAX_PEOPLE || x.people.length >= MAX_PEOPLE * 2) return `A group holds up to ${MAX_PEOPLE} people besides you.`;
        if (here.some(p => p.n.toLowerCase() === n.toLowerCase())) return 'That person is already in this group.';
        x.people.push({ id: newShareId(), n }); return null;
      });
    },
    updateGroceryPerson(groupId, personId, patch) {
      const before = get().grocery.groups?.find(y => y.id === groupId)?.people.find(z => z.id === personId);
      if (before && patch.covered !== undefined && (patch.covered === true) !== (before.covered === true)) pinPastCovered(personId);
      return mutateCatalogue(g => {
        const p = g.groups?.find(y => y.id === groupId)?.people.find(z => z.id === personId);
        if (!p) return 'That person is gone.';
        if (patch.n !== undefined) {
          const n = patch.n.trim().replace(/\s+/g, ' ').slice(0, MAX_PERSON);
          if (!n) return 'Give the person a name.';
          p.n = n;
        }
        if (patch.covered !== undefined) { if (patch.covered) p.covered = true; else delete p.covered; }
        return null;
      });
    },
    // Past months keep the person: a split or a payer that names them stays as it was, so they are marked gone (hidden, left out of anything new) instead of deleted.
    // A person no month names is deleted outright.
    removeGroceryPerson(groupId, personId) {
      pinPastParties();
      const named = Object.values(get().groceryMonths).some(m =>
        Object.values(m.payer ?? {}).includes(personId) || Object.values(m.lines).some(l => l.share?.with.includes(personId) || l.packShares?.some(s => s?.with.includes(personId))));
      mutateCatalogue(g => {
        const x = g.groups?.find(y => y.id === groupId); const p = x?.people.find(z => z.id === personId);
        if (!x || !p) return null;
        if (named) p.gone = true; else x.people = x.people.filter(z => z.id !== personId);
        return null;
      });
    },
    setGroceryStoreGroup(store, groupId) {
      pinPastParties();
      mutateCatalogue(g => {
        if (!g.stores.includes(store)) return 'That store is gone.';
        g.groups?.forEach(x => { x.stores = x.stores.filter(s => s !== store); }); // one group at most
        const x = groupId ? g.groups?.find(y => y.id === groupId) : undefined;
        if (x) x.stores.push(store);
        return null;
      });
    },
    setGroceryAllStores(groupId, on) {
      pinPastParties(); // earlier months keep the split they were counted with
      mutateCatalogue(g => {
        const x = g.groups?.find(y => y.id === groupId && !y.gone);
        if (!x) return 'That group is gone.';
        if (on) { g.groups?.forEach(y => { delete y.allStores; }); x.allStores = true; } // one group at most
        else delete x.allStores;
        return null;
      });
    },
    setGroceryItemShare(id, share) {
      const clean = share === null ? null : cleanShare(share);
      if (share !== null && !clean) return;
      if (!get().grocery.items.some(i => i.id === id)) return;
      pinPastShares(id, clean, monthKey(new Date())); // an earlier month keeps the split it was bought with
      mutateCatalogue(g => { const it = g.items.find(i => i.id === id); if (!it) return 'That item is gone.'; if (clean) it.share = clean; else delete it.share; return null; });
    },
    // This month's split for the item. From this month on (not when fixing an older month) it is also the item's usual split, so next month starts
    // from it; changing it again moves the usual on. Months already bought keep what they had (pinPastShares), and a month that was set by hand keeps its own.
    setGroceryLineShare(month, id, share) {
      const clean = share === null ? null : cleanShare(share);
      if ((share !== null && !clean) || !get().grocery.items.some(i => i.id === id)) return;
      if (month >= monthKey(new Date())) {
        pinPastShares(id, clean, month);
        mutateCatalogue(g => { const it = g.items.find(i => i.id === id); if (!it) return 'That item is gone.'; if (clean) it.share = clean; else delete it.share; return null; });
      }
      mutateMonth(month, m => {
        const l = { ...(m.lines[id] || {}) };
        if (clean) l.share = clean; else delete l.share;
        if (Object.keys(l).length) m.lines[id] = l; else delete m.lines[id];
      });
    },
    setGroceryReceiptShare(month, id, share) { // a receipt's split for one line: this month's line only, so the item's usual split (and next month) stay as they are
      const clean = share === null ? null : cleanShare(share);
      if ((share !== null && !clean) || !get().grocery.items.some(i => i.id === id)) return;
      mutateMonth(month, m => {
        const l = { ...(m.lines[id] || {}) };
        if (clean) { l.share = clean; delete l.packShares; } else delete l.share; // a pack's own split beats the line's, so the split chosen on the receipt takes the packs too (Undo puts the line back)
        if (Object.keys(l).length) m.lines[id] = l; else delete m.lines[id];
      });
    },
    setGroceryPackShare(month, id, index, share) {
      const clean = share === null ? null : cleanShare(share);
      if ((share !== null && !clean) || !get().grocery.items.some(i => i.id === id)) return;
      mutateMonth(month, m => {
        const l = { ...(m.lines[id] || {}) };
        if (!l.prices || !Number.isInteger(index) || index < 0 || index >= l.prices.length) return; // only a line priced pack by pack has packs
        const packs = l.prices.map((_, i) => l.packShares?.[i] ?? null);
        packs[index] = clean;
        if (packs.some(Boolean)) l.packShares = packs; else delete l.packShares;
        m.lines[id] = l;
      });
    },
    setGroceryPayer(month, store, personId) {
      mutateMonth(month, m => {
        const payer = { ...(m.payer ?? {}) };
        if (personId) payer[store] = personId; else delete payer[store];
        if (Object.keys(payer).length) m.payer = payer; else delete m.payer;
        // Another payer is another set of payments: the store's settled marks start over.
        const paid = Object.fromEntries(Object.entries(m.paid ?? {}).filter(([k]) => !k.startsWith(`${store}\n`)));
        if (Object.keys(paid).length) m.paid = paid; else delete m.paid;
      });
    },
    // Marks an owed amount settled (or not) outside the app. Only a mark that differs from the default is kept; amounts never change.
    setGroceryPaid(month, store, person, paid) {
      const m = get().groceryMonths[month]; if (!m) return;
      const row = storeStatus(get().grocery, m, store).rows.find(r => r.id === person); if (!row) return;
      mutateMonth(month, mm => {
        const marks = { ...(mm.paid ?? {}) };
        if (paid === row.usual) delete marks[row.key]; else marks[row.key] = paid ? row.cents : false; // paid: the cents settled now
        if (Object.keys(marks).length) mm.paid = marks; else delete mm.paid;
      });
    },
    // Puts one month line back exactly as it was (null: it had none), for Undo after a receipt is applied (brief receipt-scan).
    // The receipt's Apply calls this for each item it ticks, so a later receipt knows who ticked it (brief receipt-earlier-items). Undo puts the whole line back, so it needs no step of its own.
    markGroceryFromReceipt(month, id) {
      if (!MONTH_RE.test(month) || get().blocked()) return;
      mutateMonth(month, m => { const l = m.lines[id]; if (l?.got && !l.rc) m.lines[id] = { ...l, rc: true }; });
    },
    restoreGroceryLine(month, id, line) {
      if (!MONTH_RE.test(month) || get().blocked() || !get().grocery.items.some(i => i.id === id)) return; // blocked: sync is loading, so an Undo does not write
      mutateMonth(month, m => { if (line && Object.keys(line).length) m.lines[id] = line; else delete m.lines[id]; });
    },
    setGroceryCredit(month, store, cents) {
      if (cents !== null && (cleanCents(cents) == null || cents <= 0)) return;
      mutateMonth(month, m => {
        const credit = { ...(m.credit ?? {}) };
        if (cents) credit[store] = cents; else delete credit[store];
        if (Object.keys(credit).length) m.credit = credit; else delete m.credit;
      });
    },
    applyGroceryReceiptMoney(month, key, store, tax, credit) {
      if (!MONTH_RE.test(month) || get().blocked() || key.length > MAX_RCPT_KEY || store.length > MAX_STORE || [tax, credit].some(c => cleanCents(c) == null)) return false;
      const have = get().groceryMonths[month];
      if (have?.rcpts && key in have.rcpts) return false; // already in: a double tap adds nothing
      let ok = false;
      mutateMonth(month, m => { ok = addReceiptMoney(m, key, store, tax, credit); });
      return ok;
    },
    undoGroceryReceiptMoney(month, key) {
      if (!get().groceryMonths[month]?.rcpts?.[key]) return; // gone already (undone, or removed on another device): nothing to take back
      mutateMonth(month, m => { removeReceiptMoney(m, key); });
    },
    setGroceryTax(month, store, cents) {
      if (cents !== null && (cleanCents(cents) == null || cents <= 0)) return;
      mutateMonth(month, m => {
        const tax = { ...(m.tax ?? {}) };
        if (cents) tax[store] = cents; else delete tax[store];
        if (Object.keys(tax).length) m.tax = tax; else delete m.tax;
      });
    },
  };
};
