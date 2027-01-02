import { describe, expect, it } from 'vitest';
import { savesBox } from './boxCommit.js';

describe('savesBox', () => {
  it('saves a changed text and leaves an unchanged one', () => {
    expect(savesBox('4.00', '3.50')).toBe(true);
    expect(savesBox('3.50', '3.50', { typed: true, enter: true })).toBe(false);
  });
  it('over an estimate, saves the same text on Enter or after typing, not on a look', () => {
    expect(savesBox('3.50', '3.50', { confirm: true })).toBe(false);
    expect(savesBox('3.50', '3.50', { confirm: true, enter: true })).toBe(true);
    expect(savesBox('3.50', '3.50', { confirm: true, typed: true })).toBe(true);
  });
});
