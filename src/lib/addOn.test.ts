import { describe, expect, it } from 'vitest';
import type { DietEntry, Recipe } from '../types.ts';
import { addOnSeed, addedText, canAddOn, changedSince, entrySig, nameFollowsFoods } from './addOn.js';
import { lineFromFood, plateEntry, plateTotal } from './plateTotals.js';

const food = (id: string, n: string, kcal: number, p: number, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal, p, ...extra });
const cereal = food('cereal', 'Cereal', 150, 3, { unit: 'cup', plural: 'cups' });
const milk = food('milk', 'Milk', 100, 8, { unit: 'cup', plural: 'cups' });
const single: DietEntry = { id: 'e1', d: '2026-10-29', n: 'Cereal', kcal: 300, p: 6, c: 50, f: 4, from: 'cereal', x: 2 };

describe('addOnSeed: a single entry', () => {
  it('is one line at the logged amount with the numbers as logged, and the food’s unit and limit when it still exists', () => {
    const [l] = addOnSeed(single, [cereal, milk])!;
    expect(l).toMatchObject({ n: 'Cereal', from: 'cereal', q: 2, unit: 'cup' });
    const t = plateTotal([l!])!;
    expect([t.kcal, t.p, t.c, t.f]).toEqual([300, 6, 50, 4]);
  });
  it('keeps the numbers as logged even when the saved food changed since', () => {
    const [l] = addOnSeed(single, [{ ...cereal, kcal: 999 }])!;
    expect(plateTotal([l!])!.kcal).toBe(300);
  });
  it('adding a food gives one combined entry whose totals are the sum', () => {
    const lines = [...addOnSeed(single, [cereal, milk])!, lineFromFood(milk)!];
    const made = plateEntry('2026-10-29', '', lines);
    expect(made).toMatchObject({ entry: { n: 'Cereal with Milk', kcal: 400, p: 14 } });
    expect('entry' in made && made.entry.parts!.map(x => x.n)).toEqual(['Cereal', 'Milk']);
  });
  it('marks a deleted food, but not a typed entry that never had one', () => {
    expect(addOnSeed(single, [])![0]!.gone).toBe(true);
    const typed = { ...single, from: undefined } as DietEntry;
    expect(addOnSeed(typed, [])![0]).not.toHaveProperty('gone');
  });
  it('keeps the entry’s own vitamins and minerals, scaled to one serving, and its estimate mark', () => {
    const e: DietEntry = { ...single, micro: { calcium: 200 }, est: true };
    const [l] = addOnSeed(e, [cereal])!;
    expect(l!.micro).toEqual({ calcium: 100 });
    expect(l!.est).toBe(true);
    expect(plateTotal([l!])!.micro).toEqual({ calcium: 200 });
  });
  it('is null (no button) when the amount cannot be a part or the numbers do not fit', () => {
    expect(addOnSeed({ ...single, x: 101 }, [cereal])).toBeNull();
    expect(addOnSeed({ ...single, x: 0.05 }, [cereal])).toBeNull();
    expect(addOnSeed({ ...single, kcal: 10000 }, [cereal])).toBeNull();
  });
  it('an entry with no amount is one', () => { expect(addOnSeed({ ...single, x: undefined } as DietEntry, [cereal])![0]!.q).toBe(1); });
});

describe('addOnSeed and canAddOn: a combined entry', () => {
  const parts = Array.from({ length: 10 }, (_, i) => ({ n: `F${i}`, q: 1, kcal: 10, p: 1 }));
  it('opens as its parts', () => { expect(addOnSeed({ ...single, parts: parts.slice(0, 2) }, [])!.map(l => l.n)).toEqual(['F0', 'F1']); });
  it('offers the button below 10 parts and not at 10', () => {
    expect(canAddOn({ ...single, parts: parts.slice(0, 9) }, [])).toBe(true);
    expect(canAddOn({ ...single, parts }, [])).toBe(false);
  });
  it('offers it on a single entry that fits a part only', () => {
    expect(canAddOn(single, [cereal])).toBe(true);
    expect(canAddOn({ ...single, x: 150 }, [cereal])).toBe(false);
  });
});

describe('the name', () => {
  it('follows the foods for a single entry still named as its food, or typed', () => {
    expect(nameFollowsFoods(single, [cereal])).toBe(true);
    expect(nameFollowsFoods({ ...single, from: undefined } as DietEntry, [])).toBe(true);
  });
  it('stays when the person renamed it, and for a combined entry', () => {
    expect(nameFollowsFoods({ ...single, n: 'Breakfast bowl' }, [cereal])).toBe(false);
    expect(nameFollowsFoods({ ...single, parts: [{ n: 'A', q: 1, kcal: 1, p: 1 }] }, [cereal])).toBe(false);
  });
});

describe('addedText', () => {
  const one = { n: 'Cereal' };
  it('names what was added', () => {
    expect(addedText(one, [{ n: 'Cereal' }, { n: 'Milk' }], 'Cereal with Milk')).toBe('Added Milk to Cereal.');
    expect(addedText(one, [{ n: 'Cereal' }, { n: 'Milk' }, { n: 'Honey' }, { n: 'Nuts' }], 'x')).toBe('Added Milk, Honey and Nuts to Cereal.');
  });
  it('counts a combined entry’s parts as already there', () => {
    expect(addedText({ n: 'A with B', parts: [{ n: 'A', q: 1, kcal: 1, p: 1 }, { n: 'B', q: 1, kcal: 1, p: 1 }] }, [{ n: 'A' }, { n: 'B' }, { n: 'C' }], 'x')).toBe('Added C to A with B.');
  });
  it('says Saved when nothing was added', () => { expect(addedText(one, [{ n: 'Cereal' }], 'Cereal')).toBe('Saved Cereal.'); });
});

describe('changedSince', () => {
  it('is false for the same entry and true for a changed or deleted one', () => {
    expect(changedSince(single, { ...single })).toBe(false);
    expect(changedSince(single, { ...single, kcal: 450, x: 3 })).toBe(true);
    expect(changedSince(single, { ...single, d: '2026-10-28' })).toBe(true);
    expect(changedSince({ ...single, micro: { calcium: 1 } }, { ...single, micro: { calcium: 1 }, est: true })).toBe(true);
    expect(changedSince(single, undefined)).toBe(true);
    expect(entrySig(single)).toBe(entrySig({ ...single, t: 9 } as DietEntry)); // the hour is not content
  });
});
