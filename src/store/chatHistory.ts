// Where History lives (brief assistant-history-sync, ADR 210): with syncing on, one document per conversation (`chats/<id>`, so the
// server holds one row each and a delete is never inferred); without it, the browser-storage key `assistant-history` as before.
// Chats that key held before the sync are uploaded once, merged by id, when the first pull has landed.
import { cleanStore, HISTORY_KEY, mergeById, toStored, type Conversation, type HistoryStore } from '../lib/assistantHistory.js';
import { LS } from '../lib/storage.js';
import { getTermsOwed } from '../sync/termsState.js';
import { useAppStore } from './useAppStore.js';

/** The signed-in account the sync adapter last verified on this device (apiDb.ts writes it), so History is kept per account. */
export const ownerId = (): string | null => { const o = LS.get('sync/owner'); return o && typeof o.userId === 'string' ? o.userId : null; };

const synced = (): boolean => useAppStore.getState().storeMode === 'db';
/** This browser holds another account's data and waits for the choice: its chats are not shown and nothing is written. */
const otherAccount = (): boolean => useAppStore.getState().sync?.pausedBecause === 'account';
const syncedItems = (): Conversation[] => cleanStore({ v: 1, items: useAppStore.getState().chats.map(c => c.data) }, null).items;

/** The saved conversations, newest first (a damaged record is skipped). */
export function readHistory(): HistoryStore {
  if (!synced()) return cleanStore(LS.get(HISTORY_KEY), ownerId());
  return otherAccount() ? { items: [], writable: false } : { items: syncedItems(), writable: true };
}

/** Makes the history this list; false when it could not be kept. */
export function writeHistory(items: readonly Conversation[]): boolean {
  const now = readHistory();
  if (!now.writable) return false;
  if (!synced()) return LS.set(HISTORY_KEY, toStored(items, ownerId()));
  const before = new Map(now.items.map(c => [c.id, JSON.stringify(c)]));
  const changed = items.filter(c => before.get(c.id) !== JSON.stringify(c));
  const gone = now.items.filter(c => !items.some(x => x.id === c.id));
  useAppStore.setState({ chats: items.map(c => ({ id: c.id, data: c })) }); // shown at once; the sync sends it
  const { removeDoc, saveDoc } = useAppStore.getState();
  // Saves first: the store drops a chat that is neither sent nor being written, and a removal's snapshot would find it so.
  changed.forEach(c => saveDoc('chats/' + c.id, c));
  gone.forEach(c => removeDoc('chats/' + c.id));
  // A removal is on its way to the account even when the browser would not keep it; only a chat that may be lost says so.
  return !changed.length || useAppStore.getState().sync?.persisted !== false;
}

/** Removes every conversation, on every device when syncing. */
export function clearHistory(): void {
  if (synced()) writeHistory([]);
  LS.remove(HISTORY_KEY);
}

let adopting = false; // the writes below change the store, which runs this again
/** Uploads the chats this device kept before the sync, then removes the old key. Waits for a pull in this session (so an erase from
 *  another device, and another account, are known first) and for the privacy policy that describes the upload to be accepted. */
export function adoptDeviceChats(): void {
  const s = useAppStore.getState();
  if (adopting || s.storeMode !== 'db' || !s.sync?.ready || !s.sync.lastPullAt || s.sync.persisted === false || otherAccount() || getTermsOwed()) return;
  const raw = LS.get(HISTORY_KEY);
  if (raw === null) return;
  const owner = ownerId();
  if (typeof raw.owner === 'string' && raw.owner !== owner) return; // another account's: its own sign-out clears it
  const device = cleanStore(raw, owner);
  if (!device.writable) return; // a newer version's record stays
  adopting = true;
  try {
    // The old key stays until the browser has kept the upload, so a full storage loses nothing and the next start tries again.
    if (!device.items.length || writeHistory(mergeById(syncedItems(), device.items))) LS.remove(HISTORY_KEY);
  } finally { adopting = false; }
}
