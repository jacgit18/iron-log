import { describe, it, expect } from 'vitest';
import { checkLogSetup } from './logSetup.js';

describe('checkLogSetup', () => {
  it('passes empty fields: nothing is set', () => {
    expect(checkLogSetup('', '', '')).toEqual({ ok: true, step: null, max: null });
  });
  it('returns the numbers to save', () => {
    expect(checkLogSetup('https://youtu.be/x', '7,5', '200')).toEqual({ ok: true, step: 7.5, max: 200 });
  });
  it('names the field that failed', () => {
    expect(checkLogSetup('youtube.com/x', '', '')).toMatchObject({ ok: false, field: 'url' });
    expect(checkLogSetup('', '60', '')).toMatchObject({ ok: false, field: 'step' });
    expect(checkLogSetup('', '', 'abc')).toMatchObject({ ok: false, field: 'max' });
  });
  it('reports the first one when several are bad', () => {
    expect(checkLogSetup('nope', '60', 'abc')).toMatchObject({ field: 'url' });
  });
});
