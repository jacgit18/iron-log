import { describe, expect, it } from 'vitest';
import { normStretchItem } from './listItems.js';
import { blankRow, clampStep, progFields, progInfo, progStepName, MAX_STEPS, MAX_STEP_LEN, movedStep, moveRow, normSteps, rowsError, rowsToSteps, numberAfterRemoving, splitPastedLink, stepAfterEdit, stepFields, stepInfo, stepsError, stepsToRows } from './stretchSteps.js';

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
    expect(i).toMatchObject({ step: 4, total: 5, name: 'TRX Assisted Pistol Squat', first: false, last: false });
    expect(i.url).toBeUndefined();
    expect(stepInfo({ steps: FIVE })).toMatchObject({ step: 1, first: true });
    expect(stepInfo({ steps: FIVE, step: 50 })).toMatchObject({ step: 5, last: true });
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

const row = (key: number, n: string, url = '') => ({ key, n, url });

describe('editor rows', () => {
  const steps = [{ n: 'a' }, { n: 'Hand-on-wall', url: 'https://youtu.be/b' }, { n: 'c d', url: 'https://x.y/z?q=1' }];
  it('shows the steps as rows with keys and round-trips', () => {
    expect(stepsToRows(steps)).toEqual([row(1, 'a'), row(2, 'Hand-on-wall', 'https://youtu.be/b'), row(3, 'c d', 'https://x.y/z?q=1')]);
    expect(rowsToSteps(stepsToRows(steps))).toEqual(steps);
    expect(stepsToRows(undefined)).toEqual([]);
    expect(blankRow(7)).toEqual(row(7, ''));
  });
  it('ignores a row with nothing in it, trims and collapses spaces', () => {
    expect(rowsToSteps([row(1, '  a   b '), row(2, '  ', ' '), row(3, 'c', ' https://x.y/1 ')])).toEqual([{ n: 'a b' }, { n: 'c', url: 'https://x.y/1' }]);
  });
  it('moves a row up or down and stops at the ends', () => {
    const r = [row(1, 'a'), row(2, 'b'), row(3, 'c')];
    expect(moveRow(r, 1, -1).map(x => x.n)).toEqual(['b', 'a', 'c']);
    expect(moveRow(r, 1, 1).map(x => x.n)).toEqual(['a', 'c', 'b']);
    expect(moveRow(r, 0, -1)).toBe(r);
    expect(moveRow(r, 2, 1)).toBe(r);
    expect(r.map(x => x.n)).toEqual(['a', 'b', 'c']); // never changes the list it was given
  });
  it('says why rows cannot be saved, numbering them as shown', () => {
    expect(rowsError([])).toBeNull();
    expect(rowsError([row(1, ''), row(2, '')])).toBeNull(); // all empty: no steps
    expect(rowsError([row(1, 'a'), row(2, 'b', 'https://x.y/v')])).toBeNull();
    expect(rowsError([row(1, 'only one')])).toMatch(/at least 2/);
    expect(rowsError([row(1, 'only one')], { count: false })).toBeNull(); // the count is checked on Save only
    expect(rowsError(Array.from({ length: MAX_STEPS + 1 }, (_, i) => row(i, 'a')))).toMatch(/12/);
    expect(rowsError([row(1, 'a'), row(2, ''), row(3, '', 'https://x.y/only')])).toMatch(/Give step 3 a name/);
    expect(rowsError([row(1, 'a'), row(2, 'x'.repeat(MAX_STEP_LEN + 1))])).toMatch(/step 2 under 61/);
    expect(rowsError([row(1, 'a'), row(2, 'b', 'ftp://x.y/v')])).toMatch(/Step 2: video link should start with http/);
    expect(rowsError([row(1, 'a'), row(2, 'b', 'www.youtube.com/v')])).toMatch(/Step 2: video link should start/);
    expect(rowsError([row(1, 'a'), row(2, 'b', 'Https://youtu.be/v')])).toBeNull(); // a phone's capital H
    expect(rowsError([row(1, 'a'), row(2, 'b', 'https://x.y/a b')])).toMatch(/Step 2: video link should start/);
    expect(rowsError([row(1, 'a'), row(2, 'Re: www.x.y or ftp://z')])).toBeNull(); // only an http(s) link is refused in a name
    expect(rowsError([row(1, 'a'), row(2, 'b', 'https://x.y/' + 'z'.repeat(500))])).toMatch(/Step 2: video link is too long/);
    expect(rowsError([row(1, 'a'), row(2, 'see https://x.y/v')])).toMatch(/Step 2: put the video link in its own box/);
  });
});

describe('the store check on steps', () => {
  it('says why steps cannot be saved', () => {
    expect(stepsError([])).toBeNull();
    expect(stepsError(FIVE)).toBeNull();
    expect(stepsError([{ n: 'one' }])).toMatch(/at least 2/);
    expect(stepsError(Array.from({ length: MAX_STEPS + 1 }, () => ({ n: 'a' })))).toMatch(/12/);
    expect(stepsError([{ n: 'a' }, { n: 'x'.repeat(MAX_STEP_LEN + 1) }])).toMatch(/step 2 under 61/);
    expect(stepsError([{ n: 'a' }, { n: '' , url: 'https://x.y/only' }])).toMatch(/Give step 2 a name/);
    expect(stepsError([{ n: 'a' }, { n: 'b', url: 'ftp://x.y/v' }])).toMatch(/Step 2: video link/);
    expect(stepsError([{ n: 'a' }, { n: 'b http://x.y/1' }])).toMatch(/own box/);
    expect(stepsError([{ n: 'a' }, { n: 'b HTTPS://x.y/1' }])).toMatch(/own box/);
    expect(stepsError([{ n: 'Re: www.x.y' }, { n: 'see ftp://z' }])).toBeNull(); // a name saved before step rows never blocks a later save
    expect(stepsError([{ n: 'a' }, { n: 'b', url: 'Https://x.y/v' }])).toBeNull();
    expect(stepsError([{ n: 'only one' }], { count: false })).toBeNull();
    expect(stepsError([{ n: 'a' }, { n: 'b', url: 'https://x.y/v' }])).toBeNull();
  });
});

describe('a removed current row and a pasted link', () => {
  it('keeps the number counting only rows that are not empty above it', () => {
    const r = [row(1, ''), row(2, 'a'), row(3, 'b'), row(4, 'c')];
    expect(numberAfterRemoving(r, 2)).toBe(2); // blank dropped on Save: b was step 2, so step 2 is now c
    expect(numberAfterRemoving(r, 0)).toBe(1);
    expect(numberAfterRemoving([row(1, 'a'), row(2, '  ', ' '), row(3, 'b')], 2)).toBe(2);
  });
  it('moves a pasted link out of the name and keeps the rest of the text', () => {
    expect(splitPastedLink('https://youtu.be/abc')).toEqual({ name: '', url: 'https://youtu.be/abc' });
    expect(splitPastedLink('Hand-on-wall  Https://youtu.be/abc?t=1 ')).toEqual({ name: 'Hand-on-wall', url: 'Https://youtu.be/abc?t=1' });
    expect(splitPastedLink('see https://x.y/v now')).toEqual({ name: 'see now', url: 'https://x.y/v' });
    expect(splitPastedLink('just a name')).toBeNull();
    expect(splitPastedLink('ftp://x.y')).toBeNull();
  });
  it('keeps a long link whole in a step', () => {
    const url = 'https://x.y/' + 'z'.repeat(100);
    expect(normSteps([{ n: 'a', url }, 'b'])![0].url).toBe(url);
    expect(normSteps([{ n: 'a', url: 'Https://x.y/v' }, 'b'])![0].url).toBe('Https://x.y/v');
  });
});

describe('the current step follows its row', () => {
  const rows = [row(1, 'a'), row(2, 'b'), row(3, 'c'), row(4, 'd')];
  it('stays on its row when rows are moved, added or removed', () => {
    expect(stepAfterEdit(rows, 3, 3)).toBe(3);
    expect(stepAfterEdit(moveRow(moveRow(rows, 2, -1), 1, -1), 3, 3)).toBe(1);
    expect(stepAfterEdit(rows.filter(r => r.key !== 1), 3, 3)).toBe(2);
    expect(stepAfterEdit([row(9, 'new'), ...rows], 3, 3)).toBe(4);
  });
  it('follows the row by identity even when it is renamed or two rows share a name', () => {
    expect(stepAfterEdit([row(1, 'x'), row(2, 'x'), row(3, 'x')], 3, 1)).toBe(3);
    expect(stepAfterEdit([row(1, 'a'), row(2, 'renamed'), row(3, 'c')], 2, 2)).toBe(2);
  });
  it('empty rows do not count; a removed current row keeps its number, within the list', () => {
    expect(stepAfterEdit([row(5, ''), row(1, 'a'), row(2, 'b')], 2, 2)).toBe(2);
    expect(stepAfterEdit(rows.filter(r => r.key !== 3), null, 3)).toBe(3);
    expect(stepAfterEdit(rows.filter(r => r.key !== 4), null, 4)).toBe(3);
    expect(stepAfterEdit([row(1, 'a'), row(2, 'b')], null, 9)).toBe(2);
    expect(stepAfterEdit([], null, 1)).toBe(1);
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

describe('progression steps on an exercise (brief exercise-progression-steps)', () => {
  const PULL = ['Dead hang', 'Scapular pull-up', 'Negative pull-up', 'Band-assisted pull-up', 'Pull-up'].map(n => ({ n }));
  it('progFields stores prog on step 1, adds progAt past it, and nothing for fewer than two steps', () => {
    expect(progFields(PULL, 1)).toEqual({ prog: PULL });
    expect(progFields(PULL, 3)).toEqual({ prog: PULL, progAt: 3 });
    expect(progFields(PULL, 99)).toEqual({ prog: PULL, progAt: 5 });
    expect(progFields([{ n: 'only' }], 1)).toEqual({});
    expect(progFields(undefined, 4)).toEqual({});
  });
  it('progInfo and progStepName read the current step, and are nothing for an exercise without steps', () => {
    expect(progStepName({ prog: PULL })).toBe('Dead hang');
    expect(progStepName({ prog: PULL, progAt: 4 })).toBe('Band-assisted pull-up');
    expect(progInfo({ prog: PULL, progAt: 2 })).toMatchObject({ step: 2, total: 5, first: false, last: false });
    expect(progStepName({})).toBeUndefined();
    expect(progStepName(null)).toBeUndefined();
  });
});
