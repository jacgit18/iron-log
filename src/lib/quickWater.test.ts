import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_USUAL_OZ, readUsual, rememberTypedUsual, showWaterChips, undoWaterIndex, usualFromTyped, waterChips } from './quickWater.js';

describe('waterChips', () => {
  it('puts the usual size first, then 8 and 24 oz', () => {
    expect(waterChips(16).map(c => c.oz)).toEqual([16, 8, 24]);
    expect(waterChips(16)[0]).toEqual({ oz: 16, usual: true, text: '+16 oz your usual' });
    expect(waterChips(16)[1]).toMatchObject({ usual: false, text: '+8 oz' });
  });
  it('moves a remembered size to the front without repeating it', () => {
    expect(waterChips(24).map(c => c.oz)).toEqual([24, 8]);
    expect(waterChips(16.9).map(c => c.oz)).toEqual([16.9, 8, 24]);
  });
  it('falls back to the default when nothing valid is remembered', () => {
    expect(waterChips(null)[0]!.oz).toBe(DEFAULT_USUAL_OZ);
    expect(waterChips(-3)[0]!.oz).toBe(DEFAULT_USUAL_OZ);
    expect(waterChips(9999)[0]!.oz).toBe(DEFAULT_USUAL_OZ);
  });
});

describe('showWaterChips', () => {
  it('shows on today and past days, not on a day ahead', () => {
    expect(showWaterChips('2026-09-24', '2026-09-24')).toBe(true);
    expect(showWaterChips('2026-09-20', '2026-09-24')).toBe(true);
    expect(showWaterChips('2026-09-25', '2026-09-24')).toBe(false);
  });
});

describe('undoWaterIndex', () => {
  it('finds the last drink while the day is as the tap left it', () => {
    expect(undoWaterIndex([8, 16], '8,16')).toBe(1);
  });
  it('does nothing when the day changed since, or is empty', () => {
    expect(undoWaterIndex([8, 16, 8], '8,16')).toBeNull();
    expect(undoWaterIndex(undefined, '')).toBeNull();
  });
});

describe('usualFromTyped', () => {
  it('remembers a typed amount as the usual size', () => {
    expect(usualFromTyped('22')).toBe(22);
    expect(usualFromTyped('22.25')).toBe(22.3);
    expect(waterChips(usualFromTyped('22'))[0]).toMatchObject({ oz: 22, usual: true });
  });
  it('ignores an empty or invalid amount', () => {
    expect(usualFromTyped('')).toBeNull();
    expect(usualFromTyped('0')).toBeNull();
    expect(usualFromTyped('abc')).toBeNull();
    expect(usualFromTyped('500')).toBeNull();
  });
});

describe('rememberTypedUsual', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stubStorage = () => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  };
  it('saves a valid typed amount where readUsual finds it', () => {
    stubStorage();
    expect(rememberTypedUsual('22')).toBe(22);
    expect(readUsual()).toBe(22);
  });
  it('saves nothing for an invalid amount', () => {
    stubStorage();
    expect(rememberTypedUsual('abc')).toBeNull();
    expect(readUsual()).toBeNull();
  });
});
