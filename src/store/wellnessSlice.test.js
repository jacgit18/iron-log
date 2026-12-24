import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { clearStorage, saved } from '../test/browserStubs.js';

let useAppStore; const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(async () => {
  clearStorage();
  const { DEFAULT_STRETCHES, normStretchWeek } = await import('../lib/stretches.js');
  const { normSupplements } = await import('../lib/water.js');
  useAppStore.setState({ stretches: structuredClone(DEFAULT_STRETCHES), stretchExps: [], strWeek: normStretchWeek(null), supp: normSupplements(null), modal: null });
});

describe('stretches', () => {
  it('ticks a stretch for one day and saves the week', () => {
    st().setStretchDone(2, 'scarecrow', true);
    expect(st().strWeek.done).toEqual({ '2:scarecrow': true });
    expect(saved('stretchweeks/' + st().weekKey()).done).toEqual({ '2:scarecrow': true });
    st().setStretchDone(2, 'scarecrow', false);
    expect(st().strWeek.done).toEqual({});
  });
  it('skipping a day writes no warm-up ticks, so Undo skip brings back exactly the stored ones (the board shows a skipped day as done)', async () => {
    const { warmKey, warmShownDone } = await import('../lib/stretches.js');
    st().setStretchDone(2, warmKey('a'), true); // only a is ticked before the skip
    const before = structuredClone(st().strWeek.done);
    st().skipStretchDay(2, true);
    expect(st().strWeek.done).toEqual(before); // the skip stored no tick for b
    expect(warmShownDone(st().strWeek, 2, 'a')).toBe(true);
    expect(warmShownDone(st().strWeek, 2, 'b')).toBe(true); // shown done only because the day is skipped
    st().skipStretchDay(2, false);
    expect(st().strWeek.done).toEqual(before);
    expect(warmShownDone(st().strWeek, 2, 'a')).toBe(true);
    expect(warmShownDone(st().strWeek, 2, 'b')).toBe(false);
  });
  it('ticks a warm-up item for one day without counting it toward the stretches', async () => {
    const { warmKey, isStretchDone, dayTally } = await import('../lib/stretches.js');
    st().setStretchDone(2, warmKey('shadow'), true);
    expect(st().strWeek.done).toEqual({ '2:warm:shadow': true });
    expect(isStretchDone(st().strWeek, 2, warmKey('shadow'))).toBe(true);
    expect(isStretchDone(st().strWeek, 3, warmKey('shadow'))).toBe(false);
    expect(dayTally(st().stretches, st().strWeek, 2).done).toBe(0);
    st().setStretchDone(2, warmKey('shadow'), false);
  });
  it('adds, edits and deletes a library stretch, and rejects a duplicate name or bad link', () => {
    expect(st().saveStretch({ n: 'Cossack Squat', group: 'Squatting', tier: 'primary', url: 'https://youtu.be/x' })).toBeNull();
    const item = st().stretches.find(i => i.n === 'Cossack Squat');
    expect(item).toMatchObject({ id: 'cossack-squat', group: 'Squatting', tier: 'primary' });
    expect(st().saveStretch({ n: 'cossack squat' })).toMatch(/already/);
    expect(st().saveStretch({ n: 'New one', url: 'nope' })).toMatch(/https/);
    expect(st().saveStretch({ id: item.id, n: 'Cossack Squat', group: 'Squatting', tier: 'secondary' })).toBeNull();
    expect(st().stretches.find(i => i.id === item.id).tier).toBe('secondary');
    expect(st().saveStretch({ id: item.id, n: 'Cossack Squat', group: 'Squatting', tier: '' })).toBeNull(); // Library only is retired: anything else is every day
    expect(st().stretches.find(i => i.id === item.id).tier).toBe('primary');
    st().setStretchDone(0, item.id, true);
    st().deleteStretch(item.id);
    expect(st().stretches.find(i => i.id === item.id)).toBeUndefined();
    expect(st().strWeek.done).toEqual({});
    expect(saved('stretches/main').items.some(i => i.id === item.id)).toBe(false);
  });
  // Pick days (brief stretch-board-add-no-library): tier primary with a day list; none ticked is refused, all seven is every day.
  it('saves Pick days as a sorted day list, refuses none, and drops the list for every day, all seven or once in a while', () => {
    expect(st().saveStretch({ n: 'Day Pick', tier: 'primary', days: [5, 1, 3, 3] })).toBeNull();
    const item = st().stretches.find(i => i.n === 'Day Pick');
    expect(item).toMatchObject({ tier: 'primary', days: [1, 3, 5] });
    expect(saved('stretches/main').items.find(i => i.id === item.id).days).toEqual([1, 3, 5]);
    expect(st().saveStretch({ id: item.id, n: 'Day Pick', tier: 'primary', days: [] })).toBe('Pick at least one day.');
    expect(st().stretches.find(i => i.id === item.id).days).toEqual([1, 3, 5]);
    expect(st().saveStretch({ id: item.id, n: 'Day Pick', tier: 'primary', days: [0, 1, 2, 3, 4, 5, 6] })).toBeNull();
    expect('days' in st().stretches.find(i => i.id === item.id)).toBe(false);
    expect(st().saveStretch({ id: item.id, n: 'Day Pick', tier: 'secondary', days: [2] })).toBeNull();
    expect('days' in st().stretches.find(i => i.id === item.id)).toBe(false);
  });
  it('saves a new stretch picked from the catalog in the sheet with its id and name, the tier and group chosen there (ADR 036)', () => {
    const calf = { id: 'c:fedb:Calf_Stretch', name: 'Calf Stretch', data: { muscles: { p: ['calves'] } } };
    expect(st().saveStretch({ n: 'whatever typed', cat: calf, group: 'Calves', tier: 'primary', note: 'wall' })).toBeNull();
    const item = st().stretches.find(i => i.catalogId === calf.id);
    expect(item).toMatchObject({ n: 'Calf Stretch', group: 'Calves', tier: 'primary', note: 'wall', catalogId: calf.id });
    expect(st().saveStretch({ n: '', cat: calf, tier: 'primary' })).toBe('Already in your stretches.');
    expect(st().saveStretch({ n: '', cat: { ...calf, id: 'c:FEDB:bad id' } })).toMatch(/can’t be added/);
    expect(st().saveStretch({ n: '', cat: { ...calf, id: 'c:fedb:Other' } })).toBe('Another stretch already has that name.');
    // editing keeps it a catalog stretch; a cat sent with an edit is ignored
    expect(st().saveStretch({ id: item.id, n: 'Calf Stretch', cat: { ...calf, id: 'c:fedb:Other', name: 'Other' }, group: 'Legs', tier: '' })).toBeNull();
    expect(st().stretches.find(i => i.id === item.id)).toMatchObject({ n: 'Calf Stretch', catalogId: calf.id, group: 'Legs' });
  });
  it('Undo puts a deleted stretch back in its place with this week’s ticks', () => {
    const before = st().stretches.map(i => i.id); const id = before[1];
    st().setStretchDone(0, id, true); st().setStretchDone(3, id, true); st().setStretchDone(0, before[0], true);
    const done = { ...st().strWeek.done };
    st().deleteStretch(id);
    expect(st().removed).toMatchObject({ scope: 'stretches' });
    st().undoRemoved();
    expect(st().stretches.map(i => i.id)).toEqual(before);
    expect(st().strWeek.done).toEqual(done);
    expect(saved('stretches/main').items.map(i => i.id)).toEqual(before);
  });
  it('adds an experiment to a day and removes it again with its check-off', () => {
    expect(st().saveStretchExp({ n: 'Frog Stretch', note: 'try' })).toBeNull();
    const e = st().stretchExps[0];
    expect(st().addStretchToDay(e.id, 3)).toBe(true);
    const x = st().strWeek.extra[0]; expect(x).toMatchObject({ day: 3, n: 'Frog Stretch' });
    st().setStretchDone(3, x.id, true);
    st().removeStretchExtra(x.id);
    expect(st().strWeek).toEqual({ done: {}, skipped: {}, extra: [] });
    st().deleteStretchExp(e.id);
    expect(st().stretchExps).toEqual([]);
  });
  it('refuses a stretch experiment that is already on the list or already in your stretches', () => {
    expect(st().saveStretchExp({ n: 'Frog Stretch' })).toBeNull();
    expect(st().saveStretchExp({ n: ' frog  stretch ' })).toMatch(/already on the Stretches to try list/);
    const own = st().stretches[0].n;
    expect(st().saveStretchExp({ n: own.toUpperCase() })).toMatch(/already have that stretch/);
    expect(st().stretchExps).toHaveLength(1);
    const e = st().stretchExps[0]; // editing it keeps its own name
    expect(st().saveStretchExp({ id: e.id, n: 'Frog Stretch', note: 'x' })).toBeNull();
    expect(st().stretchExps).toHaveLength(1);
  });
  it('still edits an experiment whose name became one of your stretches later', () => {
    expect(st().saveStretchExp({ n: 'Frog Stretch' })).toBeNull();
    const e = st().stretchExps[0];
    st().mutateStretches(x => { x.items.push({ id: 'frog', n: 'Frog Stretch', group: 'Standing', tier: 'primary' }); });
    expect(st().saveStretchExp({ id: e.id, n: 'Frog Stretch', note: 'new note' })).toBeNull();
    expect(st().stretchExps[0].note).toBe('new note');
    expect(st().saveStretchExp({ id: e.id, n: st().stretches[0].n })).toMatch(/already have that stretch/); // renaming onto one is still refused
  });
  it('keeps the group a catalog stretch came with on the experiment, and drops a blank one', async () => {
    const { normStretchExperimentItem } = await import('../shared/listItems.js');
    expect(st().saveStretchExp({ n: 'Calf Stretch', group: ' Calves ' })).toBeNull();
    expect(st().stretchExps[0]).toMatchObject({ n: 'Calf Stretch', group: 'Calves' });
    expect(saved('stretches/main').experiments[0].group).toBe('Calves');
    const e = st().stretchExps[0];
    expect(st().saveStretchExp({ id: e.id, n: 'Calf Stretch', group: '' })).toBeNull();
    expect('group' in st().stretchExps[0]).toBe(false);
    expect(normStretchExperimentItem({ id: 'a', n: 'X', group: 'g'.repeat(60) }).group).toHaveLength(40);
    expect(normStretchExperimentItem({ id: 'a', n: 'X', group: 5 })).toEqual({ id: 'a', n: 'X' });
  });
  it('saving a stretch from a Stretches to try card moves it onto the board with the How often chosen, and Undo puts the card back', () => {
    expect(st().saveStretchExp({ n: 'Frog Stretch', url: 'https://example.com/frog', note: 'slow', group: 'Calves' })).toBeNull();
    const e = st().stretchExps[0]; const before = st().stretches.length;
    expect(st().saveStretch({ n: 'Frog Stretch', url: 'https://example.com/frog', note: 'slow', group: 'Calves', tier: 'primary', days: [1, 3], fromExp: e.id })).toBeNull();
    expect(st().stretchExps).toEqual([]);
    expect(st().stretches).toHaveLength(before + 1);
    expect(st().stretches.at(-1)).toMatchObject({ n: 'Frog Stretch', group: 'Calves', tier: 'primary', days: [1, 3], url: 'https://example.com/frog', note: 'slow' });
    expect(saved('stretches/main').experiments).toEqual([]);
    st().undoRemoved();
    expect(st().stretchExps).toEqual([e]);
    expect(st().stretches).toHaveLength(before);
  });
  it('Undo after saving from a try card also takes back the ticks the new stretch got in the week on screen', () => {
    expect(st().saveStretchExp({ n: 'Frog Stretch' })).toBeNull();
    const e = st().stretchExps[0];
    expect(st().saveStretch({ n: 'Frog Stretch', tier: 'primary', fromExp: e.id })).toBeNull();
    const id = st().stretches.at(-1).id;
    st().setStretchDone(2, id, true);
    expect(Object.keys(st().strWeek.done).some(k => k.slice(2) === id)).toBe(true);
    st().undoRemoved();
    expect(st().stretchExps).toEqual([e]);
    expect(Object.keys(st().strWeek.done).some(k => k.slice(2) === id)).toBe(false);
  });
  it('a card with steps and a catalog id keeps them when it is added to the board', () => {
    const steps = [{ n: 'One' }, { n: 'Two', url: 'https://youtu.be/b' }];
    useAppStore.setState({ stretchExps: [{ id: 'lib1', n: 'Frog Stretch', fromLibrary: true, catalogId: 'c:stretch:one', steps, step: 2 }] });
    expect(st().saveStretch({ n: 'Frog Stretch', tier: 'primary', fromExp: 'lib1', steps, step: 2 })).toBeNull();
    expect(st().stretches.at(-1)).toMatchObject({ n: 'Frog Stretch', catalogId: 'c:stretch:one', steps, step: 2 });
  });
  it('days that are not Sunday to Saturday are refused with a message; all seven is every day', () => {
    expect(st().saveStretch({ n: 'Bad Days', tier: 'primary', days: [9] })).toBe('Days must be Sunday to Saturday.');
    expect(st().saveStretch({ n: 'Bad Days', tier: 'primary', days: [1.5, 2] })).toBe('Days must be Sunday to Saturday.');
    expect(st().stretches.some(i => i.n === 'Bad Days')).toBe(false);
    expect(st().saveStretch({ n: 'Every Day', tier: 'primary', days: [6, 5, 4, 3, 2, 1, 0] })).toBeNull();
    expect('days' in st().stretches.find(i => i.n === 'Every Day')).toBe(false);
  });
  it('a refused save from a try card leaves the card on the list', () => {
    expect(st().saveStretchExp({ n: 'Frog Stretch' })).toBeNull();
    const e = st().stretchExps[0];
    expect(st().saveStretch({ n: 'Frog Stretch', tier: 'primary', days: [], fromExp: e.id })).toBe('Pick at least one day.');
    expect(st().stretchExps).toEqual([e]);
  });
  it('Undo puts back a removed day stretch with its tick, and a deleted experiment', () => {
    expect(st().saveStretchExp({ n: 'Frog Stretch', note: 'try' })).toBeNull();
    const e = st().stretchExps[0];
    st().addStretchToDay(e.id, 3); const x = st().strWeek.extra[0]; st().setStretchDone(3, x.id, true);
    const week = structuredClone(st().strWeek);
    st().removeStretchExtra(x.id);
    expect(st().removed).toMatchObject({ scope: `sday:${st().weekKey()}:3`, text: 'Frog Stretch from Wednesday' });
    st().undoRemoved();
    expect(st().strWeek).toEqual(week);
    st().deleteStretchExp(e.id);
    st().undoRemoved();
    expect(st().stretchExps).toEqual([e]);
    expect(saved('stretches/main').experiments).toEqual([e]);
  });
  it('skips a whole day, keeping its ticks, and undoes the skip', () => {
    st().setStretchDone(1, 'scarecrow', true);
    st().skipStretchDay(1, true);
    expect(st().strWeek.skipped).toEqual({ 1: true });
    expect(saved('stretchweeks/' + st().weekKey()).skipped).toEqual({ 1: true });
    st().skipStretchDay(1, false);
    expect(st().strWeek).toMatchObject({ skipped: {}, done: { '1:scarecrow': true } });
  });
  it('moves a stretch within its group only', () => {
    st().moveStretch('v-raise', -1);
    expect(st().stretches.map(i => i.id).slice(0, 2)).toEqual(['v-raise', 'scarecrow']);
    st().moveStretch('v-raise', -1); // already first in Bands: nothing to swap with
    expect(st().stretches[0].id).toBe('v-raise');
  });
  it('a move keeps every stretch and saves the new order', () => {
    const before = st().stretches.map(i => i.id).sort();
    st().moveStretch('crab-position', -1); st().moveStretch('crab-position', -1); st().moveStretch('scarecrow', 1);
    expect(st().stretches.map(i => i.id).sort()).toEqual(before);
    expect(saved('stretches/main').items.map(i => i.id)).toEqual(st().stretches.map(i => i.id));
  });
});

describe('water', () => {
  it('logs drinks, takes one back, and removes an emptied day', () => {
    st().addWater('2026-10-04', 16.9); st().addWater('2026-10-04', 8);
    expect(st().supp.water['2026-10-04']).toEqual([16.9, 8]);
    expect(saved('supplements/main').water['2026-10-04']).toEqual([16.9, 8]);
    st().removeWater('2026-10-04', 0); st().removeWater('2026-10-04', 0);
    expect(st().supp.water).toEqual({});
  });
  it('Undo puts a removed drink back in its place', () => {
    st().addWater('2026-10-04', 16.9); st().addWater('2026-10-04', 8); st().addWater('2026-10-04', 12);
    st().removeWater('2026-10-04', 1);
    expect(st().removed).toMatchObject({ scope: 'water:2026-10-04', text: '8 oz of water' });
    st().undoRemoved();
    expect(st().supp.water['2026-10-04']).toEqual([16.9, 8, 12]);
    expect(saved('supplements/main').water['2026-10-04']).toEqual([16.9, 8, 12]);
  });
  it('Undo does not double a drink that was added again meanwhile', () => {
    st().addWater('2026-10-04', 8);
    st().removeWater('2026-10-04', 0);
    st().addWater('2026-10-04', 8); // added again by hand
    st().undoRemoved();
    expect(st().supp.water['2026-10-04']).toEqual([8]);
  });
  it('a typed goal is fixed until you go back to your weight', () => {
    expect(st().supp.waterMode).toBe('weight');
    st().setWaterGoal(100); expect(st().supp).toMatchObject({ waterGoal: 100, waterMode: 'fixed' });
    st().setWaterByWeight(); expect(st().supp.waterMode).toBe('weight');
  });
  it('refuses a bad amount or goal', () => {
    expect(st().addWater('2026-10-04', 0)).toBe(false); expect(st().addWater('2026-10-04', 'x')).toBe(false);
    expect(st().setWaterGoal(2)).toBe(false);
    expect(st().setWaterGoal(100)).toBe(true); expect(st().supp.waterGoal).toBe(100);
  });
});

describe('supplement library', () => {
  it('adds to a section, ticks per date, and taking it off the schedule keeps it in the library', () => {
    expect(st().addSupplement('morning', 'Vitamin D', '2000 IU')).toBe(true);
    expect(st().addSupplement('lunch', 'X')).toBe(false); expect(st().addSupplement('night', '  ')).toBe(false);
    const x = st().supp.items[0]; expect(x).toMatchObject({ id: 'vitamin-d', n: 'Vitamin D', dose: '2000 IU', slot: 'morning' });
    st().setSupplementTaken('2026-10-04', x.id, true);
    expect(saved('supplements/main').taken).toEqual({ '2026-10-04': { [x.id]: true } });
    st().removeSupplement(x.id);
    expect(st().supp.items[0].slot).toBe('');
    expect(st().removed).toMatchObject({ scope: 'suppslot:morning', text: 'Vitamin D from Morning' });
    st().undoRemoved(); expect(st().supp.items[0].slot).toBe('morning');
    st().removeSupplement(x.id);
    st().setSupplementSlot(x.id, 'night'); expect(st().supp.items[0].slot).toBe('night');
  });
  it('takes the same supplement twice a day: another instance with its own section, dose and ticks, kept apart on edit, removed on its own', () => {
    expect(st().addSupplement('morning', 'Creatine', '5 g')).toBe(true);
    const am = st().supp.items[0];
    expect(st().addSupplementInstance(am.id, 'night')).toBe(true);
    expect(st().addSupplementInstance(am.id, 'night')).toBe(false); expect(st().addSupplementInstance(am.id, 'morning')).toBe(false); // already in that section
    expect(st().supp.items).toHaveLength(2);
    expect(st().addSupplementInstance(am.id, 'lunch')).toBe(false); expect(st().addSupplementInstance('nope', 'night')).toBe(false);
    const pm = st().supp.items[1];
    expect(pm).toMatchObject({ id: 'creatine-2', n: 'Creatine', slot: 'night', dose: '5 g' }); // the dose is copied
    expect(st().addSupplementInstance(am.id, 'noon', ' 3 g ')).toBe(true);
    expect(st().supp.items.map(i => [i.id, i.slot, i.dose])).toEqual([['creatine', 'morning', '5 g'], ['creatine-3', 'noon', '3 g'], ['creatine-2', 'night', '5 g']]);
    st().setSupplementTaken('2026-10-04', am.id, true);
    expect(st().supp.taken['2026-10-04']).toEqual({ creatine: true }); // the night one is not ticked by the morning tick
    expect(st().saveSupplement({ id: pm.id, n: 'Creatine', dose: '6 g', slot: 'night' })).toBeNull(); // editing an instance as it is
    expect(st().supp.items.find(i => i.id === pm.id).dose).toBe('6 g');
    expect(st().saveSupplement({ n: 'creatine' })).toMatch(/already have that supplement/); // a new one may not copy the name
    st().setSupplementTaken('2026-10-04', pm.id, true);
    st().removeSupplement(pm.id); // an extra instance is deleted, not kept as a second library entry
    expect(st().supp.items.map(i => i.id)).toEqual(['creatine', 'creatine-3']);
    expect(st().supp.taken['2026-10-04']).toEqual({ creatine: true });
    st().undoRemoved();
    expect(st().supp.items.map(i => i.id)).toEqual(['creatine', 'creatine-3', 'creatine-2']);
    expect(st().supp.taken['2026-10-04']).toEqual({ creatine: true, 'creatine-2': true });
  });
  it('editing a supplement keeps what it says is in a serving, and a copy for another section carries it too', () => {
    expect(st().addSupplement('morning', 'Zinc', '1 tab')).toBe(true);
    const id = st().supp.items[0].id;
    st().mutateSupp(s => { s.items[0].serving = { units: 1, form: 'Tablet' }; s.items[0].nutrients = [{ key: 'zinc', amount: 15, unit: 'mg' }]; });
    expect(st().saveSupplement({ id, n: 'Zinc', dose: '2 tabs', slot: 'noon', note: 'with food' })).toBeNull();
    expect(st().supp.items[0]).toMatchObject({ dose: '2 tabs', slot: 'noon', note: 'with food', serving: { units: 1, form: 'Tablet' }, nutrients: [{ key: 'zinc', amount: 15, unit: 'mg' }] });
    expect(st().addSupplementInstance(id, 'night')).toBe(true);
    expect(st().supp.items[1].nutrients).toEqual([{ key: 'zinc', amount: 15, unit: 'mg' }]);
  });
  it('instances of a catalog supplement share its catalog id: a catalog re-add is still refused, and removing the last scheduled one keeps it in the library', () => {
    const now = { id: 'c:dsld:3', name: 'Creatine', brand: 'NOW Foods', data: {} };
    expect(st().addCatalogSupplement(now, { slot: 'morning' })).toBeNull();
    const am = st().supp.items[0];
    expect(st().addSupplementInstance(am.id, 'night')).toBe(true);
    expect(st().supp.items.map(i => i.catalogId)).toEqual([now.id, now.id]);
    expect(st().addCatalogSupplement(now)).toMatch(/Already in your supplements/);
    st().saveSupplement({ id: st().supp.items[1].id, n: 'Creatine', slot: '' }); // the second one is library-only
    st().removeSupplement(am.id);
    expect(st().supp.items.map(i => i.slot)).toEqual(['', '']); // unscheduled, not deleted
  });
  it('saves from the library sheet, rejects a duplicate name, and deleting clears the ticks', () => {
    expect(st().saveSupplement({ n: 'Creatine', dose: '5 g', slot: '' })).toBeNull();
    expect(st().saveSupplement({ n: 'creatine' })).toMatch(/already/);
    expect(st().saveSupplement({ n: ' ' })).toMatch(/name/);
    const x = st().supp.items[0];
    expect(st().saveSupplement({ id: x.id, n: 'Creatine', dose: '5 g', slot: 'noon', note: 'daily' })).toBeNull();
    expect(st().supp.items[0]).toMatchObject({ slot: 'noon', note: 'daily' });
    st().setSupplementTaken('2026-10-05', x.id, true);
    st().deleteSupplement(x.id);
    expect(st().supp.items).toEqual([]); expect(st().supp.taken).toEqual({});
  });
  it('from the Supplements tab: a catalog one goes straight into the section with the dose typed, and moving one of yours can set its dose (ADR 036)', () => {
    const now = { id: 'c:dsld:9', name: 'Magnesium', brand: 'NOW Foods', data: {} };
    expect(st().addCatalogSupplement(now, { slot: 'night', dose: ' 200 mg ' })).toBeNull();
    expect(st().supp.items.find(i => i.catalogId === now.id)).toMatchObject({ n: 'Magnesium', brand: 'NOW Foods', slot: 'night', dose: '200 mg' });
    expect(st().addCatalogSupplement({ ...now, id: 'c:dsld:10' }, { slot: 'night' })).toMatch(/already have Magnesium from NOW Foods/);
    expect(st().addCatalogSupplement({ id: 'c:dsld:11', name: 'Zinc', data: {} }, { slot: 'nonsense' })).toBeNull();
    expect(st().supp.items.find(i => i.catalogId === 'c:dsld:11').slot).toBe(''); // an unknown section: Library only
    const zinc = st().supp.items.find(i => i.catalogId === 'c:dsld:11');
    expect(st().setSupplementSlot(zinc.id, 'morning', '15 mg')).toBe(true);
    expect(st().supp.items.find(i => i.id === zinc.id)).toMatchObject({ slot: 'morning', dose: '15 mg' });
    st().setSupplementSlot(zinc.id, 'noon', '');
    expect(st().supp.items.find(i => i.id === zinc.id)).toMatchObject({ slot: 'noon', dose: '15 mg' }); // no dose typed: kept
  });
  // Catalog supplements (ADR 029): name and brand from the catalog, Library only, your own dose; never a dose from the catalog.
  it('adds a catalog supplement as Library only with its brand, keeps name, brand and id through edits, and allows the same name from another brand', () => {
    const now = { id: 'c:dsld:3', name: 'Creatine', brand: 'NOW Foods', data: { form: 'Powder' } };
    expect(st().addCatalogSupplement(now)).toBeNull();
    const x = st().supp.items.find(i => i.catalogId === now.id);
    expect(x).toEqual({ id: 'creatine', n: 'Creatine', slot: '', brand: 'NOW Foods', catalogId: now.id });
    expect(saved('supplements/main').items.find(i => i.id === x.id)).toMatchObject({ brand: 'NOW Foods', catalogId: now.id });
    expect(st().addCatalogSupplement(now)).toMatch(/Already in your supplements/);
    expect(st().addCatalogSupplement({ ...now, id: 'c:dsld:9' })).toMatch(/already have Creatine from NOW Foods/);
    expect(st().addCatalogSupplement({ ...now, id: 'c:dsld:4', brand: 'Optimum Nutrition' })).toBeNull(); // same name, other brand
    expect(st().saveSupplement({ n: 'Creatine', dose: '5 g' })).toBeNull(); // your own plain one too
    expect(st().saveSupplement({ id: x.id, n: 'Renamed', dose: '3 g', slot: 'morning', note: 'with water' })).toBeNull();
    expect(st().supp.items.find(i => i.id === x.id)).toEqual({ id: 'creatine', n: 'Creatine', slot: 'morning', dose: '3 g', note: 'with water', brand: 'NOW Foods', catalogId: now.id });
  });
  it('adds a catalog supplement with the amounts read from its label, cleaned like typed rows; without them it is added as before (brief supplement-label-amounts)', () => {
    const d3 = { id: 'c:dsld:320047', name: 'Ddrops Liquid Vitamin D3', brand: 'Ddrops', data: {} };
    expect(st().addCatalogSupplement(d3, { slot: 'morning', nutrients: [{ key: 'vitaminD', amount: 50, unit: 'mcg' }, { key: 'bogus', amount: 1, unit: 'mg' }, { key: 'zinc', amount: -3, unit: 'mg' }], serving: { units: 2, form: 'Gummy' } })).toBeNull();
    expect(st().supp.items.find(i => i.catalogId === d3.id)).toEqual({ id: 'ddrops-liquid-vitamin-d3', n: 'Ddrops Liquid Vitamin D3', slot: 'morning', brand: 'Ddrops', catalogId: d3.id, serving: { units: 2, form: 'Gummy' }, nutrients: [{ key: 'vitaminD', amount: 50, unit: 'mcg' }] });
    expect(saved('supplements/main').items.find(i => i.catalogId === d3.id).nutrients).toEqual([{ key: 'vitaminD', amount: 50, unit: 'mcg' }]);
    expect(st().addCatalogSupplement({ id: 'c:dsld:5', name: 'Plain', data: {} }, { nutrients: [], serving: { units: 0 } })).toBeNull();
    expect(st().supp.items.find(i => i.catalogId === 'c:dsld:5')).toEqual({ id: 'plain', n: 'Plain', slot: '', catalogId: 'c:dsld:5' });
  });
  it('cuts a long catalog name to 60 characters, and refuses an id that is not a catalog id', () => {
    st().addCatalogSupplement({ id: 'c:dsld:7', name: 'A'.repeat(70), data: {} });
    const x = st().supp.items.find(i => i.catalogId === 'c:dsld:7');
    expect(x.n).toBe(`${'A'.repeat(59)}…`); expect(x).not.toHaveProperty('brand');
    expect(st().addCatalogSupplement({ id: 'creatine', name: 'X', data: {} })).toMatch(/can’t be added/);
  });
  it('Undo puts a deleted supplement back in its place with every day it was ticked', () => {
    st().addSupplement('morning', 'A'); st().addSupplement('morning', 'B'); st().addSupplement('night', 'C');
    st().setSupplementTaken('2026-10-05', 'b', true); st().setSupplementTaken('2026-10-06', 'b', true); st().setSupplementTaken('2026-10-06', 'a', true);
    const before = structuredClone(st().supp);
    st().deleteSupplement('b');
    expect(st().supp.taken['2026-10-05']).toBeUndefined();
    expect(st().removed).toMatchObject({ scope: 'supplements', text: 'B' });
    st().undoRemoved();
    expect(st().supp.items).toEqual(before.items); expect(st().supp.taken).toEqual(before.taken);
    expect(saved('supplements/main').taken).toEqual(before.taken);
  });
  it('moves within a section only', () => {
    st().addSupplement('morning', 'A'); st().addSupplement('night', 'B'); st().addSupplement('morning', 'C');
    st().moveSupplement('c', -1);
    expect(st().supp.items.map(i => i.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('backup file', () => {
  it('round-trips the stretches and water', async () => {
    const { buildDataFile, normalizeData } = await import('../lib/export.js');
    st().setStretchDone(1, 'scarecrow', true); st().addWater('2026-10-04', 12);
    const S = { ...st().snapshot(), stretchWeeks: { [st().weekKey()]: st().strWeek } };
    const d = normalizeData(JSON.parse(JSON.stringify(buildDataFile(S, {}))));
    expect(d.stretches.items.length).toBe(S.stretches.length);
    expect(d.stretchWeeks[st().weekKey()].done).toEqual({ '1:scarecrow': true });
    expect(d.supplements.water['2026-10-04']).toEqual([12]);
  });
});

describe('progression steps on a stretch', () => {
  const FIVE = ['Box Elevated Lowering', 'Box Elevated Raising', 'Hand-on-wall', 'TRX Assisted', 'Barbell'].map(n => ({ n }));
  it('saves steps, rejects one line, and keeps the current step when other fields change', () => {
    expect(st().saveStretch({ n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps: [{ n: 'only one' }] })).toMatch(/at least 2/);
    expect(st().saveStretch({ n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps: FIVE })).toBeNull();
    const id = st().stretches.find(x => x.n === 'Pistol Squat Program').id;
    st().moveStretchStep(id, 1); st().moveStretchStep(id, 1);
    expect(st().stretches.find(x => x.id === id).step).toBe(3);
    expect(st().saveStretch({ id, n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', note: 'x', steps: FIVE })).toBeNull();
    expect(st().stretches.find(x => x.id === id)).toMatchObject({ step: 3, steps: FIVE });
    expect(st().saveStretch({ id, n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', note: 'y' })).toBeNull(); // steps left out: kept
    expect(st().stretches.find(x => x.id === id).steps).toEqual(FIVE);
  });
  it('moves one step at a time, stops at both ends, saves it and clamps when the list gets shorter', () => {
    st().saveStretch({ n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps: FIVE });
    const id = st().stretches.find(x => x.n === 'Pistol Squat Program').id;
    st().moveStretchStep(id, -1);
    expect(st().stretches.find(x => x.id === id)).not.toHaveProperty('step');
    for (let i = 0; i < 9; i++) st().moveStretchStep(id, 1);
    expect(st().stretches.find(x => x.id === id).step).toBe(5);
    expect(saved('stretches/main').items.find(i => i.id === id).step).toBe(5);
    st().moveStretchStep(id, -1); st().moveStretchStep(id, -1); st().moveStretchStep(id, -1); st().moveStretchStep(id, -1);
    expect(st().stretches.find(x => x.id === id)).not.toHaveProperty('step');
    st().moveStretchStep(id, 1); st().moveStretchStep(id, 1); st().moveStretchStep(id, 1); st().moveStretchStep(id, 1);
    st().saveStretch({ id, n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps: FIVE.slice(0, 3) });
    expect(st().stretches.find(x => x.id === id).step).toBe(3);
    st().saveStretch({ id, n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps: [] }); // clearing the box: back to an ordinary stretch
    expect(st().stretches.find(x => x.id === id)).not.toHaveProperty('steps');
    expect(st().stretches.find(x => x.id === id)).not.toHaveProperty('step');
  });
  it('saves a link per step, rejects a bad one, and the current step follows its row', () => {
    const linked = FIVE.map((s, i) => (i === 2 ? { ...s, url: 'https://youtu.be/wall' } : s));
    expect(st().saveStretch({ n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps: FIVE.map((s, i) => (i === 1 ? { ...s, url: 'ftp://x' } : s)) })).toMatch(/Step 2: video link/);
    expect(st().saveStretch({ n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps: linked })).toBeNull();
    const id = st().stretches.find(x => x.n === 'Pistol Squat Program').id;
    expect(st().stretches.find(x => x.id === id).steps).toEqual(linked);
    st().moveStretchStep(id, 1); st().moveStretchStep(id, 1);
    // the editor moved the current step's row (3) to place 1: the step follows it
    const reordered = [linked[2], linked[0], linked[1], linked[3], linked[4]];
    expect(st().saveStretch({ id, n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps: reordered, step: 1 })).toBeNull();
    expect(st().stretches.find(x => x.id === id)).not.toHaveProperty('step');
    expect(saved('stretches/main').items.find(i => i.id === id).steps).toEqual(reordered);
  });
  it('does nothing for a stretch without steps', () => {
    const before = JSON.stringify(st().stretches);
    st().moveStretchStep('scarecrow', 1);
    expect(JSON.stringify(st().stretches)).toBe(before);
  });
});
