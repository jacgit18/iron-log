import { describe, expect, it } from 'vitest';
import { addRow, canAdd, draftOf, followStored, kitchenOf, removeRow, renameRow, setNote, toggleMode } from './kitchenEdit.js';

const named = (d = draftOf(undefined), n = 'Oven') => { const a = addRow(d); return renameRow(a, a.rows.at(-1)!.id, n); };

describe('editing My kitchen', () => {
  it('keeps an unnamed row on screen but does not save it', () => {
    const d = toggleMode(addRow(draftOf(undefined)), 1, 'Bake');
    expect(d.rows).toEqual([{ id: 1, n: '', m: ['Bake'] }]);
    expect(kitchenOf(d)).toBeUndefined();
    expect(kitchenOf(renameRow(d, 1, 'Oven'))).toEqual({ appliances: [{ n: 'Oven', m: ['Bake'] }] });
  });
  it('turns a mode on and off, in list order', () => {
    let d = toggleMode(toggleMode(named(), 1, 'Bake'), 1, 'Air Fry');
    expect(d.rows[0]!.m).toEqual(['Air Fry', 'Bake']);
    d = toggleMode(d, 1, 'Bake');
    expect(d.rows[0]!.m).toEqual(['Air Fry']);
  });
  it('removes the row asked for, and ids are not reused', () => {
    let d = named(named(draftOf(undefined), 'A'), 'B');
    d = removeRow(d, 1);
    expect(d.rows.map(r => r.n)).toEqual(['B']);
    expect(addRow(d).rows.at(-1)!.id).toBe(3);
  });
  it('stops at six appliances', () => {
    let d = draftOf(undefined);
    for (let i = 0; i < 6; i++) d = addRow(d);
    expect(canAdd(d)).toBe(false);
    expect(addRow(d)).toBe(d);
  });
  it('saves nothing once the last appliance and the note are cleared', () => {
    const d = setNote(named(), 'One pan');
    expect(kitchenOf(setNote(removeRow(d, 1), ''))).toBeUndefined();
  });
});

describe('following the saved value', () => {
  it('leaves the draft, unnamed rows included, after the person\'s own save', () => {
    const d = addRow(named());
    const after = followStored(d, kitchenOf(d));
    expect(after.rows).toBe(d.rows);
    expect(after.gen).toBe(0);
    expect(followStored(after, kitchenOf(d))).toBe(after);
  });
  it('replaces the draft on a change from outside, with new ids so the fields remount', () => {
    const d = named();
    const after = followStored(followStored(d, kitchenOf(d)), { appliances: [{ n: 'Grill' }], note: 'x' });
    expect(after.rows).toEqual([{ id: 2, n: 'Grill', m: [] }]);
    expect(after.note).toBe('x');
    expect(after.gen).toBe(1);
  });
  it('empties the panel when the saved kitchen is erased', () => {
    const d = draftOf({ appliances: [{ n: 'Oven' }], note: 'n' });
    expect(followStored(d, undefined)).toMatchObject({ rows: [], note: '', gen: 1 });
  });
});
