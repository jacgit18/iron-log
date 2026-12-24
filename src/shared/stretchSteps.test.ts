import { describe, expect, it } from 'vitest';
import { normStretchItem } from './listItems.js';
import { clampStep, followStep, MAX_STEPS, MAX_STEP_LEN, movedStep, normSteps, parseStepsText, stepFields, stepInfo, stepLabel, stepsError, stepsText } from './stretchSteps.js';

const NAMES = ['Box Elevated Lowering pistol squat', 'Box Elevated Raising pistol squat', 'Hand-on-wall pistol squat', 'TRX Assisted Pistol Squat', 'Barbell Pistol Squat'];
const FIVE = NAMES.map(n => ({ n }));

describe('normSteps', () => {
  it('trims, collapses spaces, drops blanks and non-strings', () => {
    expect(normSteps(['  a  b ', '', '   ', 3, null, 'c'])).toEqual([{ n: 'a b' }, { n: 'c' }]);
  });
  it('is no progression under two steps or when not a list', () => {
    expect(normSteps(['only one'])).toBeUndefined();
    expect(normSteps([])).toBeUndefined();
    expect(normSteps('a\nb')).toBeUndefined();
    expect(normSteps(undefined)).toBeUndefined();
  });
  it('caps the count and the length', () => {
    expect(normSteps(Array.from({ length: 30 }, (_, i) => `s${i}`))).toHaveLength(MAX_STEPS);
    expect(normSteps(['x'.repeat(200), 'y'])![0].n).toHaveLength(MAX_STEP_LEN);
  });
});

describe('normSteps links and old plain-string steps', () => {
  it('accepts plain strings (PR 1104) and objects, and returns objects only', () => {
    expect(normSteps(['a', { n: 'b', url: 'https://youtu.be/x' }, { n: ' c ', url: ' ' }])).toEqual([{ n: 'a' }, { n: 'b', url: 'https://youtu.be/x' }, { n: 'c' }]);
  });
  it('drops a link that is not http(s), a nameless step and junk', () => {
    expect(normSteps([{ n: 'a', url: 'javascript:alert(1)' }, { url: 'https://x.y' }, { n: 'b', url: 7 }, null, 'c'])).toEqual([{ n: 'a' }, { n: 'b' }, { n: 'c' }]);
  });
  it('cuts a very long link to 500 characters, and the editor refuses it first', () => {
    const url = 'https://x.y/' + 'z'.repeat(900);
    expect(normSteps([{ n: 'a', url }, 'b'])![0].url).toHaveLength(500);
    expect(stepsError([{ n: 'a', url }, { n: 'b' }])).toMatch(/Step 1: video link is too long/);
  });
});

describe('step position', () => {
  it('clamps to the list and falls back to step 1', () => {
    expect(clampStep(9, 5)).toBe(5);
    expect(clampStep(0, 5)).toBe(1);
    expect(clampStep(-3, 5)).toBe(1);
    expect(clampStep(2.5, 5)).toBe(1);
    expect(clampStep('3', 5)).toBe(1);
    expect(clampStep(undefined, 5)).toBe(1);
  });
  it('stores step only past the first, clamped', () => {
    expect(stepFields(FIVE, undefined)).toEqual({ steps: FIVE });
    expect(stepFields(FIVE, 1)).toEqual({ steps: FIVE });
    expect(stepFields(FIVE, 3)).toEqual({ steps: FIVE, step: 3 });
    expect(stepFields(FIVE, 99)).toEqual({ steps: FIVE, step: 5 });
    expect(stepFields(['one'], 3)).toEqual({});
    expect(stepFields(NAMES, 2)).toEqual({ steps: FIVE, step: 2 }); // old strings are stored as objects
    expect(stepFields(undefined, 3)).toEqual({});
  });
  it('describes the current step for the board', () => {
    const i = stepInfo({ steps: FIVE, step: 4 })!;
    expect(i).toMatchObject({ step: 4, total: 5, name: 'TRX Assisted Pistol Squat', pct: 80, first: false, last: false });
    expect(i.url).toBeUndefined();
    expect(stepLabel(i)).toBe('Step 4 of 5 · TRX Assisted Pistol Squat');
    expect(stepInfo({ steps: FIVE })).toMatchObject({ step: 1, first: true, pct: 20 });
    expect(stepInfo({ steps: FIVE, step: 50 })).toMatchObject({ step: 5, last: true, pct: 100 });
    expect(stepInfo({})).toBeNull();
    expect(stepInfo({ step: 2 })).toBeNull();
  });
  it('moves back and forward and stops at the ends', () => {
    expect(movedStep({ steps: FIVE, step: 2 }, 1)).toBe(3);
    expect(movedStep({ steps: FIVE, step: 2 }, -1)).toBe(1);
    expect(movedStep({ steps: FIVE }, -1)).toBe(1);
    expect(movedStep({ steps: FIVE, step: 5 }, 1)).toBe(5);
    expect(movedStep({}, 1)).toBe(1);
  });
});

describe('the current step carries its link', () => {
  it('gives the link of the current step only', () => {
    const steps = [{ n: 'a' }, { n: 'b', url: 'https://youtu.be/b' }, { n: 'c' }];
    expect(stepInfo({ steps, step: 2 })!.url).toBe('https://youtu.be/b');
    expect(stepInfo({ steps, step: 3 })).not.toHaveProperty('url');
    expect(stepInfo({ steps, step: 2 })!.steps).toEqual(steps);
  });
});

describe('editor text: one step per line, the link last', () => {
  const steps = [{ n: 'a' }, { n: 'Hand-on-wall', url: 'https://youtu.be/b' }, { n: 'c d', url: 'https://x.y/z?q=1' }];
  it('shows the link after the name and round-trips', () => {
    expect(stepsText(steps)).toBe('a\nHand-on-wall https://youtu.be/b\nc d https://x.y/z?q=1');
    expect(parseStepsText(stepsText(steps))).toEqual(steps);
    expect(stepsText(undefined)).toBe('');
  });
  it('reads a space or a bar before the link, collapses spaces, drops blank lines', () => {
    expect(parseStepsText(' a  b |  https://x.y/1 \r\n\r\n  c   https://x.y/2\nd')).toEqual([{ n: 'a b', url: 'https://x.y/1' }, { n: 'c', url: 'https://x.y/2' }, { n: 'd' }]);
  });
  it('only a trailing http(s) word is a link; a link alone is a nameless step', () => {
    expect(parseStepsText('see https://x.y now')).toEqual([{ n: 'see https://x.y now' }]);
    expect(parseStepsText('https://x.y/only')).toEqual([{ n: '', url: 'https://x.y/only' }]);
  });
  it('says why steps cannot be saved', () => {
    expect(stepsError([])).toBeNull();
    expect(stepsError(FIVE)).toBeNull();
    expect(stepsError([{ n: 'one' }])).toMatch(/at least 2/);
    expect(stepsError(Array.from({ length: MAX_STEPS + 1 }, () => ({ n: 'a' })))).toMatch(/12/);
    expect(stepsError([{ n: 'a' }, { n: 'x'.repeat(MAX_STEP_LEN + 1) }])).toMatch(/step 2 under 61/);
    expect(stepsError(parseStepsText('a\nhttps://x.y/only'))).toMatch(/Give step 2 a name/);
    expect(stepsError(parseStepsText('a\nb ftp://x.y/v'))).toMatch(/Step 2: video link/);
    expect(stepsError(parseStepsText('a\nb www.youtube.com/v'))).toMatch(/Step 2: video link/);
    expect(stepsError(parseStepsText('a\nb http://x.y/1 http://x.y/2'))).toMatch(/one video link per step/);
    expect(stepsError([{ n: 'only one' }], { count: false })).toBeNull(); // the count is checked on Save only
    expect(stepsError([{ n: 'x'.repeat(MAX_STEP_LEN + 1) }], { count: false })).toMatch(/under 61/);
    expect(stepsError(parseStepsText('a\nb https://x.y/v'))).toBeNull();
  });
});

describe('the current step follows its name', () => {
  const before = [{ n: 'a' }, { n: 'b' }, { n: 'c' }, { n: 'd' }];
  it('stays on its step when others move, are added or removed', () => {
    expect(followStep(before, 3, before)).toBe(3);
    expect(followStep(before, 3, [{ n: 'c' }, { n: 'a' }, { n: 'b' }, { n: 'd' }])).toBe(1);
    expect(followStep(before, 3, [{ n: 'b' }, { n: 'c' }, { n: 'd' }])).toBe(2);
    expect(followStep(before, 3, [{ n: 'new' }, ...before])).toBe(4);
  });
  it('ignores case and a changed link, and picks the nearest of two equal names', () => {
    expect(followStep(before, 2, [{ n: 'a' }, { n: 'B', url: 'https://x.y' }, { n: 'c' }])).toBe(2);
    expect(followStep([{ n: 'x' }, { n: 'a' }, { n: 'a' }], 3, [{ n: 'a' }, { n: 'a' }, { n: 'z' }])).toBe(2);
  });
  it('a renamed or removed step keeps the same number, within the list', () => {
    expect(followStep(before, 3, [{ n: 'a' }, { n: 'b' }, { n: 'C2' }, { n: 'd' }])).toBe(3);
    expect(followStep(before, 4, [{ n: 'a' }, { n: 'b' }])).toBe(2);
    expect(followStep(undefined, undefined, before)).toBe(1);
  });
});

describe('a stretch with steps (sync, import and the API all clean it with normStretchItem)', () => {
  const base = { id: 'pistol', n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary' };
  it('keeps steps and the current step, so a round trip is lossless', () => {
    const once = normStretchItem({ ...base, steps: FIVE, step: 3 })!;
    expect(once).toMatchObject({ steps: FIVE, step: 3 });
    expect(normStretchItem(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });
  it('drops bad steps and a step with no list, and clamps a step past the end', () => {
    expect(normStretchItem({ ...base, steps: ['one'], step: 2 })).not.toHaveProperty('steps');
    expect(normStretchItem({ ...base, steps: ['one'], step: 2 })).not.toHaveProperty('step');
    expect(normStretchItem({ ...base, step: 2 })).not.toHaveProperty('step');
    expect(normStretchItem({ ...base, steps: FIVE, step: 40 })!.step).toBe(5);
    expect(normStretchItem({ ...base, steps: FIVE, step: 1 })).not.toHaveProperty('step');
  });
  it('reads steps PR 1104 stored as plain strings and stores objects, with links kept', () => {
    const old = normStretchItem({ ...base, steps: NAMES, step: 2 })!;
    expect(old.steps).toEqual(FIVE);
    const linked = normStretchItem({ ...base, steps: [{ n: 'a', url: 'https://youtu.be/a' }, { n: 'b' }] })!;
    expect(linked.steps).toEqual([{ n: 'a', url: 'https://youtu.be/a' }, { n: 'b' }]);
    expect(normStretchItem(JSON.parse(JSON.stringify(linked)))).toEqual(linked);
  });
  it('leaves an old stretch exactly as it was', () => {
    expect(normStretchItem(base)).toEqual({ id: 'pistol', n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary' });
  });
});
