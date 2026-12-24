import { describe, expect, it } from 'vitest';
import { normStretchItem } from './listItems.js';
import { clampStep, MAX_STEPS, MAX_STEP_LEN, movedStep, normSteps, parseStepsText, stepFields, stepInfo, stepLabel, stepsError, stepsText } from './stretchSteps.js';

const FIVE = ['Box Elevated Lowering pistol squat', 'Box Elevated Raising pistol squat', 'Hand-on-wall pistol squat', 'TRX Assisted Pistol Squat', 'Barbell Pistol Squat'];

describe('normSteps', () => {
  it('trims, collapses spaces, drops blanks and non-strings', () => {
    expect(normSteps(['  a  b ', '', '   ', 3, null, 'c'])).toEqual(['a b', 'c']);
  });
  it('is no progression under two steps or when not a list', () => {
    expect(normSteps(['only one'])).toBeUndefined();
    expect(normSteps([])).toBeUndefined();
    expect(normSteps('a\nb')).toBeUndefined();
    expect(normSteps(undefined)).toBeUndefined();
  });
  it('caps the count and the length', () => {
    expect(normSteps(Array.from({ length: 30 }, (_, i) => `s${i}`))).toHaveLength(MAX_STEPS);
    expect(normSteps(['x'.repeat(200), 'y'])![0]).toHaveLength(MAX_STEP_LEN);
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
    expect(stepFields(undefined, 3)).toEqual({});
  });
  it('describes the current step for the board', () => {
    const i = stepInfo({ steps: FIVE, step: 4 })!;
    expect(i).toMatchObject({ step: 4, total: 5, name: 'TRX Assisted Pistol Squat', pct: 80, first: false, last: false });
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

describe('editor text', () => {
  it('round-trips one step per line', () => {
    expect(parseStepsText(stepsText(FIVE))).toEqual(FIVE);
    expect(parseStepsText(' a \r\n\r\n  b   c ')).toEqual(['a', 'b c']);
    expect(stepsText(undefined)).toBe('');
  });
  it('says why lines cannot be saved', () => {
    expect(stepsError([])).toBeNull();
    expect(stepsError(FIVE)).toBeNull();
    expect(stepsError(['one'])).toMatch(/at least 2/);
    expect(stepsError(Array.from({ length: MAX_STEPS + 1 }, () => 'a'))).toMatch(/12/);
    expect(stepsError(['a', 'x'.repeat(MAX_STEP_LEN + 1)])).toMatch(/under 61/);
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
  it('leaves an old stretch exactly as it was', () => {
    expect(normStretchItem(base)).toEqual({ id: 'pistol', n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary' });
  });
});
