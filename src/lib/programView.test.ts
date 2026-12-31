import { describe, expect, test } from 'vitest';
import { programView } from './programView.js';

const PHONE = ['program']; const WIDE = ['program', 'saved', 'compare'];
describe('programView', () => {
  test('program/tips opens the Tips page, phone and desktop', () => {
    expect(programView('tips', PHONE)).toBe('tips');
    expect(programView('tips', WIDE)).toBe('tips');
  });
  test('the retired exercises view falls back to Programs (route.ts redirects the address to Settings)', () => expect(programView('exercises', WIDE)).toBe('program'));
  test('no page and the program letters show Programs', () => {
    for (const p of [null, 'a', 'b']) expect(programView(p, WIDE)).toBe('program');
  });
  test('a view the screen lacks falls back to Programs', () => {
    expect(programView('saved', PHONE)).toBe('program');
    expect(programView('saved', WIDE)).toBe('saved');
    expect(programView('nonsense', WIDE)).toBe('program');
  });
});
