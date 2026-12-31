import { describe, expect, it } from 'vitest';
import { programTabs, showTabRow } from './programTabs.js';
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
});
