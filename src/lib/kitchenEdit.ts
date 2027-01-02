/* ---------- Editing My kitchen (brief assistant-my-kitchen) ----------
   The panel edits draft rows, which have ids and may still be unnamed; what is saved is `kitchenOf(draft)`, the cleaned kitchen,
   which has neither. Pure, so the rules are tested here (ADR 070). */

import { cleanKitchen, KITCHEN_MODES, MAX_APPLIANCES, type Kitchen, type KitchenMode } from '../shared/kitchen.js';

export interface DraftRow { id: number; n: string; m: KitchenMode[] }
export interface KitchenDraft {
  rows: DraftRow[];
  note: string;
  /** The saved value this draft last saw, as text: a different one came from outside (another device, an import, an erase). */
  seen: string;
  /** The next row id. Never reused, so a field is remounted when its row is replaced. */
  next: number;
  /** Counts the replacements from outside, so the notes field is remounted too. */
  gen: number;
}

const text = (k: Kitchen | undefined) => JSON.stringify(cleanKitchen(k) ?? null);

export function draftOf(stored: Kitchen | undefined, next = 1, gen = 0): KitchenDraft {
  const k = cleanKitchen(stored);
  const rows = (k?.appliances ?? []).map((a, i) => ({ id: next + i, n: a.n, m: [...(a.m ?? [])] }));
  return { rows, note: k?.note ?? '', seen: text(stored), next: next + rows.length, gen };
}

export const kitchenOf = (d: Pick<KitchenDraft, 'rows' | 'note'>): Kitchen | undefined => cleanKitchen({ appliances: d.rows.map(r => ({ n: r.n, m: r.m })), note: d.note });

/** The draft after the saved value may have changed: unchanged for the person's own save, replaced by a change from outside. */
export function followStored(d: KitchenDraft, stored: Kitchen | undefined): KitchenDraft {
  const now = text(stored);
  if (now === d.seen) return d;
  if (now === text(kitchenOf(d))) return { ...d, seen: now };
  return draftOf(stored, d.next, d.gen + 1);
}

export const canAdd = (d: KitchenDraft): boolean => d.rows.length < MAX_APPLIANCES;
export const addRow = (d: KitchenDraft): KitchenDraft => (canAdd(d) ? { ...d, rows: [...d.rows, { id: d.next, n: '', m: [] }], next: d.next + 1 } : d);
export const removeRow = (d: KitchenDraft, id: number): KitchenDraft => ({ ...d, rows: d.rows.filter(r => r.id !== id) });
const patchRow = (d: KitchenDraft, id: number, patch: (r: DraftRow) => DraftRow): KitchenDraft => ({ ...d, rows: d.rows.map(r => (r.id === id ? patch(r) : r)) });
export const renameRow = (d: KitchenDraft, id: number, n: string): KitchenDraft => patchRow(d, id, r => ({ ...r, n }));
export const toggleMode = (d: KitchenDraft, id: number, mode: KitchenMode): KitchenDraft =>
  patchRow(d, id, r => ({ ...r, m: KITCHEN_MODES.filter(x => (x === mode ? !r.m.includes(mode) : r.m.includes(x))) }));
export const setNote = (d: KitchenDraft, note: string): KitchenDraft => ({ ...d, note });
