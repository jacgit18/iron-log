import { describe, it, expect } from 'vitest';
import { BUILTIN } from './data.js';
import { DEFAULT_CFG } from './logic.js';
import { hiddenWeekLine, hiddenWeekState, modeChangeNotice } from './hiddenWeekState.js';

const progs = { A: BUILTIN.A, B: BUILTIN.B };
const idA = BUILTIN.A.days[0].slots[0].id || 'A-d1s1';
const idB = BUILTIN.B.days[0].slots[0].id || 'B-d1s1';
const wk = (o: object = {}) => ({ done: {}, skipped: {}, moved: {}, ph: {}, ...o });
const KEY = '2026-12-28';

describe('hiddenWeekState', () => {
  it('names the other program when a shown card owns none of the week\'s ticks', () => {
    expect(hiddenWeekState(wk({ done: { [idB]: true } }), BUILTIN.A, 'A', progs, KEY)).toEqual({ prog: 'B', cards: 1 });
  });
  it('counts ticks of one item, skips, moves and phase picks, one card once', () => {
    const w = wk({ done: { [`${idB}#0`]: true }, skipped: { [idB]: true }, moved: { [idB]: 3 }, ph: { [`${idB}:0`]: 'hyp' } });
    expect(hiddenWeekState(w, BUILTIN.A, 'A', progs, KEY)).toEqual({ prog: 'B', cards: 1 });
  });
  it('is null when the shown program owns everything, or the week is empty', () => {
    expect(hiddenWeekState(wk({ done: { [idA]: true } }), BUILTIN.A, 'A', progs, KEY)).toBeNull();
    expect(hiddenWeekState(wk(), BUILTIN.A, 'A', progs, KEY)).toBeNull();
  });
  it('does not call a card no program has any more "the other program"', () => {
    expect(hiddenWeekState(wk({ done: { 'B-gone9': true }, moved: { 'A-gone9': 2 } }), BUILTIN.A, 'A', progs, KEY)).toBeNull();
    expect(hiddenWeekState(wk({ done: { 'B-gone9': true, [idB]: true } }), BUILTIN.A, 'A', progs, KEY)).toEqual({ prog: 'B', cards: 1 });
  });
  it('works the other way round', () => {
    expect(hiddenWeekState(wk({ done: { [idA]: true } }), BUILTIN.B, 'B', progs, KEY)).toEqual({ prog: 'A', cards: 1 });
  });
  it('does not write to the week', () => {
    const w = wk({ done: { [idB]: true }, moved: { [idB]: 2 } }); const before = structuredClone(w);
    hiddenWeekState(w, BUILTIN.A, 'A', progs, KEY);
    expect(w).toEqual(before);
  });
});

describe('texts', () => {
  it('line and notice use the program names', () => {
    expect(hiddenWeekLine(DEFAULT_CFG, { prog: 'B', cards: 2 })).toBe('This week has ticks and moves from Program B, which is not showing. Change Program mode to show them.');
    expect(hiddenWeekLine(DEFAULT_CFG, null)).toBe('');
    expect(modeChangeNotice(DEFAULT_CFG, 'mode', 'B', 'A')).toEqual({ verb: 'Program mode changed.', text: 'This week now shows Program A; ticks and moves made on Program B are hidden' });
    expect(modeChangeNotice(DEFAULT_CFG, 'week', 'A', 'B').verb).toBe('Program changed for this week.');
  });
});
