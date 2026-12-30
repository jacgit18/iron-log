import { useSyncExternalStore } from 'react';
import { readFine, writeFine } from '../../lib/tidyNames.js';

// The Looks fine ids of the Tidy names list (brief receipt-tidy-names): per device, read from storage and shared by the Groceries row and the sheet.
const listeners = new Set<() => void>();
let key = '';
let cache: string[] = [];
const read = (): string[] => { const now = readFine(); const k = now.join('|'); if (k !== key) { key = k; cache = now; } return cache; };
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export const useTidyFine = (): string[] => useSyncExternalStore(subscribe, read, () => []);
export function setTidyFine(ids: readonly string[]): void { writeFine(ids); listeners.forEach(fn => fn()); }
