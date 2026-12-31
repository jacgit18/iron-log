import { describe, expect, test } from 'vitest';
import { programView } from './programView.js';

const PHONE = ['program', 'exercises']; const WIDE = ['program', 'exercises', 'saved', 'compare'];
describe('programView', () => {
  test('program/tips opens Exercises on the Tips side, phone and desktop', () => {
    expect(programView('tips', PHONE)).toEqual({ view: 'exercises', tips: true });
    expect(programView('tips', WIDE)).toEqual({ view: 'exercises', tips: true });
  });
  test('exercises is the Library side', () => expect(programView('exercises', PHONE)).toEqual({ view: 'exercises', tips: false }));
  test('no page and the program letters show Programs', () => {
    for (const p of [null, 'a', 'b']) expect(programView(p, WIDE)).toEqual({ view: 'program', tips: false });
  });
  test('a view the screen lacks falls back to Programs', () => {
    expect(programView('saved', PHONE)).toEqual({ view: 'program', tips: false });
    expect(programView('saved', WIDE)).toEqual({ view: 'saved', tips: false });
    expect(programView('nonsense', WIDE)).toEqual({ view: 'program', tips: false });
  });
});
