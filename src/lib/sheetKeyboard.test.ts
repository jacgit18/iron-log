import { describe, expect, it } from 'vitest';
import { keyboardInset, MIN_KEYBOARD_INSET } from './sheetKeyboard.js';

describe('keyboardInset', () => {
  it('is 0 with no keyboard, and for small browser-chrome gaps', () => {
    expect(keyboardInset(800, 800, 0)).toBe(0);
    expect(keyboardInset(800, 800 - (MIN_KEYBOARD_INSET - 1), 0)).toBe(0);
  });
  it('is the height the keyboard covers', () => {
    expect(keyboardInset(800, 500, 0)).toBe(300);
    expect(keyboardInset(800, 480, 20)).toBe(300); // the visual viewport panned down 20px
  });
  it('ignores a bad reading', () => {
    expect(keyboardInset(NaN, 500, 0)).toBe(0);
    expect(keyboardInset(800, 900, 0)).toBe(0);
  });
});
