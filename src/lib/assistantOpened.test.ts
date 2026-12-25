import { describe, expect, it } from 'vitest';
import { markOpened, takeOpened } from './assistantOpened.js';

describe('assistantOpened', () => {
  it('is false until the chip opens the page, and true once for each opening', () => {
    expect(takeOpened()).toBe(false);
    markOpened();
    expect(takeOpened()).toBe(true);
    expect(takeOpened()).toBe(false);
  });
});
