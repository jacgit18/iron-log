import { describe, expect, it } from 'vitest';
import { desiredRows, documentFor, parsePath, type PathKind } from './documents.js';
import { fromServerRow } from './rows.js';
import { mirrorOf, serverRow } from './testing.js';
import { validateSaveListItem } from '../shared/commands.js';
import type { Grocery } from '../types.ts';

// Brief grocery-still-have: `keptAt` reaches the account and a second device: the row the phone sends, the API's check of it and the row read back.
const kind = parsePath('grocery/main') as PathKind;
const item = { id: 'rice', n: 'Rice', store: 'Aldi', qty: 1, cents: 300, every: true, out: false, keptAt: '2027-01-01' };
const g: Grocery = { stores: ['Aldi'], items: [item] };

describe('keptAt syncs with its item', () => {
  it('goes out on the item row and reads back in the catalogue', () => {
    const rows = desiredRows(kind, g, new Map());
    expect(rows.find(r => r.key === 'grocery_item/rice')).toMatchObject({ item });
    expect(documentFor(kind, mirrorOf(rows))).toEqual(g);
  });
  it('is accepted by the API and survives the server row shape', () => {
    expect(validateSaveListItem({ list: 'grocery_item', item, position: 0 })).toMatchObject({ item });
    const back = fromServerRow('list_items', serverRow({ list: 'grocery_item', client_id: 'rice', position: 0, data: item }));
    expect(back).toMatchObject({ key: 'grocery_item/rice', item });
  });
});
