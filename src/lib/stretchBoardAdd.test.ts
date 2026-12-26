import { describe, expect, it } from 'vitest';
import { normStretchItem } from '../shared/listItems.js';
import type { Stretch, StretchExperiment, StretchWeek } from '../types.ts';
import { dayTally, groupsOf, HOW_OFTEN, howOften, howToFields, moveLibraryOnly, normStretches, onDay, pickDaysError, stretchDaysLabel } from './stretches.js';

const S = (id: string, tier: Stretch['tier'], extra: Partial<Stretch> = {}): Stretch => ({ id, n: id.toUpperCase(), group: 'G', tier, ...extra });
const week: StretchWeek = { done: {}, skipped: {}, extra: [] };

describe('Pick days: the day filter', () => {
  it('a stretch on Mon Wed Fri shows only those days; every day and once in a while behave as before', () => {
    const mwf = S('a', 'primary', { days: [1, 3, 5] });
    expect([0, 1, 2, 3, 4, 5, 6].filter(d => onDay(mwf, d))).toEqual([1, 3, 5]);
    expect([0, 1, 2, 3, 4, 5, 6].every(d => onDay(S('b', 'primary'), d))).toBe(true);
    expect(onDay(S('c', 'secondary'), 1)).toBe(false); // once in a while sits under the daily ones and is not counted
  });
  it('groupsOf and the day tally follow the picked days', () => {
    const items = [S('a', 'primary', { days: [1] }), S('b', 'primary'), S('c', 'secondary')];
    expect(groupsOf(items, 'primary', 1)[0]!.items.map(i => i.id)).toEqual(['a', 'b']);
    expect(groupsOf(items, 'primary', 2)[0]!.items.map(i => i.id)).toEqual(['b']);
    expect(groupsOf(items, 'primary')[0]!.items.map(i => i.id)).toEqual(['a', 'b']); // no day: all of the tier (the old call)
    expect(groupsOf(items, 'secondary', 2)[0]!.items.map(i => i.id)).toEqual(['c']);
    expect(dayTally(items, week, 1).total).toBe(2);
    expect(dayTally(items, week, 2).total).toBe(1);
  });
  it('a day with no stretch on it is not "full"', () => {
    expect(dayTally([S('a', 'primary', { days: [1] })], week, 2)).toMatchObject({ total: 0, full: false });
  });
});

describe('How often', () => {
  it('reads and writes the three choices', () => {
    expect(HOW_OFTEN.map(([k]) => k)).toEqual(['every', 'sometimes', 'days']);
    expect(howOften(S('a', 'primary'))).toBe('every');
    expect(howOften(S('a', 'secondary'))).toBe('sometimes');
    expect(howOften(S('a', 'primary', { days: [2] }))).toBe('days');
    expect(howToFields('every', [1])).toEqual({ tier: 'primary' });
    expect(howToFields('sometimes', [1])).toEqual({ tier: 'secondary' });
    expect(howToFields('days', [3, 1])).toEqual({ tier: 'primary', days: [1, 3] });
    expect(stretchDaysLabel(S('a', 'primary', { days: [1, 3, 5] }))).toBe('Mon, Wed, Fri');
    expect(stretchDaysLabel(S('a', 'primary'))).toBeNull();
  });
  it('Pick days needs at least one day', () => {
    expect(pickDaysError('days', [])).toBe('Pick at least one day.');
    expect(pickDaysError('days', [2])).toBeNull();
    expect(pickDaysError('every', [])).toBeNull();
  });
});

describe('the days field in a stored stretch', () => {
  it('is cleaned: whole numbers 0 to 6, sorted, no repeats; none or all seven is no list; only for tier primary', () => {
    const n = (days: unknown, tier = 'primary') => normStretchItem({ id: 'a', n: 'A', tier, days });
    expect(n([5, 1, 1, 9, -1, 2.5, 'x'])?.days).toEqual([1, 5]);
    expect(n([])).not.toHaveProperty('days');
    expect(n([0, 1, 2, 3, 4, 5, 6])).not.toHaveProperty('days');
    expect(n('mon')).not.toHaveProperty('days');
    expect(n([1], 'secondary')).not.toHaveProperty('days');
  });
  it('an old stretch without it loads as before', () => {
    expect(normStretchItem({ id: 'a', n: 'A', tier: 'primary', group: 'G' })).toEqual({ id: 'a', n: 'A', group: 'G', tier: 'primary' });
  });
});

describe('Library only is retired: the move to Stretches to try', () => {
  const doc = { items: [S('keep', 'primary'), S('lib1', '', { url: 'https://youtu.be/x', note: 'n', group: 'Back' }), S('lib2', '', { group: 'Other' })], experiments: [{ id: 'e1', n: 'Pigeon' }] };
  it('moves tier "" stretches to the try list, tagged, with their link, note and group; none lost or duplicated', () => {
    const d = normStretches(doc);
    expect(d.items.map(i => i.id)).toEqual(['keep']);
    expect(d.experiments).toEqual([
      { id: 'e1', n: 'Pigeon' },
      { id: 'lib1', n: 'LIB1', url: 'https://youtu.be/x', note: 'n', group: 'Back', fromLibrary: true },
      { id: 'lib2', n: 'LIB2', fromLibrary: true },
    ]);
  });
  it('is stable: a second pass changes nothing, so a stale device writing tier "" again does not duplicate', () => {
    const once = normStretches(doc);
    expect(normStretches(once)).toEqual(once);
    expect(normStretches({ items: [...once.items, S('lib1', '')], experiments: once.experiments }).experiments).toHaveLength(3);
  });
  it('keeps one entry when the name is already on the try list or the board, and renames a clashing id', () => {
    const exps: StretchExperiment[] = [{ id: 'lib1', n: 'Other name' }, { id: 'e2', n: 'lib2' }];
    const d = moveLibraryOnly([S('lib1', ''), S('lib2', ''), S('x', 'primary')], exps);
    expect(d.experiments.map(e => e.id)).toEqual(['lib1', 'e2', 'lib1-2']);
    expect(d.experiments.find(e => e.id === 'lib1-2')?.n).toBe('LIB1');
    expect(d.experiments).toHaveLength(3); // LIB2 matched "lib2" already on the list
  });
  it('loses nothing: steps, current step and catalog id come along with the link and note', () => {
    const steps = [{ n: 'Step one', url: 'https://youtu.be/a' }, { n: 'Step two' }];
    const d = moveLibraryOnly([S('lib1', '', { url: 'https://youtu.be/x', note: 'n', steps, step: 2, catalogId: 'c:stretch:one' } as Partial<Stretch>)], []);
    expect(d.experiments).toEqual([{ id: 'lib1', n: 'LIB1', url: 'https://youtu.be/x', note: 'n', fromLibrary: true, group: 'G', catalogId: 'c:stretch:one', steps, step: 2 }]);
  });
  it('on a name match it merges: the stretch already there keeps its values and takes the link, note and steps it lacks', () => {
    const steps = [{ n: 'A' }, { n: 'B' }];
    const lib = S('lib1', '', { url: 'https://youtu.be/lib', note: 'from library', steps, step: 2 } as Partial<Stretch>);
    const onTry = moveLibraryOnly([lib], [{ id: 'e1', n: 'lib1', note: 'mine' }]);
    expect(onTry.experiments).toEqual([{ id: 'e1', n: 'lib1', note: 'mine', url: 'https://youtu.be/lib', steps, step: 2 }]);
    const onBoard = moveLibraryOnly([lib, S('lib1b', 'primary', { n: 'Lib1', url: 'https://youtu.be/own' })], []);
    expect(onBoard.experiments).toEqual([]);
    expect(onBoard.items).toHaveLength(1);
    expect(onBoard.items[0]).toMatchObject({ url: 'https://youtu.be/own', note: 'from library', steps, step: 2 });
  });
  it('a stretch that arrives with steps keeps them through cleaning', async () => {
    const { normStretchExperimentItem } = await import('../shared/listItems.js');
    const e = normStretchExperimentItem({ id: 'a', n: 'A', catalogId: 'c:stretch:one', steps: [{ n: 'One' }, { n: 'Two' }], step: 2 });
    expect(e).toMatchObject({ catalogId: 'c:stretch:one', steps: [{ n: 'One' }, { n: 'Two' }], step: 2 });
  });
  it('a doc with nothing to move is returned as it is', () => {
    const items = [S('a', 'primary')];
    expect(moveLibraryOnly(items, [])).toEqual({ items, experiments: [] });
  });
  it('the experiment tag survives cleaning', async () => {
    const { normStretchExperimentItem } = await import('../shared/listItems.js');
    expect(normStretchExperimentItem({ id: 'a', n: 'A', fromLibrary: true })).toEqual({ id: 'a', n: 'A', fromLibrary: true });
    expect(normStretchExperimentItem({ id: 'a', n: 'A', fromLibrary: 'yes' })).toEqual({ id: 'a', n: 'A' });
  });
});
