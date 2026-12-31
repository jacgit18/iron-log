import { describe, expect, it } from 'vitest';
import { programTabs, showTabRow, showTopBand, tipsInIdentityRow } from './programTabs.js';
import { programView } from './programView.js';

describe('programTabs', () => {
  it('a desktop has Programs, Saved and Compare, in that order', () => {
    expect(programTabs(true).map(t => t[1])).toEqual(['Programs', 'Saved', 'Compare']);
  });
  it('a phone has Programs alone', () => {
    expect(programTabs(false).map(t => t[1])).toEqual(['Programs']);
  });
  it('every tab says what it holds', () => {
    for (const t of programTabs(true)) expect(t[2].length).toBeGreaterThan(5);
  });
  it('the row shows only when there is a choice', () => {
    expect(showTabRow(programTabs(true))).toBe(true);
    expect(showTabRow(programTabs(false))).toBe(false);
  });
  it('a view the phone has no tab for falls back to Programs', () => {
    const views = programTabs(false).map(t => t[0]);
    expect(programView('saved', views)).toBe('program');
    expect(programView('compare', views)).toBe('program');
  });
  it('Tips moves into the identity row only on a phone with no tab row', () => {
    expect(tipsInIdentityRow(false, false)).toBe(true);
    expect(tipsInIdentityRow(true, true)).toBe(false);
    expect(tipsInIdentityRow(true, false)).toBe(false);
    expect(tipsInIdentityRow(false, true)).toBe(false);
  });
  it('the top band is drawn exactly when Tips is not in the identity row', () => {
    for (const wide of [true, false]) for (const tabRow of [true, false]) expect(showTopBand(wide, tabRow)).toBe(!tipsInIdentityRow(wide, tabRow));
  });
});
