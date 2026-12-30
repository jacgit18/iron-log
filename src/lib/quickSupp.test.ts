import { describe, expect, it } from 'vitest';
import { dueSlot, nowSlot, takeAllNote, takeAllView, undoIds } from './quickSupp.js';

const it3 = (a: boolean, b: boolean, c: boolean) => [{ id: 'a', taken: a }, { id: 'b', taken: b }, { id: 'c', taken: c }];

describe('takeAllView', () => {
  it('counts the untaken items and lists only those', () => {
    expect(takeAllView(it3(false, true, false), 'Morning')).toEqual({ label: 'Take all (2)', mode: 'take', ids: ['a', 'c'], aria: 'Take all 2, Morning' });
  });
  it('reads Undo all with every id once all are taken', () => {
    expect(takeAllView(it3(true, true, true), 'Noon')).toMatchObject({ label: 'Undo all', mode: 'undo', ids: ['a', 'b', 'c'] });
  });
  it('has no button for a time with nothing scheduled', () => {
    expect(takeAllView([], 'Night')).toBeNull();
  });
});

describe('Now tag', () => {
  it('maps the hour to the due time of day', () => {
    expect([dueSlot(6), dueSlot(10), dueSlot(11), dueSlot(16), dueSlot(17), dueSlot(23)]).toEqual(['morning', 'morning', 'noon', 'noon', 'night', 'night']);
  });
  it('shows on today only', () => {
    expect(nowSlot('2026-09-24', '2026-09-24', 8)).toBe('morning');
    expect(nowSlot('2026-09-25', '2026-09-24', 8)).toBeNull();
    expect(nowSlot('2026-09-23', '2026-09-24', 8)).toBeNull();
  });
});

describe('undoIds', () => {
  it('reverses only what is still as Take all left it', () => {
    const taken = new Set(['a']); // c was unticked on another device
    expect(undoIds(['a', 'c'], 'take', id => taken.has(id))).toEqual(['a']);
  });
  it('re-ticks only items still untaken after an Undo all', () => {
    const taken = new Set(['b']);
    expect(undoIds(['a', 'b'], 'undo', id => taken.has(id))).toEqual(['a']);
  });
});

describe('takeAllNote', () => {
  it('pluralises', () => {
    expect(takeAllNote(1, 'Morning')).toBe('1 supplement (Morning)');
    expect(takeAllNote(3, 'Noon')).toBe('3 supplements (Noon)');
  });
});
