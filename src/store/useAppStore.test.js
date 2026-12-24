import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { mem, clearStorage, saved } from '../test/browserStubs.js';

let useAppStore, BUILTIN, warmupOf, withAllDays, DEFAULT_CFG, currentLayout, defaultLogDate, restOwnDate, dayDate, tally, phaseOf, orderOf, restsOf, planFix;
const st = () => useAppStore.getState();

beforeAll(async () => {
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN, warmupOf, withAllDays } = await import('../lib/data.js'));
  ({ DEFAULT_CFG, currentLayout, defaultLogDate, restOwnDate, dayDate, tally, phaseOf, orderOf, restsOf, planFix } = await import('../lib/logic.js'));
  await st().init();
});
beforeEach(() => {
  clearStorage();
  useAppStore.setState({ logs: {}, week: { prog: null, done: {}, skipped: {}, moved: {}, ph: {}, warm: {} }, body: [], library: [], experiments: [], modal: null, edProg: null, edDay: 1, cfg: structuredClone(DEFAULT_CFG), programs: { A: BUILTIN.A, B: BUILTIN.B }, weekHist: null });
});

// Injury prevention is off unless the account turned it on (new accounts start with it off); the move heads-up and the
// Back-to-back suggestion need it on.
const preventionOn = () => useAppStore.setState(s => ({ cfg: { ...s.cfg, injuryPrevention: true } }));

// Program A runs in mode 1; A-d3s1 is Hack Squat (Hypertrophy, 270 lb, 4 × 15).
describe('checking off on the board', () => {
  it('logs the planned numbers, and unchecking removes them', () => {
    st().checkCard('A-d3s1', true);
    expect(st().logs.hack).toHaveLength(1);
    expect(st().logs.hack[0]).toMatchObject({ w: 270, s: 4, r: 15, auto: true, slot: 'A-d3s1', wk: st().weekKey() });
    expect(saved('logs/hack').entries).toHaveLength(1);
    st().checkCard('A-d3s1', false);
    expect(st().logs.hack).toEqual([]);
    expect(saved('logs/hack').entries).toEqual([]);
  });

  it('logging real numbers replaces the planned entry', () => {
    st().checkCard('A-d3s1', true);
    const wk = st().weekKey();
    st().submitLog('A-d3s1', 0, { entry: { d: wk, ph: 'hyp', w: 275, s: 4, r: 12, slot: 'A-d3s1', wk }, ph: 'hyp', done: true });
    expect(st().logs.hack).toEqual([expect.objectContaining({ w: 275, r: 12 })]);
    expect(st().logs.hack[0].auto).toBeUndefined();
    // Unchecking removes what you logged for the card this week too.
    st().checkCard('A-d3s1', false);
    expect(st().logs.hack).toEqual([]);
    expect(st().uncheckNote.text).toMatch(/removed 1 logged entry/);
  });

  it('unchecking leaves entries from other weeks and other cards alone, and skipping keeps what you logged', () => {
    const wk = st().weekKey();
    const old = { d: '2026-01-04', ph: 'hyp', w: 250, s: 4, r: 12, slot: 'A-d3s1', wk: '2026-01-04' };
    useAppStore.setState({ logs: { hack: [old] } });
    st().submitLog('A-d3s1', 0, { entry: { d: wk, ph: 'hyp', w: 275, s: 4, r: 12, slot: 'A-d3s1', wk }, ph: 'hyp', done: true });
    st().submitLog('A-d1s1', 0, { entry: { d: wk, ph: 'hyp', w: 45, s: 4, r: 12, slot: 'A-d1s1', wk }, ph: 'hyp', done: true });
    st().skipCard('A-d3s1'); // skipping isn't unchecking
    expect(st().logs.hack).toHaveLength(2);
    st().skipCard('A-d3s1'); // undo the skip
    st().checkCard('A-d3s1', true);
    st().checkCard('A-d3s1', false);
    expect(st().logs.hack).toEqual([old]);
    expect(st().logs.latpd).toHaveLength(1); // the other card's log is untouched
  });

  it('skipping a half-done superset keeps the ticked exercise done', () => {
    const slot = st().activeSlots().find(s => s.id === 'A-d1s6');
    st().checkItem('A-d1s6', 0, true);
    st().skipCard('A-d1s6');
    expect(st().week.skipped['A-d1s6']).toBe(true);
    expect(st().week.done['A-d1s6#0']).toBe(true);
    expect(tally([slot], st().week)).toMatchObject({ total: 1, done: 1, skipped: 1 });
    st().skipCard('A-d1s6'); // undo the skip: the tick is still there
    expect(st().week.done['A-d1s6#0']).toBe(true);
  });

  it('skipping one superset exercise on its own leaves the card open, and the notice Undo brings back its tick', () => {
    useAppStore.setState({ skipNote: null });
    st().checkItem('A-d1s6', 0, true);
    st().skipItem('A-d1s6', 0);
    expect(st().week.skipped['A-d1s6#0']).toBe(true);
    expect(st().week.skipped['A-d1s6']).toBeUndefined();
    expect(st().week.done['A-d1s6#0']).toBeUndefined();
    expect(st().skipNote).toMatchObject({ slotId: 'A-d1s6', key: 'A-d1s6#0' });
    st().undoSkip();
    expect(st().week.skipped['A-d1s6#0']).toBeUndefined();
    expect(st().week.done['A-d1s6#0']).toBe(true); // the tick the skip cleared is back
  });
  it('the card\'s Undo skip after Skip both leaves an exercise skipped on its own as it was', () => {
    st().skipItem('A-d1s6', 1);
    st().skipCard('A-d1s6'); // skip both
    expect(st().week.skipped['A-d1s6']).toBe(true);
    st().undoSkip();
    expect(st().week.skipped['A-d1s6']).toBeUndefined();
    expect(st().week.skipped['A-d1s6#1']).toBe(true); // still skipped, as before Skip both
    st().skipItem('A-d1s6', 0); // now every exercise is skipped on its own: the card is skipped
    st().skipCard('A-d1s6'); // its Undo skip button brings all of them back
    expect(Object.keys(st().week.skipped)).toEqual([]);
  });
  it('ticking the second half of a superset completes the card and is not an uncheck', () => {
    useAppStore.setState({ uncheckNote: null });
    st().checkItem('A-d2s6', 0, true);
    st().checkItem('A-d2s6', 1, true);
    expect(st().week.done['A-d2s6']).toBe(true);
    expect(st().uncheckNote).toBeNull();
    st().checkItem('A-d2s6', 1, false); // really unticking one half does leave the notice
    expect(st().uncheckNote).not.toBeNull();
  });
  it('skipping says nothing in the status line (its notice has the Undo); un-skipping does', () => {
    useAppStore.setState({ skipNote: null, saveFlag: '' });
    st().skipCard('A-d3s1');
    expect(st().skipNote).not.toBeNull();
    expect(st().saveFlag).toBe('');
    st().skipCard('A-d3s1'); // skipped again by the same toggle: un-skip
    expect(st().saveFlag).toBe('Skip undone');
  });
  it('skipping leaves a notice whose Undo un-skips the card and puts back the ticks and entry the skip cleared', () => {
    useAppStore.setState({ skipNote: null });
    st().skipCard('A-d3s1');
    expect(st().skipNote).toMatchObject({ slotId: 'A-d3s1', week: st().weekKey(), done: [] });
    expect(st().skipNote.text).toMatch(/^Skipped .+ for this week\.$/);
    st().undoSkip();
    expect(st().week.skipped['A-d3s1']).toBeUndefined();
    expect(st().skipNote).toBe(null);
    // A done card (the ⋯ Skip button can skip one): the skip clears its tick and planned entry, Undo brings both back.
    st().checkCard('A-d3s1', true);
    st().skipCard('A-d3s1');
    expect(st().week.done['A-d3s1']).toBeUndefined();
    expect(st().logs.hack).toMatchObject([{ n: 'Skipped', auto: true, slot: 'A-d3s1' }]); // the planned entry becomes a Skipped one
    st().undoSkip();
    expect(st().week.skipped['A-d3s1']).toBeUndefined();
    expect(st().week.done['A-d3s1']).toBe(true);
    expect(st().logs.hack).toHaveLength(1);
  });

  it('un-skipping the card another way drops the skip notice, and a late Undo changes nothing', () => {
    useAppStore.setState({ skipNote: null });
    st().skipCard('A-d3s1');
    const note = st().skipNote;
    st().skipCard('A-d3s1'); // the card's own Undo skip
    expect(st().skipNote).toBe(null);
    useAppStore.setState({ skipNote: note }); // a stale notice
    st().checkCard('A-d3s1', true);
    st().undoSkip();
    expect(st().week.skipped['A-d3s1']).toBeUndefined();
    expect(st().week.done['A-d3s1']).toBe(true);
  });

  it('un-skipping another card keeps this card\'s notice, and a batch skip drops it', () => {
    useAppStore.setState({ skipNote: null });
    st().skipCard('A-d3s1');
    st().skipCard('A-d1s1'); // the newest skip owns the notice
    st().skipCard('A-d3s1'); // un-skip the older card
    expect(st().skipNote).toMatchObject({ slotId: 'A-d1s1' }); // un-skipping another card leaves it alone
    st().skipCards(['A-d1s2']);
    expect(st().skipNote).toBe(null);
  });

  it('checking a whole day logs every card on it, and skipping a card removes its entry', () => {
    st().checkDay(3, true);
    const day3 = st().activeSlots().filter(s => s.day === 3);
    // An either/or card logs the one option it counts as done (the first, when none was picked).
    const exIds = [...new Set(day3.flatMap(s => (s.type === 'either' ? s.items.slice(0, 1) : s.items).map(i => i.ex)))];
    exIds.forEach(id => expect(st().logs[id]?.length, id).toBe(1));
    expect(st().logs.facepull).toBeUndefined();
    st().skipCard('A-d3s1');
    expect(st().logs.hack).toMatchObject([{ n: 'Skipped', auto: true }]); // no numbers, just the skip
    st().skipCard('A-d3s1'); // un-skip
    expect(st().logs.hack).toEqual([]);
  });
});

describe('muscle tags', () => {
  it('Use default drops your own tags, and Undo brings them back', () => {
    st().saveTags('hack', { p: ['chest'], s: [] });
    const own = st().cfg.muscleMap.hack;
    st().resetTags('hack');
    expect(st().cfg.muscleMap.hack).toBeUndefined();
    expect(st().removed).toMatchObject({ scope: 'muscles' });
    st().undoRemoved();
    expect(st().cfg.muscleMap.hack).toEqual(own);
    expect(saved('config/main').muscleMap.hack).toEqual(own);
  });
});

describe('warm-up list', () => {
  it('starts empty (a new account has no warm-up of anyone else\'s), and items can be added and removed', () => {
    expect(warmupOf(st().cfg)).toEqual([]);
    expect(st().addWarmup('  ', '')).toBe(false);
    expect(st().addWarmup('Shadow box', 'as you feel')).toBe(true);
    expect(st().addWarmup(' Band pull-aparts ', '2 × 15')).toBe(true);
    const [a, b] = warmupOf(st().cfg);
    expect(b).toMatchObject({ n: 'Band pull-aparts', rx: '2 × 15' });
    expect(a.days).toBeUndefined(); // new items are on every day
    st().removeWarmup(a.id);
    expect(warmupOf(st().cfg).map(x => x.n)).toEqual(['Band pull-aparts']);
    st().removeWarmup(b.id);
    expect(warmupOf(st().cfg)).toEqual([]); // an emptied list stays empty
  });
  it('an item can be renamed and moved to chosen days; its id (so its ticks) stays', () => {
    st().addWarmup('Shadow box', 'as you feel');
    const [a] = warmupOf(st().cfg);
    expect(st().updateWarmup(a.id, { n: '  Jump rope ', rx: '3 min' })).toBe(true);
    expect(warmupOf(st().cfg)[0]).toMatchObject({ id: a.id, n: 'Jump rope', rx: '3 min' });
    expect(st().updateWarmup(a.id, { n: '   ' })).toBe(false); // an empty name is refused
    expect(st().updateWarmup(a.id, { n: 'Jump rope' })).toBe(false); // nothing changed
    expect(st().updateWarmup(a.id, { days: [3, 1, 1, 9] })).toBe(true);
    expect(warmupOf(st().cfg)[0].days).toEqual([1, 3]);
    expect(saved('config/main').warmup[0].days).toEqual([1, 3]);
    expect(st().updateWarmup(a.id, { days: undefined })).toBe(true); // back to every day
    expect(warmupOf(st().cfg)[0]).not.toHaveProperty('days');
    expect(st().updateWarmup('nope', { n: 'x' })).toBe(false);
  });
  it('Undo puts a removed item back in its place', () => {
    st().addWarmup('Jumping jacks', ''); st().addWarmup('Band pull-aparts', '2 × 15');
    st().updateWarmup(warmupOf(st().cfg)[1].id, { days: [1, 4] });
    const before = warmupOf(st().cfg);
    st().removeWarmup(before[1].id, 2); // the days come back with it
    expect(st().removed).toMatchObject({ scope: 'warmup:2', text: 'Band pull-aparts from the warm-up' });
    st().undoRemoved();
    expect(warmupOf(st().cfg)).toEqual(before);
    expect(saved('config/main').warmup).toEqual(before);
  });
});

describe('sled cards', () => {
  it('are Optional Explosive 1 × 3 cards, first on every day with exercises, push → lateral pull in A and push → pull in B', () => {
    [['A', 'sledlat'], ['B', 'sled']].forEach(([k, ex]) => {
      const days = BUILTIN[k].days.filter(d => d.slots.length);
      expect(days.length).toBeGreaterThan(0);
      days.forEach(d => expect(d.slots[0]).toMatchObject({ note: 'Optional', items: [{ ex, ph: 'exp', rx: '1 × 3' }] }));
    });
  });
  it('are added once to a saved program, so deleting one stays deleted', () => {
    const saved = { days: [{ title: 'Day 1', slots: [{ sec: 'Regular', items: [{ ex: 'hack' }] }] }, { title: 'Day 2', slots: [] }, ...Array.from({ length: 4 }, (_, i) => ({ title: `Day ${i + 3}`, slots: [] }))] };
    const once = withAllDays(saved);
    expect(once.days[0].slots).toHaveLength(2);
    expect(once.days[1].slots).toHaveLength(0);
    const trimmed = { ...once, days: once.days.map((d, i) => (i ? d : { ...d, slots: d.slots.slice(0, 1) })) };
    expect(withAllDays(trimmed).days[0].slots).toHaveLength(1);
  });
  it('move to the top of a saved program, and never share an id with another card', () => {
    // A saved program where the sled card sits last and has the same id as an earlier card (a gap left by a deleted one).
    const sled = { id: 'A-d1s2', sec: 'Optional', items: [{ ex: 'sledlat', ph: 'exp', rx: '1 × 3' }] };
    const saved = { key: 'A', days: [{ title: 'Day 1', slots: [{ id: 'A-d1s1', sec: 'Regular', items: [{ ex: 'hack' }] }, { id: 'A-d1s2', sec: 'Regular', items: [{ ex: 'latpd' }] }, sled] }, ...Array.from({ length: 5 }, (_, i) => ({ title: `Day ${i + 2}`, slots: [] }))] };
    const slots = withAllDays(saved).days[0].slots;
    expect(slots.map(sl => sl.items[0].ex)).toEqual(['sledlat', 'hack', 'latpd']);
    expect(new Set(slots.map(sl => sl.id)).size).toBe(3);
    expect(slots.slice(1).map(sl => sl.id)).toEqual(['A-d1s1', 'A-d1s2']); // the other cards keep their ids
  });
  it('keep positional ids on cards that had none when the sled card goes in front', () => {
    const slots = withAllDays({ key: 'A', days: [{ title: 'Day 1', slots: [{ sec: 'Regular', items: [{ ex: 'hack' }] }] }, ...Array.from({ length: 5 }, (_, i) => ({ title: `Day ${i + 2}`, slots: [] }))] }).days[0].slots;
    expect(slots.map(sl => sl.id)).toEqual(['A-sled1', 'A-d1s1']);
  });
});

describe('erase data', () => {
  const fill = () => {
    st().checkCard('A-d3s1', true);
    st().saveBodyWeight(180);
    st().setRm('hack', '400');
    useAppStore.setState({ library: [{ id: 'x', name: 'v1', prog: BUILTIN.B }] }); st().saveLibrary();
    st().saveProgram('A', { ...BUILTIN.A, days: BUILTIN.A.days.slice() });
    mem['ironlog:weeks/2020-01-05'] = JSON.stringify({ done: { 'A-d1s1': true } });
  };

  it('erases only what was picked', async () => {
    fill();
    await st().eraseData({ logs: true, weeks: false, body: false, programs: false, settings: false });
    expect(st().logs).toEqual({});
    expect(saved('logs/hack')).toBeNull();
    expect(st().week.done).toEqual({ 'A-d3s1': true });
    expect(st().body).toHaveLength(1);
    expect(st().cfg.rm).toEqual({ hack: 400 });
  });

  it('erases everything, and does not bring back old GitHub backup settings', async () => {
    fill();
    await st().eraseData({ logs: true, weeks: true, body: true, programs: true, settings: true });
    const s = st();
    expect([s.logs, s.week.done, s.body, s.library]).toEqual([{}, {}, [], []]);
    expect(s.programs).toEqual({ A: BUILTIN.A, B: BUILTIN.B });
    expect(s.cfg.rm).toEqual({});
    expect(s.cfg).not.toHaveProperty('ghBackup');
    expect(Object.keys(mem).filter(k => /^ironlog:(logs|weeks|programs)\//.test(k))).toEqual([]);
    expect(saved('body/main').entries).toEqual([]);
    expect(s.saveFlag).toBe('Data erased');
  });
});

// Program A: A-d1s1 is on Day 1, A-d3s1 (Hack Squat) on Day 3; Day 7 is empty.
describe('rest day', () => {
  beforeEach(preventionOn);
  const ids = d => currentLayout(st().week, st().activeSlots())[d].map(s => s.id);

  it('shifts later workouts one day, saves the week, and clears on a second tick', () => {
    expect(st().setRestDay(3)).toBe(true);
    expect(st().week.rest).toEqual([3]);
    expect(saved('weeks/' + st().weekKey()).rest).toEqual([3]);
    expect(ids(3)).toEqual([]);
    expect(ids(4)).toContain('A-d3s1');
    expect(st().setRestDay(3)).toBe(true);
    expect(st().week.rest).toBeUndefined();
    expect(ids(3)).toContain('A-d3s1');
  });
  it('reports the workouts a second rest day would push off the week', () => {
    st().mutateWeek(w => { w.skipped['A-d6s1'] = true; });
    st().setRestDay(3);
    expect(st().restOverflow(2).length).toBeGreaterThan(0); // the rest of Day 6 would still fall off
  });
  it('allows several rest days and unticks one at a time', () => {
    st().setRestDay(2); st().setRestDay(5, { skipOverflow: true });
    expect(st().week.rest).toEqual([2, 5]);
    st().setRestDay(2);
    expect(st().week.rest).toEqual([5]);
    st().setRestDay(5);
    expect(st().week.rest).toBeUndefined();
    expect(st().week.restOn).toBeUndefined();
  });
  it('skips the one workout a rest day pushes off the week, with a message, and unticking shows it again', () => {
    st().setRestDay(1);
    const over = st().restOverflow(2);
    expect(over.length).toBeGreaterThan(0); // the Day 6 workout would fall off
    expect(st().setRestDay(2)).toBe(true);
    expect(st().week.rest).toEqual([1, 2]);
    over.forEach(s => expect(st().week.skipped[s.id]).toBe(true));
    expect(st().saveFlag).toMatch(/Day 2 is a rest day now.*skipped/);
    st().setRestDay(2);
    expect(st().week.rest).toEqual([1]);
    expect(ids(7)).toContain('A-d6s1'); // back on the board (still marked skipped)
  });
  it('refuses a rest day that pushes two workouts off the week, unless told to skip them', () => {
    st().setRestDay(1);
    st().mutateWeek(w => { w.moved['A-d3s1'] = 7; }); // Day 7 holds a live card, so a second rest pushes it and the Day 6 workout off
    expect(st().restOverflow(2).length).toBeGreaterThan(0);
    expect(st().setRestDay(2)).toBe(false);
    expect(st().week.rest).toEqual([1]);
    expect(st().saveFlag).toMatch(/2 workouts/);
    expect(st().setRestDay(2, { skipOverflow: true })).toBe(true);
    expect(st().week.skipped['A-d3s1']).toBe(true);
  });
  it('moves a card to the program day behind a displayed day', () => {
    st().setRestDay(3);
    st().moveSlot('A-d1s1', 5); // displayed Day 5 is program Day 4
    expect(st().week.moved['A-d1s1']).toBe(4);
    expect(ids(5)).toContain('A-d1s1');
    st().undoMove();
    expect(st().week.moved['A-d1s1']).toBeUndefined();
  });
  it('refuses to move a card onto the rest day', () => {
    st().setRestDay(3);
    st().moveSlot('A-d1s1', 3);
    expect(st().week.moved['A-d1s1']).toBeUndefined();
  });
  it('checks off a displayed day', () => {
    st().setRestDay(3);
    st().checkDay(4, true); // displayed Day 4 holds program Day 3
    expect(st().week.done['A-d3s1']).toBe(true);
  });
});

describe('swap days', () => {
  beforeEach(preventionOn);
  const ids = d => currentLayout(st().week, st().activeSlots())[d].map(s => s.id);

  it('swaps two columns for this week, saves the order, and follows the workout on a phone', () => {
    expect(st().swapDays(6, 1)).toBe(true);
    expect(st().week.order).toEqual([1, 2, 3, 4, 5, 7, 6]);
    expect(saved('weeks/' + st().weekKey()).order).toEqual([1, 2, 3, 4, 5, 7, 6]);
    expect(ids(6)).toEqual([]);
    expect(ids(7)).toContain('A-d6s1');
    expect(st().mDay).toBe(7);
  });
  it('swapping back removes the order', () => {
    st().swapDays(6, 1); st().swapDays(7, -1);
    expect(st().week.order).toBeUndefined();
    expect(ids(6)).toContain('A-d6s1');
  });
  describe('the flash that outlines the two days it changed', () => {
    beforeEach(() => { vi.useFakeTimers(); useAppStore.setState({ swapFlash: null }); }); // earlier swaps in this file left theirs set
    afterEach(() => { vi.useRealTimers(); });
    it('names the two days, then clears itself', () => {
      expect(st().swapFlash).toBeNull();
      st().swapDays(6, 1);
      expect(st().swapFlash).toEqual([6, 7]);
      vi.advanceTimersByTime(1799);
      expect(st().swapFlash).toEqual([6, 7]);
      vi.advanceTimersByTime(2);
      expect(st().swapFlash).toBeNull();
    });
    it('is not set when nothing was swapped', () => {
      expect(st().swapDays(1, -1)).toBe(false);
      expect(st().swapFlash).toBeNull();
    });
    it('a second swap restarts the clock and names its own days', () => {
      st().swapDays(2, 1);
      vi.advanceTimersByTime(1500);
      st().swapDays(4, 1);
      expect(st().swapFlash).toEqual([4, 5]);
      vi.advanceTimersByTime(1500); // 3 s since the first, 1.5 s since the second
      expect(st().swapFlash).toEqual([4, 5]);
      vi.advanceTimersByTime(400);
      expect(st().swapFlash).toBeNull();
    });
    it('is dropped when the week changes, so the same columns of another week do not flash', () => {
      st().swapDays(2, 1);
      st().gotoWeek('next');
      expect(st().swapFlash).toBeNull();
    });
  });
  it('does nothing past the ends', () => {
    expect(st().swapDays(1, -1)).toBe(false);
    expect(st().swapDays(7, 1)).toBe(false);
    expect(st().week.order).toBeUndefined();
  });
  it('swapping a workout with the rest column moves the rest day', () => {
    st().setRestDay(3);
    expect(st().swapDays(2, 1)).toBe(true); // Day 2 workout <-> rest at column 3
    expect(st().week.rest).toEqual([2]);
    expect(st().week.order).toBeUndefined();
    expect(st().swapDays(2, 1)).toBe(true); // rest at 2 <-> column 3 workout
    expect(st().week.rest).toEqual([3]);
  });
  it('swaps two workouts across a rest day', () => {
    st().setRestDay(3);
    expect(st().swapDays(4, 1)).toBe(true); // columns 4 and 5 show workouts 3 and 4
    expect(st().week.order).toEqual([1, 2, 4, 3, 5, 6, 7]);
    expect(ids(4)).toContain('A-d4s1');
    expect(ids(5)).toContain('A-d3s1');
  });
  it('never touches the hidden last workout position while a rest day is set', () => {
    st().setRestDay(3);
    for (let d = 1; d <= 6; d++) st().swapDays(d, 1);
    expect((st().week.order || [])[6] ?? 7).toBe(7);
  });
  it('a rest day skips the workout that sits last once the empty day has been swapped away from the end', () => {
    st().swapDays(6, 1); // the Day 6 workout now sits last
    expect(st().setRestDay(2)).toBe(true);
    expect(st().week.skipped['A-d6s1']).toBe(true);
    st().setRestDay(2); st().mutateWeek(w => { delete w.skipped['A-d6s1']; });
    st().swapDays(7, -1);
    expect(st().setRestDay(2)).toBe(true);
    expect(st().week.skipped['A-d6s1']).toBeUndefined();
  });
  it('moves a card onto the workout shown in the column, and undo restores it', () => {
    st().swapDays(6, 1);
    st().moveSlot('A-d1s1', 7); // column 7 shows the Day 6 workout
    expect(st().week.moved['A-d1s1']).toBe(6);
    expect(ids(7)).toContain('A-d1s1');
    st().moveSlot('A-d1s1', 1); // back to its home column
    expect(st().week.moved['A-d1s1']).toBeUndefined();
  });
  it('moving after a swap can be undone, and the note remembers the home column', () => {
    st().swapDays(4, 1); // columns 4 and 5 now show workouts 5 and 4
    st().moveSlot('A-d1s1', 4);
    expect(st().week.moved['A-d1s1']).toBe(5);
    const n = st().moveNote;
    expect(n.fromShown).toBe(1);
    st().undoMove();
    expect(st().week.moved['A-d1s1']).toBeUndefined();
  });
  it('a move that clashes suggests a clash-free day, and moving there clears the heads-up', () => {
    // A-d6s5 (Arnold Press + Zercher Squat) is also on Day 4 as A-d4s4; Day 5 sits right after it.
    st().moveSlot('A-d6s5', 5);
    expect(st().moveNote.lines.length).toBeGreaterThan(0);
    expect(st().moveNote.alt).toBe(7); // Day 6 is where it came from; Day 7 is empty
    st().moveSlot('A-d6s5', st().moveNote.alt);
    expect(st().moveNote).toBeNull();
  });
  it('a clashing move leaves the heads-up to its notice and a clean move says where it went in the status line', () => {
    preventionOn(); // off is the default
    useAppStore.setState({ saveFlag: '' });
    st().moveSlot('A-d6s5', 5); // clashes with Day 4
    expect(st().moveNote).not.toBeNull();
    expect(st().saveFlag).toBe('');
    st().moveSlot('A-d6s5', 7); // no clash
    expect(st().moveNote).toBeNull();
    expect(st().saveFlag).toBe('Moved to Day 7');
  });
  it('a new account has injury prevention off: a clashing move shows no heads-up', () => {
    useAppStore.setState({ cfg: structuredClone(DEFAULT_CFG) });
    expect(DEFAULT_CFG.injuryPrevention).toBeUndefined();
    st().moveSlot('A-d6s5', 5);
    expect(st().week.moved['A-d6s5']).toBe(5);
    expect(st().moveNote).toBeNull();
  });
  it('with injury prevention off, a clashing move shows no heads-up, and turning it off drops one showing', () => {
    st().moveSlot('A-d6s5', 5);
    expect(st().moveNote).not.toBeNull();
    st().setInjuryPrevention(false);
    expect('injuryPrevention' in st().cfg).toBe(false); // off is the default, so nothing is kept
    expect(st().moveNote).toBeNull();
    st().moveSlot('A-d6s5', 6);
    st().moveSlot('A-d6s5', 5);
    expect(st().week.moved['A-d6s5']).toBe(5); // the move itself still happens
    expect(st().moveNote).toBeNull();
    expect(st().saveFlag).not.toMatch(/heads-up/);
    st().setInjuryPrevention(true);
    expect(st().cfg.injuryPrevention).toBe(true); // on is saved, since off is the default
    st().moveSlot('A-d6s5', 6);
    st().moveSlot('A-d6s5', 5);
    expect(st().moveNote).not.toBeNull();
  });
  it('a move with no clash has no suggestion', () => {
    st().moveSlot('A-d6s5', 7);
    expect(st().moveNote).toBeNull();
  });
  it('keeps a check-off with its workout across a swap', () => {
    st().checkCard('A-d6s1', true);
    st().swapDays(6, 1);
    expect(st().week.done['A-d6s1']).toBe(true);
    expect(ids(7)).toContain('A-d6s1');
  });
});

describe('day dates', () => {
  it('stamps the rest day with today’s date, keeps it when the rest day moves, and clears it on untick', () => {
    st().setRestDay(3);
    expect(st().week.restOn).toEqual({ 3: restOwnDate(st().weekStart, 3) });
    st().mutateWeek(w => { w.restOn = { 3: '2026-01-04' }; });
    st().swapDays(3, -1); // the swap arrows move the rest day
    expect(st().week.rest).toEqual([2]);
    expect(st().week.restOn).toEqual({ 2: '2026-01-04' });
    st().swapDays(2, 1);
    expect(st().week.rest).toEqual([3]);
    expect(st().week.restOn).toEqual({ 3: '2026-01-04' });
    st().setRestDay(3); // untick
    expect(st().week.rest).toBeUndefined();
    expect(st().week.restOn).toBeUndefined();
    st().setRestDay(3); // ticking again stamps a fresh date
    expect(st().week.restOn).toEqual({ 3: restOwnDate(st().weekStart, 3) });
  });
  it('a check-off dates its board, and unchecking removes the date', () => {
    const cards = () => currentLayout(st().week, st().activeSlots())[3];
    expect(dayDate(cards(), st().logs, st().weekKey(), st().week)).toBeNull();
    st().checkCard('A-d3s1', true);
    expect(dayDate(cards(), st().logs, st().weekKey(), st().week)).toBe(defaultLogDate(st().weekStart));
    st().checkCard('A-d3s1', false);
    expect(dayDate(cards(), st().logs, st().weekKey(), st().week)).toBeNull();
  });
  it('a card ticked on another day and moved in does not take over the day’s date', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const was = st().weekStart; useAppStore.setState({ weekStart: new Date(2026, 10, 8) }); // the week of Sun 8 Nov
    try {
      vi.setSystemTime(new Date('2026-11-10T20:00:00')); st().checkCard('A-d2s1', true);
      vi.setSystemTime(new Date('2026-11-11T09:00:00')); st().moveSlot('A-d2s1', 3); st().checkCard('A-d3s1', true);
      const col3 = currentLayout(st().week, st().activeSlots())[3];
      expect(dayDate(col3, st().logs, st().weekKey(), st().week)).toBe('2026-11-11');
    } finally { vi.useRealTimers(); useAppStore.setState({ weekStart: was }); }
  });
  it('a skipped card moved into a day with nothing ticked does not date it', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const was = st().weekStart; useAppStore.setState({ weekStart: new Date(2026, 10, 8) });
    try {
      vi.setSystemTime(new Date('2026-11-12T09:00:00'));
      st().skipCards(['A-d2s1']); // writes an auto 'skipped' entry dated today
      st().moveSlot('A-d2s1', 5);
      const col5 = currentLayout(st().week, st().activeSlots())[5];
      expect(col5.some(c => c.id === 'A-d2s1')).toBe(true);
      expect(dayDate(col5, st().logs, st().weekKey(), st().week)).toBeNull();
    } finally { vi.useRealTimers(); useAppStore.setState({ weekStart: was }); }
  });
  it('a card ticked on Day 2 and moved to a day with nothing else done does not date that day, and moving it back dates Day 2 again, from what was ticked at home', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const was = st().weekStart; useAppStore.setState({ weekStart: new Date(2026, 10, 8) });
    try {
      vi.setSystemTime(new Date('2026-11-10T20:00:00')); st().checkCard('A-d2s1', true);
      vi.setSystemTime(new Date('2026-11-12T09:00:00')); st().moveSlot('A-d2s1', 7);
      const cols = () => currentLayout(st().week, st().activeSlots());
      expect(cols()[7].some(c => c.id === 'A-d2s1')).toBe(true);
      expect(dayDate(cols()[7], st().logs, st().weekKey(), st().week)).toBeNull();
      expect(st().week.moveTrail).toEqual({ 'A-d2s1': [{ on: '2026-11-12', day: 7 }] });
      vi.setSystemTime(new Date('2026-11-13T09:00:00')); st().moveSlot('A-d2s1', 2);
      expect(st().week.moveTrail).toEqual({ 'A-d2s1': [{ on: '2026-11-12', day: 7 }, { on: '2026-11-13', day: 0 }] });
      expect(dayDate(cols()[2], st().logs, st().weekKey(), st().week)).toBe('2026-11-10'); // ticked at home on the 10th, before it left
    } finally { vi.useRealTimers(); useAppStore.setState({ weekStart: was }); }
  });
  it('swapping days leaves a moved card\'s trail alone: the move is a program day, the swap only reorders the columns', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const was = st().weekStart; useAppStore.setState({ weekStart: new Date(2026, 10, 8) });
    try {
      vi.setSystemTime(new Date('2026-11-10T20:00:00')); st().checkCard('A-d2s1', true);
      vi.setSystemTime(new Date('2026-11-12T09:00:00')); st().moveSlot('A-d2s1', 7);
      const trail = structuredClone(st().week.moveTrail);
      vi.setSystemTime(new Date('2026-11-13T09:00:00')); st().swapDays(3, 1);
      expect(st().week.moved).toEqual({ 'A-d2s1': 7 });
      expect(st().week.moveTrail).toEqual(trail);
    } finally { vi.useRealTimers(); useAppStore.setState({ weekStart: was }); }
  });
  it('the date stays with the workout when days are swapped', () => {
    st().checkCard('A-d6s1', true);
    st().swapDays(6, 1);
    const col7 = currentLayout(st().week, st().activeSlots())[7];
    expect(dayDate(col7, st().logs, st().weekKey(), st().week)).toBe(defaultLogDate(st().weekStart));
  });
});

describe('bulk skip and move (yesterday’s leftovers)', () => {
  beforeEach(preventionOn);
  it('skips every card it is given', () => {
    st().skipCards(['A-d1s1', 'A-d1s2']);
    expect(st().week.skipped).toMatchObject({ 'A-d1s1': true, 'A-d1s2': true });
    expect(saved('weeks/' + st().weekKey()).skipped['A-d1s2']).toBe(true);
  });
  it('moves every card to the workout shown in the column, following swaps', () => {
    st().swapDays(6, 1); // column 7 now shows the Day 6 workout
    st().moveCards(['A-d1s1', 'A-d1s2'], 7);
    expect(st().week.moved).toMatchObject({ 'A-d1s1': 6, 'A-d1s2': 6 });
  });
  it('refuses the rest column', () => {
    st().setRestDay(3);
    st().moveCards(['A-d1s1'], 3);
    expect(st().week.moved['A-d1s1']).toBeUndefined();
  });
  it('warns about clashes, and undo puts the whole batch back', () => {
    // A-d6s5 (Arnold Press + Zercher Squat) is also on Day 4, right before column 5.
    st().moveCards(['A-d6s1', 'A-d6s5'], 5);
    expect(st().week.moved).toMatchObject({ 'A-d6s1': 5, 'A-d6s5': 5 });
    expect(st().moveNote.lines.length).toBeGreaterThan(0);
    expect(st().moveNote.fromShown).toBe(6);
    st().undoMove();
    expect(st().week.moved['A-d6s1']).toBeUndefined();
    expect(st().week.moved['A-d6s5']).toBeUndefined();
    expect(st().moveNote).toBeNull();
  });
});

describe('experiment board', () => {
  beforeEach(() => useAppStore.setState({ experiments: [] }));
  const add = (ex = 'hack', ph = 'hyp', note = '') => { st().saveExperiment({ ex, ph, note }); return st().experiments.at(-1); };

  it('adds, edits and deletes entries, and saves them', () => {
    const e = add('hack', 'hyp', 'try light');
    expect(e).toMatchObject({ ex: 'hack', ph: 'hyp', note: '' }); // the note belongs to the exercise, not the idea
    expect(st().cfg.ex.hack.note).toBe('try light');
    expect(saved('experiments/main').items).toHaveLength(1);
    st().saveExperiment({ id: e.id, ex: 'hack', ph: 'strength', note: '' });
    expect(st().cfg.ex.hack?.note).toBeUndefined(); // emptying the field clears the exercise's note
    expect(st().experiments).toEqual([{ id: e.id, ex: 'hack', ph: 'strength', note: '' }]);
    st().deleteExperiment(e.id);
    expect(st().experiments).toEqual([]);
    expect(saved('experiments/main').items).toEqual([]);
    st().undoRemoved();
    expect(st().experiments).toEqual([{ id: e.id, ex: 'hack', ph: 'strength', note: '' }]);
    expect(saved('experiments/main').items).toHaveLength(1);
  });
  it('creates a new exercise from a typed name, and asks for one when missing', () => {
    expect(st().saveExperiment({ ex: '__new', nn: 'Cable Lateral Raise', ph: null, note: '' })).toBeNull();
    const e = st().experiments.at(-1);
    expect(st().cfg.ex[e.ex].n).toBe('Cable Lateral Raise');
    expect(st().saveExperiment({ ex: '__new', nn: '' })).toMatch(/Choose an exercise/);
    expect(st().saveExperiment({ ex: '' })).toMatch(/Choose an exercise/);
  });
  it('refuses an exercise that is already on the list, but lets an entry be edited', () => {
    const e = add('hack', 'hyp');
    expect(st().saveExperiment({ ex: 'hack', nn: '', ph: 'strength', note: '' })).toMatch(/already on the Ideas to try list/);
    expect(st().saveExperiment({ ex: '__new', nn: 'Hack Squat', ph: null, note: '' })).toMatch(/already on the Ideas to try list/); // a typed name an exercise has is that exercise
    expect(st().saveExperiment({ ex: '__new', nn: 'Cable Lateral Raise', ph: null, note: '' })).toBeNull(); // a name no exercise has is a new one
    expect(st().saveExperiment({ id: e.id, ex: 'hack', ph: 'strength', note: 'x' })).toBeNull();
    expect(st().experiments.filter(x => x.ex === 'hack')).toHaveLength(1);
  });
  it('opens the add-to-program sheet from an entry, carrying the entry along', () => {
    const e = add('hack', 'hyp', 'try light');
    st().openAddToProgram(2, e.id);
    expect(st().modal).toMatchObject({ type: 'slot', idx: null, col: 2, fromExp: e.id });
    st().openAddToProgram(2);
    expect(st().modal.fromExp).toBeUndefined();
  });
  it('adds a catalog exercise picked in the experiment sheet to the library under its catalog id (ADR 036)', () => {
    const fly = { id: 'c:fedb:Cable_Fly', name: 'Cable Fly', data: { eq: 'cable', muscles: { p: ['chest'] } } };
    expect(st().saveExperiment({ ex: fly.id, nn: '', cat: fly, ph: 'hyp', note: '' })).toBeNull();
    expect(st().experiments.at(-1)).toMatchObject({ ex: fly.id, ph: 'hyp' });
    expect(st().cfg.ex[fly.id]).toEqual({ n: 'Cable Fly', eq: 'cable' });
    expect(st().cfg.muscleMap[fly.id]).toEqual({ p: ['chest'] });
  });
  it('adds an entry to a day of this week as a card that follows swaps, and keeps the entry', () => {
    const e = add();
    st().swapDays(6, 1); // column 7 shows the Day 6 workout
    expect(st().addToDay(e.id, 7)).toBe(true);
    const x = st().week.extra[0];
    expect(x).toMatchObject({ day: 6, ex: 'hack', ph: 'hyp' });
    expect(x.id).toMatch(/^X-/);
    expect(currentLayout(st().week, st().activeSlots())[7].map(s => s.id)).toContain(x.id);
    expect(saved('weeks/' + st().weekKey()).extra).toHaveLength(1);
    expect(st().experiments).toHaveLength(1);
  });
  it('refuses the rest day', () => {
    const e = add(); st().setRestDay(3);
    expect(st().addToDay(e.id, 3)).toBe(false);
    expect(st().week.extra).toBeUndefined();
  });
  it('an added card counts, checks off with a planned log, and Remove undoes it all', () => {
    const e = add('legext', 'hyp');
    const before = tally(st().activeSlots(), st().week).total;
    st().addToDay(e.id, 2);
    const id = st().week.extra[0].id;
    expect(tally(st().activeSlots(), st().week).total).toBe(before + 1);
    st().checkCard(id, true);
    st().setPhase(id, 0, 'strength');
    expect(st().logs.legext.some(x => x.slot === id && x.auto)).toBe(true);
    st().removeExtra(id);
    expect(st().week.extra).toBeUndefined();
    expect(st().week.done[id]).toBeUndefined();
    expect(st().week.ph[`${id}:0`]).toBeUndefined();
    expect((st().logs.legext || []).some(x => x.slot === id)).toBe(false);
    expect(tally(st().activeSlots(), st().week).total).toBe(before);
  });
  it('Undo after Remove brings the card back ticked, with one check-off log, never two', () => {
    const e = add('legext', 'hyp'); st().addToDay(e.id, 2); const id = st().week.extra[0].id;
    st().checkCard(id, true); st().setPhase(id, 0, 'strength');
    const week = structuredClone(st().week); const total = tally(st().activeSlots(), st().week).total;
    const autos = () => (st().logs.legext || []).filter(x => x.slot === id && x.auto);
    expect(autos()).toHaveLength(1);
    st().removeExtra(id);
    expect(st().removed).toMatchObject({ scope: 'board:' + st().weekKey(), text: 'Leg Extension ISO hold from this week' });
    expect(autos()).toHaveLength(0);
    st().undoRemoved();
    expect(st().week.extra).toEqual(week.extra);
    expect(st().week.done).toEqual(week.done); expect(st().week.ph).toEqual(week.ph);
    expect(tally(st().activeSlots(), st().week).total).toBe(total);
    expect(autos()).toHaveLength(1);
    expect(saved('logs/legext').entries.filter(x => x.slot === id && x.auto)).toHaveLength(1);
    expect(saved('weeks/' + st().weekKey()).extra).toHaveLength(1);
    st().undoRemoved(); // nothing left to undo
    expect(st().week.extra).toHaveLength(1); expect(autos()).toHaveLength(1);
  });
  it('Undo after Remove does nothing in another week', () => {
    const e = add(); st().addToDay(e.id, 2); const id = st().week.extra[0].id;
    st().removeExtra(id);
    useAppStore.setState({ removed: { ...st().removed } }); // still showing
    const restore = st().removed.restore;
    st().gotoWeek('prev');
    expect(restore()).toBe(false);
  });
  it('Remove keeps sets you logged by hand', () => {
    const e = add('legext', 'hyp'); st().addToDay(e.id, 2); const id = st().week.extra[0].id; const wk = st().weekKey();
    st().submitLog(id, 0, { entry: { d: wk, ph: 'hyp', w: 50, s: 3, r: 12, slot: id, wk }, ph: 'hyp', done: true });
    st().removeExtra(id);
    expect(st().logs.legext.some(x => x.slot === id && !x.auto)).toBe(true);
  });
  it('Remove clears a heads-up about a bulk move that included the card', () => {
    const e = add('legext', 'hyp'); st().addToDay(e.id, 2); const id = st().week.extra[0].id;
    useAppStore.setState({ moveNote: { batch: { [id]: null }, week: st().weekKey(), lines: ['x'], fromShown: 2, to: 3 } });
    st().removeExtra(id);
    expect(st().moveNote).toBeNull();
  });
  it('Remove only works on experiment cards', () => {
    st().removeExtra('A-d1s1');
    expect(st().activeSlots().some(s => s.id === 'A-d1s1')).toBe(true);
  });
  it('deleting an entry leaves the cards already added', () => {
    const e = add(); st().addToDay(e.id, 2); st().deleteExperiment(e.id);
    expect(st().week.extra).toHaveLength(1);
  });
  it('Erase programs clears the list', async () => {
    add(); await st().eraseData({ programs: true });
    expect(st().experiments).toEqual([]);
  });
});

describe('exercise details, default phase and adding to a day', () => {
  it('keeps a weight step per exercise, clears it, and ignores a bad one', async () => {
    const { exInfo } = await import('../lib/data.js');
    expect(exInfo(st().cfg, 'hack').step).toBeUndefined();
    expect(st().saveExerciseDetails('hack', { step: 10 })).toBeNull();
    expect(exInfo(st().cfg, 'hack').step).toBe(10);
    expect(exInfo(st().cfg, 'legext').step).toBeUndefined(); // only that exercise
    expect(st().saveExerciseDetails('hack', { url: '' })).toBeNull(); // left out: stays as saved
    expect(exInfo(st().cfg, 'hack').step).toBe(10);
    st().saveExerciseDetails('hack', { step: 60 });
    expect(exInfo(st().cfg, 'hack').step).toBeUndefined(); // refused value clears it, never stores it
    st().saveExerciseDetails('hack', { step: 5 });
    st().saveExerciseDetails('hack', { step: null });
    expect(exInfo(st().cfg, 'hack').step).toBeUndefined();
  });
  it('saves the step from the Log sheet with the entry', async () => {
    const { exInfo } = await import('../lib/data.js');
    const entry = { d: '2026-09-01', ph: 'hyp', w: 270, s: 4, r: 15, slot: 'A-d3s1', wk: st().weekKey() };
    expect(st().submitLog('A-d3s1', 0, { entry, ph: 'hyp', makeDefault: false, makeExDefault: false, rm: undefined, done: false, step: 10 })).toBe(true);
    expect(exInfo(st().cfg, 'hack').step).toBe(10);
    st().submitLog('A-d3s1', 0, { entry: { ...entry, d: '2026-09-02' }, ph: 'hyp', makeDefault: false, makeExDefault: false, rm: undefined, done: false });
    expect(exInfo(st().cfg, 'hack').step).toBe(10); // not sent: unchanged
    st().submitLog('A-d3s1', 0, { entry: { ...entry, d: '2026-09-03' }, ph: 'hyp', makeDefault: false, makeExDefault: false, rm: undefined, done: false, step: null });
    expect(exInfo(st().cfg, 'hack').step).toBeUndefined();
  });
  it('keeps a video link and equipment over a built-in exercise, and can clear them', async () => {
    const { exInfo } = await import('../lib/data.js');
    expect(exInfo(st().cfg, 'hack')).toMatchObject({ n: 'Hack Squat', eq: 'machine' });
    expect(st().saveExerciseDetails('hack', { url: 'https://example.com/v', eq: 'barbell', ph: '' })).toBeNull();
    expect(exInfo(st().cfg, 'hack')).toMatchObject({ n: 'Hack Squat', url: 'https://example.com/v', eq: 'barbell' });
    st().saveExerciseDetails('hack', { url: '', eq: '', ph: '' });
    expect(exInfo(st().cfg, 'hack').url).toBeFalsy();
    expect(exInfo(st().cfg, 'hack').eq).toBeFalsy();
    expect(st().saveExerciseDetails('hack', { url: 'nope', eq: '', ph: '' })).toMatch(/https/);
  });
  it('each card of an exercise keeps its own program phase (and reps) whatever the exercise default is; a slot default or a week pick still wins', () => {
    const sl = st().activeSlots(); const a = sl.find(s => s.id === 'A-d1s6'); const b = sl.find(s => s.id === 'A-d4s5'); // chest press: strength, then hypertrophy
    st().saveExerciseDetails('chestpress', { url: '', eq: '', ph: 'iso' });
    expect(phaseOf(st().cfg, st().week, a, 0)).toBe('strength');
    expect(phaseOf(st().cfg, st().week, b, 1)).toBe('hyp');
    st().setPhase('A-d1s6', 0, 'exp');
    expect(phaseOf(st().cfg, st().week, a, 0)).toBe('exp');
    useAppStore.setState({ cfg: { ...st().cfg, phDef: { 'A-d4s5:1': 'exp' } } });
    expect(phaseOf(st().cfg, st().week, b, 1)).toBe('exp');
  });
  it('the exercise default phase fills a card that has no phase of its own', () => {
    st().saveExerciseDetails('chestpress', { url: '', eq: '', ph: 'iso' });
    const card = { id: 'X-none', items: [{ ex: 'chestpress', ph: null }] };
    expect(phaseOf(st().cfg, st().week, card, 0)).toBe('iso');
  });
  it('adds an exercise or a new one to one day of this week only', () => {
    expect(st().addExerciseToDay(2, { ex: 'facepull', ph: 'hyp', note: 'light' })).toBeNull();
    expect(st().addExerciseToDay(2, { ex: '__new', nn: 'Hip 90/90', ne: 'bodyweight', ph: 'hyp' })).toBeNull();
    const extras = st().activeSlots().filter(s => s.added);
    expect(extras).toHaveLength(2);
    expect(extras[0].items[0]).toMatchObject({ ex: 'facepull', ph: 'hyp' });
    expect(extras[1].items[0].ph).toBe('hyp');
    expect(st().addExerciseToDay(2, { ex: '', nn: '' })).toMatch(/Choose/);
  });
  it('adds a catalog exercise picked in the day sheet to the library and to that day (ADR 036)', () => {
    const fly = { id: 'c:fedb:Cable_Fly', name: 'Cable Fly', data: { eq: 'cable', muscles: { p: ['chest'] } } };
    expect(st().addExerciseToDay(2, { ex: fly.id, nn: '', cat: fly, ph: 'hyp' })).toBeNull();
    expect(st().cfg.ex[fly.id]).toEqual({ n: 'Cable Fly', eq: 'cable' });
    expect(st().cfg.muscleMap[fly.id]).toEqual({ p: ['chest'] });
    expect(st().activeSlots().filter(s => s.added && s.items[0].ex === fly.id)).toHaveLength(1);
  });
});

describe('mobility phase', () => {
  it('has its own sets × reps, and never turns a 1RM into a target', async () => {
    const { PHASES, PH_KEYS } = await import('../lib/data.js');
    const { rxOf, baseTargetOf } = await import('../lib/logic.js');
    expect(PH_KEYS).toContain('mob');
    expect(PHASES.mob.label).toBe('Mobility');
    expect(rxOf(st().cfg, { ex: 'canoe' }, 'mob')).toBe('2 × 30 s');
    const cfg = { ...st().cfg, rm: { canoe: 100 } };
    expect(baseTargetOf(cfg, {}, { ex: 'canoe', w: 10 }, 'mob')).toMatchObject({ w: 10, src: 'program' });
    st().saveExerciseDetails('canoe', { url: '', eq: '', ph: 'mob' });
    expect(st().cfg.exPh.canoe).toBe('mob');
  });
});

describe('equipment from the log sheet', () => {
  it('changing it updates the exercise everywhere, and the new options exist', async () => {
    const { exInfo, EQUIPMENT } = await import('../lib/data.js');
    expect(EQUIPMENT).toMatchObject({ ezbar: 'EZ bar', shortbar: 'Short barbell' });
    const entry = { d: '2026-10-01', ph: 'hyp', w: 270, s: 4, r: 15 };
    expect(st().submitLog('A-d3s1', 0, { entry, ph: 'hyp', eq: 'ezbar' })).toBe(true);
    expect(exInfo(st().cfg, 'hack').eq).toBe('ezbar');
    expect(exInfo(st().cfg, 'hack').n).toBe('Hack Squat');
    st().submitLog('A-d3s1', 0, { entry, ph: 'hyp', eq: 'machine' }); // back to the built-in value: no leftover override
    expect(st().cfg.ex.hack).toBeUndefined();
    st().submitLog('A-d3s1', 0, { entry, ph: 'hyp' }); // untouched
    expect(exInfo(st().cfg, 'hack').eq).toBe('machine');
  });
});

describe('the board add button', () => {
  it('aims the add sheet at the board program and the program day shown in that column', () => {
    useAppStore.setState({ edProg: 'B', edDay: 5 });
    st().openAddToProgram(2);
    expect(st().modal).toMatchObject({ type: 'slot', idx: null, col: 2, target: { key: 'A', day: 2 } });
    expect(st().edProg).toBe('B'); expect(st().edDay).toBe(5); // the Program tab is untouched
    st().closeModal();
  });
  it('saves to that program day, not the Program tab selection', () => {
    useAppStore.setState({ edProg: 'B', edDay: 5 });
    st().openAddToProgram(2);
    const before = st().programs.A.days[1].slots.length;
    expect(st().saveSlot({ id: null, sec: 'Regular', tier: 'Accessory', type: 'single', day: 2, idx: null, note: '', target: st().modal.target, items: [{ ex: 'facepull', ph: 'hyp', w: null, rx: '', note: '' }] })).toBeNull();
    expect(st().programs.A.days[1].slots).toHaveLength(before + 1);
    expect(st().programs.B.days[4].slots.some(x => x.items[0].ex === 'facepull' && x.sec === 'Regular' && x.tier === 'Accessory' && x.id.includes('-x'))).toBe(false);
    expect(st().modal).toBeNull();
  });
});

describe('promoting an Experiment entry to the program', () => {
  const form = (target, fromExp) => ({ id: null, sec: 'Regular', tier: 'Accessory', type: 'single', day: target.day, idx: null, note: '', target, ...(fromExp ? { fromExp } : {}), items: [{ ex: 'facepull', ph: 'hyp', w: null, rx: '', note: '' }] });
  beforeEach(() => useAppStore.setState({ experiments: [{ id: 'E1', ex: 'facepull', ph: 'hyp', note: '' }, { id: 'E2', ex: 'hack', ph: null, note: '' }] }));
  it('takes the entry off the list when the card is saved, and one Undo removes the card and puts the entry back in place', () => {
    st().openAddToProgram(2, 'E1');
    const target = st().modal.target; const before = structuredClone(st().programs.A);
    expect(st().saveSlot(form(target, 'E1'))).toBeNull();
    expect(st().programs.A.days[1].slots).toHaveLength(before.days[1].slots.length + 1);
    expect(st().experiments.map(e => e.id)).toEqual(['E2']);
    expect(saved('experiments/main').items.map(e => e.id)).toEqual(['E2']);
    st().undoRemoved();
    expect(st().programs.A).toEqual(before);
    expect(st().experiments.map(e => e.id)).toEqual(['E1', 'E2']);
    expect(saved('experiments/main').items.map(e => e.id)).toEqual(['E1', 'E2']);
    st().undoRemoved(); // a second Undo changes nothing
    expect(st().programs.A).toEqual(before);
  });
  it('leaves the list alone when the save is refused or the card is not from an entry', () => {
    st().openAddToProgram(2, 'E1');
    const target = st().modal.target;
    expect(st().saveSlot({ ...form(target, 'E1'), items: [{ ex: '', nn: '', ph: 'hyp', w: null }] })).toMatch(/Choose an exercise/);
    expect(st().experiments).toHaveLength(2);
    expect(st().saveSlot(form(target))).toBeNull();
    expect(st().experiments).toHaveLength(2);
  });
});

describe('video link on an existing exercise', () => {
  it('the experiment sheet save updates the link everywhere', async () => {
    const { exInfo } = await import('../lib/data.js');
    expect(st().saveExperiment({ ex: 'hack', ph: 'hyp', nu: 'https://example.com/hack' })).toBeNull();
    expect(exInfo(st().cfg, 'hack').url).toBe('https://example.com/hack');
    const id = st().experiments.at(-1).id; // saving it again is an edit of that entry, not a second one
    expect(st().saveExperiment({ id, ex: 'hack', ph: 'hyp', nu: 'nope' })).toMatch(/https/);
    st().saveExperiment({ id, ex: 'hack', ph: 'hyp', nu: '' }); // clearing removes it
    expect(exInfo(st().cfg, 'hack').url).toBeFalsy();
  });
  it('keeps a link that is already there when it is not changed', async () => {
    const { exInfo } = await import('../lib/data.js');
    st().saveExperiment({ ex: 'canoe', ph: null, nu: 'https://youtu.be/yR6EnBqjKNs' });
    expect(st().cfg.ex.canoe).toBeUndefined();
    expect(exInfo(st().cfg, 'canoe').url).toBe('https://youtu.be/yR6EnBqjKNs');
  });
});

describe('video link from the log sheet', () => {
  it('saving a log with a new link updates the exercise for every card', async () => {
    const { exInfo } = await import('../lib/data.js');
    const entry = { d: '2026-10-01', ph: 'hyp', w: 270, s: 4, r: 15 };
    st().submitLog('A-d3s1', 0, { entry, ph: 'hyp', url: 'https://example.com/hack' });
    expect(exInfo(st().cfg, 'hack').url).toBe('https://example.com/hack');
    st().submitLog('A-d3s1', 0, { entry, ph: 'hyp' }); // field not offered: link left alone
    expect(exInfo(st().cfg, 'hack').url).toBe('https://example.com/hack');
  });
});

describe('bug check fixes', () => {
  it('"default everywhere" from the log leaves a slot default on a card with its own program phase, and the picked phase shows this week', () => {
    useAppStore.setState({ cfg: { ...st().cfg, phDef: { 'A-d1s6:0': 'exp' } } });
    const entry = { d: '2026-10-01', ph: 'hyp', w: 35, s: 4, r: 15 };
    st().submitLog('A-d1s6', 0, { entry, ph: 'hyp', makeExDefault: true });
    const s6 = st().activeSlots().find(s => s.id === 'A-d1s6');
    expect(st().cfg.phDef['A-d1s6:0']).toBe('exp');
    expect(st().cfg.exPh.chestpress).toBe('hyp');
    expect(phaseOf(st().cfg, st().week, s6, 0)).toBe('hyp'); // the phase picked for this log stays this week; the slot default is untouched
  });
  it('"default everywhere" keeps the phase you just picked on a card whose program phase differs', () => {
    const entry = { d: '2026-10-01', ph: 'hyp', w: 35, s: 4, r: 15 };
    st().submitLog('A-d1s6', 0, { entry, ph: 'hyp', makeExDefault: true }); // chest press card A-d1s6 is Strength in the program
    const s6 = st().activeSlots().find(s => s.id === 'A-d1s6');
    expect(st().cfg.exPh.chestpress).toBe('hyp');
    expect(phaseOf(st().cfg, st().week, s6, 0)).toBe('hyp'); // not snapped back to Strength
    expect(st().logs.chestpress.at(-1).ph).toBe('hyp');
  });
  it('"default everywhere" does not drop a phase picked for another card of the exercise that has its own phase', () => {
    const slots = st().activeSlots(); const seen = {}; let pair = null;
    slots.forEach(sl => sl.items.forEach((x, i) => { if (seen[x.ex] && seen[x.ex][0].id !== sl.id && !pair) pair = [seen[x.ex], [sl, i]]; (seen[x.ex] = seen[x.ex] || [sl, i]); }));
    const [[a, ai], [b, bi]] = pair;
    st().mutateWeek(w => { w.ph[`${b.id}:${bi}`] = 'strength'; });
    st().submitLog(a.id, ai, { entry: { d: '2026-10-01', ph: 'hyp', w: 35, s: 4, r: 15 }, ph: 'hyp', makeExDefault: true });
    const card = st().activeSlots().find(x => x.id === b.id);
    expect(card.items[bi].ph).toBeTruthy();
    expect(st().week.ph[`${b.id}:${bi}`]).toBe('strength');
    expect(phaseOf(st().cfg, st().week, card, bi)).toBe('strength'); // its own pick stays
  });
  it('a 1RM does not set the target; a weight you log does, for the same exercise and phase on other days', async () => {
    const { targetOf, planRows } = await import('../lib/logic.js');
    useAppStore.setState({ cfg: { ...st().cfg, rm: { hack: 300 } } });
    const other = st().slotById('A-d5s3'); expect(other.items[0].ex).toBe('hack');
    expect(phaseOf(st().cfg, st().week, other, 0)).toBe('hyp');
    expect(targetOf(st().cfg, st().logs, other.items[0], 'hyp')).toMatchObject({ w: 270, src: 'program' }); // not 65% of the 1RM
    st().submitLog('A-d3s1', 0, { entry: { d: '2026-10-01', ph: 'hyp', w: 280, s: 4, r: 15 }, ph: 'hyp' });
    expect(targetOf(st().cfg, st().logs, other.items[0], 'hyp')).toMatchObject({ w: 280, src: 'last session' });
    expect(planRows(st().cfg, st().logs, other.items[0], 'hyp')[0].w).toBe(280);
  });
  it('a one-week card keeps the phase picked when it was added, even with an exercise default', () => {
    st().saveExerciseDetails('chestpress', { url: '', eq: '', ph: 'iso' });
    st().addExerciseToDay(2, { ex: 'chestpress', ph: 'hyp' });
    const card = st().activeSlots().find(s => s.added);
    expect(phaseOf(st().cfg, st().week, card, 0)).toBe('hyp');
  });
  it('Mobility sets are held for time, like Isometric', async () => {
    const { planRows } = await import('../lib/logic.js');
    expect(planRows(st().cfg, {}, { ex: 'canoe' }, 'mob')).toEqual([{ w: null, sec: 30 }, { w: null, sec: 30 }]);
  });
  it('unchecking a card removes its check-off entry', () => {
    st().checkCard('A-d3s1', true);
    expect(st().logs.hack).toHaveLength(1);
    st().checkCard('A-d3s1', false);
    expect(st().logs.hack).toEqual([]);
  });
  it('history waits for the data source instead of reading too early', async () => {
    const mode = st().storeMode;
    useAppStore.setState({ storeMode: 'loading', weekHist: null });
    mem['ironlog:weeks/2026-01-04'] = JSON.stringify({ done: { x: true } });
    const p = st().loadHistory();
    await Promise.resolve();
    expect(st().weekHist).toBeNull(); // still waiting
    useAppStore.setState({ storeMode: mode });
    await p;
    expect(st().weekHist['2026-01-04']).toBeTruthy();
  });
  it('a failed history load sets historyFailed and the next good load clears it', async () => {
    useAppStore.setState({ weekHist: null, historyFailed: false });
    mem['ironlog:weeks/2026-01-04'] = JSON.stringify({ done: { x: true } });
    const spy = vi.spyOn(localStorage, 'key').mockImplementation(() => { throw new Error('read failed'); });
    try {
      await st().loadHistory();
      expect(st().historyFailed).toBe(true);
      expect(st().historyLoading).toBe(false);
    } finally { spy.mockRestore(); }
    await st().loadHistory();
    expect(st().historyFailed).toBe(false);
    expect(st().weekHist['2026-01-04']).toBeTruthy();
  });
  it('ticking both default boxes keeps the slot default', () => {
    const entry = { d: '2026-10-01', ph: 'hyp', w: 35, s: 4, r: 15 };
    st().submitLog('A-d1s6', 0, { entry, ph: 'hyp', makeDefault: true, makeExDefault: true });
    expect(st().cfg.phDef['A-d1s6:0']).toBe('hyp');
    expect(st().cfg.exPh.chestpress).toBe('hyp');
  });
  it('the Details default phase leaves a slot default on a card with its own phase', () => {
    useAppStore.setState({ cfg: { ...st().cfg, phDef: { 'A-d1s6:0': 'exp' } } });
    st().saveExerciseDetails('chestpress', { url: '', eq: '', ph: 'iso' });
    const s6 = st().activeSlots().find(s => s.id === 'A-d1s6');
    expect(st().cfg.phDef['A-d1s6:0']).toBe('exp');
    expect(phaseOf(st().cfg, st().week, s6, 0)).toBe('exp');
  });
  it('"default everywhere" on a one-week card shows the phase picked in the log sheet', () => {
    st().addExerciseToDay(2, { ex: 'chestpress', ph: 'hyp' });
    const card = st().activeSlots().find(s => s.added);
    st().submitLog(card.id, 0, { entry: { d: '2026-10-01', ph: 'strength', w: 35, s: 4, r: 6 }, ph: 'strength', makeExDefault: true });
    expect(st().cfg.exPh.chestpress).toBe('strength');
    expect(phaseOf(st().cfg, st().week, st().slotById(card.id), 0)).toBe('strength');
  });
  it('built-in Canoe Stretch and Desk Bands are normal cards that log, in their Home section', () => {
    st().checkCard('A-d3s9', true); // Desk Bands, Day 3 (Home)
    expect(st().logs.deskbands).toHaveLength(1);
    expect(st().activeSlots().filter(s => s.items[0].ex === 'canoe').every(s => s.sec === 'Home')).toBe(true);
  });
});

describe('body weight goal', () => {
  it('saves a target with the latest weigh-in as its start, and can remove it', () => {
    useAppStore.setState({ body: [{ wk: '2026-09-27', d: '2026-09-27', w: 195 }] });
    expect(st().setBodyGoal('180', '2026-12-01')).toBe(true);
    expect(st().cfg.bwGoal).toEqual({ w: 180, start: { w: 195, d: '2026-09-27' }, by: '2026-12-01' });
    expect(st().setBodyGoal('abc')).toBe(false);
    st().clearBodyGoal();
    expect(st().cfg.bwGoal).toBeUndefined();
    st().undoRemoved();
    expect(st().cfg.bwGoal).toEqual({ w: 180, start: { w: 195, d: '2026-09-27' }, by: '2026-12-01' });
    expect(saved('config/main').bwGoal.w).toBe(180);
  });
  it('Undo after deleting a weigh-in puts it back, unless that week was weighed again', () => {
    const e1 = { wk: '2026-09-20', d: '2026-09-21', w: 196 }; const e2 = { wk: '2026-09-27', d: '2026-09-27', w: 195 };
    useAppStore.setState({ body: [e1, e2] });
    st().deleteBodyWeight('2026-09-20');
    expect(st().removed).toMatchObject({ scope: 'body' });
    st().undoRemoved();
    expect(st().body).toEqual([e1, e2]);
    expect(saved('body/main').entries).toEqual([e1, e2]);
    st().deleteBodyWeight('2026-09-20');
    useAppStore.setState({ body: [{ ...e1, w: 199 }, e2] });
    st().undoRemoved();
    expect(st().body.map(x => x.w)).toEqual([199, 195]);
  });
  it('a goal set before any weigh-in starts from the first one', () => {
    st().setBodyGoal('180');
    expect(st().cfg.bwGoal.start).toBeUndefined();
    st().saveBodyWeight(200);
    expect(st().cfg.bwGoal.start.w).toBe(200);
  });
});

describe('lift weight goal', () => {
  it('saves a goal per phase with your best in that phase as its start, and can remove one', () => {
    useAppStore.setState({ logs: { hack: [{ d: '2026-09-20', ph: 'strength', w: 300, s: 4, r: 6 }, { d: '2026-09-27', ph: 'hyp', w: 270, s: 4, r: 12 }] } });
    expect(st().setLiftGoal('hack', 'hyp', '315', '2026-12-01')).toBe(true);
    expect(st().setLiftGoal('hack', 'any', '350')).toBe(true);
    expect(st().cfg.liftGoals.hack).toEqual({ hyp: { w: 315, start: 270, by: '2026-12-01' }, any: { w: 350, start: 300 } });
    expect(st().setLiftGoal('hack', 'hyp', 'abc')).toBe(false);
    expect(st().setLiftGoal('hack', 'nope', '300')).toBe(false);
    st().clearLiftGoal('hack', 'hyp');
    expect(st().cfg.liftGoals.hack).toEqual({ any: { w: 350, start: 300 } });
    st().clearLiftGoal('hack', 'any');
    expect(st().cfg.liftGoals).toBeUndefined();
    expect(st().removed).toMatchObject({ scope: 'liftgoal:hack', text: 'the any phase goal' });
    st().undoRemoved();
    expect(st().cfg.liftGoals).toEqual({ hack: { any: { w: 350, start: 300 } } });
    expect(saved('config/main').liftGoals.hack.any.w).toBe(350);
  });
  it('moves a goal to another phase, but not onto one that has a goal', () => {
    useAppStore.setState({ logs: { hack: [{ d: '2026-09-20', ph: 'strength', w: 300, s: 4, r: 6 }] } });
    st().setLiftGoal('hack', 'hyp', '300'); st().setLiftGoal('hack', 'any', '350');
    expect(st().setLiftGoal('hack', 'any', '320', '', 'hyp')).toBe(false);
    expect(st().setLiftGoal('hack', 'strength', '320', '', 'hyp')).toBe(true);
    expect(st().cfg.liftGoals.hack).toEqual({ strength: { w: 320, start: 300 }, any: { w: 350, start: 300 } });
  });
  it('says so when a logged set reaches a goal in its phase', () => {
    st().setLiftGoal('hack', 'strength', '280');
    const wk = st().weekKey();
    st().submitLog('A-d3s1', 0, { entry: { d: wk, ph: 'hyp', w: 285, s: 4, r: 10, slot: 'A-d3s1', wk }, ph: 'hyp', done: true });
    expect(st().saveFlag).not.toMatch(/^Goal reached/);
    st().setLiftGoal('hack', 'hyp', '300');
    st().submitLog('A-d3s1', 0, { entry: { d: wk, ph: 'hyp', w: 305, s: 4, r: 10, slot: 'A-d3s1', wk }, ph: 'hyp', done: true });
    expect(st().saveFlag).toMatch(/^Goal reached: 300 lb on .* \(Hypertrophy\)/);
  });
});

describe('custom equipment', () => {
  it('adds equipment, picks a free id, and refuses a repeat', () => {
    expect(st().addEquipment(' Landmine ')).toBe('x:landmine');
    expect(st().cfg.equipment).toEqual({ 'x:landmine': 'Landmine' });
    expect(saved('config/main').equipment).toEqual({ 'x:landmine': 'Landmine' });
    expect(st().addEquipment('landmine')).toBeNull();
    expect(st().addEquipment('Barbell')).toBeNull();
    expect(st().addEquipment('')).toBeNull();
    expect(st().cfg.equipment).toEqual({ 'x:landmine': 'Landmine' });
  });
  it('shows on an exercise, and is removable only once no exercise uses it', () => {
    const id = st().addEquipment('Landmine');
    st().applyExerciseEq('hack', id);
    expect(st().cfg.ex.hack.eq).toBe('x:landmine');
    expect(st().removeEquipment(id)).toBe(false);
    expect(st().cfg.equipment).toEqual({ 'x:landmine': 'Landmine' });
    expect(st().saveFlag).toMatch(/Landmine is on Hack Squat/);
    st().applyExerciseEq('hack', 'barbell');
    expect(st().removeEquipment(id)).toBe(true);
    expect(st().cfg.equipment).toBeUndefined();
    expect(st().removeEquipment('barbell')).toBe(false);
  });
});

describe('exercise frequency goal', () => {
  it('saves times a week for an exercise, refuses 0 and 8, and removes with undo', () => {
    expect(st().setFreqGoal('hack', '3')).toBe(true);
    expect(st().cfg.freqGoals).toEqual({ hack: 3 });
    expect(st().setFreqGoal('hack', '0')).toBe(false);
    expect(st().setFreqGoal('hack', 8)).toBe(false);
    expect(st().setFreqGoal('hack', '2.5')).toBe(false);
    expect(st().cfg.freqGoals).toEqual({ hack: 3 });
    expect(saved('config/main').freqGoals).toEqual({ hack: 3 });
    st().clearFreqGoal('hack');
    expect(st().cfg.freqGoals).toBeUndefined();
    expect(st().removed).toMatchObject({ scope: 'freqgoal' });
    st().undoRemoved();
    expect(st().cfg.freqGoals).toEqual({ hack: 3 });
  });
});

describe('undoing an uncheck', () => {
  const logIt = () => { const wk = st().weekKey(); st().submitLog('A-d3s1', 0, { entry: { d: wk, ph: 'hyp', w: 275, s: 4, r: 12, slot: 'A-d3s1', wk }, ph: 'hyp', done: true }); };
  it('puts back the entries and the tick', () => {
    logIt();
    st().checkCard('A-d3s1', false);
    expect(st().logs.hack).toEqual([]);
    st().undoUncheck();
    expect(st().logs.hack).toEqual([expect.objectContaining({ w: 275, r: 12 })]);
    expect(st().week.done['A-d3s1']).toBe(true);
    expect(st().uncheckNote).toBeNull();
    expect(saved('logs/hack').entries).toHaveLength(1);
  });
  it('does not duplicate an entry or drop one logged in between', () => {
    logIt();
    st().checkCard('A-d3s1', false);
    const wk = st().weekKey();
    st().addEntry('A-d3s1', 0, { d: wk, ph: 'hyp', w: 280, s: 3, r: 10, slot: 'A-d3s1', wk });
    st().undoUncheck();
    expect(st().logs.hack.map(e => e.w).sort()).toEqual([275, 280]);
    st().undoUncheck(); // nothing left to undo
    expect(st().logs.hack).toHaveLength(2);
  });
  it('offers undo for any uncheck, and a new check-off replaces the offer', () => {
    st().checkCard('A-d3s1', true);
    expect(st().uncheckNote).toBeNull(); // ticking isn't an uncheck
    st().checkCard('A-d3s1', false); // only a check-off entry was there
    expect(st().uncheckNote.text).toBe('Unchecked Hack Squat.');
    st().checkCard('A-d1s1', true);
    expect(st().uncheckNote).toBeNull();
  });
  it('undoing a plain uncheck ticks the card again and brings back its check-off entry', () => {
    st().checkCard('A-d3s1', true);
    st().checkCard('A-d3s1', false);
    expect(st().logs.hack).toEqual([]);
    st().undoUncheck();
    expect(st().week.done['A-d3s1']).toBe(true);
    expect(st().logs.hack).toEqual([expect.objectContaining({ auto: true, slot: 'A-d3s1' })]);
  });
  it('names the day when a whole day is unticked', () => {
    st().checkDay(3, true); st().checkDay(3, false);
    expect(st().uncheckNote.text).toMatch(/^Unchecked Day 3/);
    st().undoUncheck();
    expect(st().week.done['A-d3s1']).toBe(true);
  });
});

describe('exercise library', () => {
  it('saves name, video, equipment, 1RM, default phase and muscles in one go', async () => {
    const { exInfo } = await import('../lib/data.js');
    expect(st().createLibraryExercise({ name: '  Cable   Lateral Raise ', url: 'https://example.com/v', eq: 'cable', rm: '40', ph: 'hyp', tags: { p: ['sidedelt'], s: ['traps'] } })).toBeNull();
    const id = Object.keys(st().cfg.ex).find(k => st().cfg.ex[k].n === 'Cable Lateral Raise');
    expect(exInfo(st().cfg, id)).toMatchObject({ n: 'Cable Lateral Raise', url: 'https://example.com/v', eq: 'cable' });
    expect(st().cfg.rm[id]).toBe(40); expect(st().cfg.exPh[id]).toBe('hyp');
    expect(st().cfg.muscleMap[id]).toEqual({ p: ['sidedelt'], s: ['traps'] });
    expect(st().modal).toBeNull();
  });
  it('refuses a missing, duplicate or bad-link new exercise', () => {
    expect(st().createLibraryExercise({ name: '  ' })).toMatch(/name/);
    expect(st().createLibraryExercise({ name: 'hack squat' })).toMatch(/already/);
    expect(st().createLibraryExercise({ name: 'New thing', url: 'nope' })).toMatch(/https/);
    expect(Object.keys(st().cfg.ex)).toEqual([]);
  });
  it('renames your own exercise but not a built-in, and refuses a name that is taken', () => {
    st().createLibraryExercise({ name: 'My Lift' });
    const id = Object.keys(st().cfg.ex)[0];
    expect(st().saveExerciseDetails(id, { name: 'Hack Squat' })).toMatch(/already/);
    expect(st().saveExerciseDetails(id, { name: 'Renamed Lift' })).toBeNull();
    expect(st().cfg.ex[id].n).toBe('Renamed Lift');
    st().saveExerciseDetails('hack', { name: 'Something Else' });
    expect(st().cfg.ex.hack && st().cfg.ex.hack.n).toBeUndefined();
  });
  it('1RM and muscles: clearing the 1RM, and going back to the default muscles', async () => {
    const { exInfo } = await import('../lib/data.js');
    st().saveExerciseDetails('hack', { rm: '400', tags: { p: ['hamstrings'], s: [] } });
    expect(st().cfg.rm.hack).toBe(400); expect(st().cfg.muscleMap.hack).toEqual({ p: ['hamstrings'], s: [] });
    st().saveExerciseDetails('hack', { rm: '', tags: null });
    expect(st().cfg.rm.hack).toBeUndefined(); expect(st().cfg.muscleMap.hack).toBeUndefined();
    st().saveExerciseDetails('hack', { tags: { p: ['quads'], s: ['adductors', 'glutes'] } }); // same as the default
    expect(st().cfg.muscleMap.hack).toBeUndefined();
    st().saveExerciseDetails('hack', { rm: '350' }); // fields left out stay as they were
    expect(exInfo(st().cfg, 'hack')).toMatchObject({ eq: 'machine' });
    expect(st().cfg.muscleMap.hack).toBeUndefined();
  });
  it('deletes only your own exercises that nothing uses', () => {
    st().createLibraryExercise({ name: 'Throwaway', rm: '10', tags: { p: ['chest'], s: [] } });
    const id = Object.keys(st().cfg.ex)[0];
    expect(st().deleteExercise('hack')).toMatch(/Built-in/);
    useAppStore.setState({ logs: { [id]: [{ d: '2026-10-01', w: 10, s: 1, r: 1 }] } });
    expect(st().deleteExercise(id)).toMatch(/in your logs/);
    useAppStore.setState({ logs: {}, experiments: [{ id: 'e1', ex: id, ph: null, note: '' }] });
    expect(st().deleteExercise(id)).toMatch(/Ideas to try list/);
    useAppStore.setState({ experiments: [] });
    expect(st().deleteExercise(id)).toBeNull();
    expect(st().cfg.ex[id]).toBeUndefined(); expect(st().cfg.rm[id]).toBeUndefined(); expect(st().cfg.muscleMap[id]).toBeUndefined();
  });
  it('synced (ADR 024): an exercise you own under a built-in id keeps every value, can be renamed and deleted', async () => {
    const { listBuiltinExercises, exInfo } = await import('../lib/data.js');
    listBuiltinExercises(false);
    try {
      useAppStore.setState({ cfg: { ...structuredClone(DEFAULT_CFG), ex: { hack: { n: 'Hack Squat', eq: 'machine' } } }, programs: { A: BUILTIN.A, B: BUILTIN.B } });
      st().saveExerciseDetails('hack', { eq: 'machine', url: '' }); // the built-in's value is kept, not pruned, so the entry never empties out
      expect(st().cfg.ex.hack).toEqual({ n: 'Hack Squat', eq: 'machine' });
      st().saveExerciseDetails('hack', { eq: '' }); // clearing still hides the built-in value under it
      expect(exInfo(st().cfg, 'hack').eq).toBe('');
      expect(st().saveExerciseDetails('hack', { name: 'Hack Squat, heels up' })).toBeNull();
      expect(st().cfg.ex.hack.n).toBe('Hack Squat, heels up');
      expect(st().deleteExercise('hack')).toMatch(/still used in Program A/); // still on cards, not refused as built-in
      useAppStore.setState({ programs: { A: { ...BUILTIN.A, days: [] }, B: { ...BUILTIN.B, days: [] } } });
      expect(st().deleteExercise('hack')).toBeNull();
      expect(st().cfg.ex.hack).toBeUndefined();
    } finally { listBuiltinExercises(true); }
  });
  it('Undo brings a deleted exercise back with its 1RM and muscles, saved', () => {
    st().createLibraryExercise({ name: 'Throwaway', rm: '10', tags: { p: ['chest'], s: [] } });
    const id = Object.keys(st().cfg.ex)[0]; const before = structuredClone(st().cfg);
    st().deleteExercise(id);
    expect(st().removed).toMatchObject({ scope: 'exercises', text: 'Throwaway' });
    st().undoRemoved();
    expect(st().cfg.ex[id]).toEqual(before.ex[id]); expect(st().cfg.rm[id]).toBe(before.rm[id]); expect(st().cfg.muscleMap[id]).toEqual(before.muscleMap[id]);
    expect(saved('config/main').ex[id]).toEqual(before.ex[id]);
  });
});

// Catalog exercises (ADR 026): added as a snapshot under their c: id, a Library item, removable from the library like your own.
describe('catalog exercises', () => {
  const SQUAT = { id: 'c:fedb:Barbell_Squat', name: ' Barbell  Squat ', data: { eq: 'barbell', muscles: { p: ['quads'], s: ['glutes'] }, level: 'beginner' } };
  it('adds a snapshot (name, equipment, muscles) to the library and saves it; refuses a second add or a name you already use', () => {
    expect(st().addCatalogExercise(SQUAT)).toBeNull();
    expect(st().cfg.ex[SQUAT.id]).toEqual({ n: 'Barbell Squat', eq: 'barbell' });
    expect(st().cfg.muscleMap[SQUAT.id]).toEqual({ p: ['quads'], s: ['glutes'] });
    expect(saved('config/main').ex[SQUAT.id]).toEqual({ n: 'Barbell Squat', eq: 'barbell' });
    expect(st().addCatalogExercise(SQUAT)).toMatch(/Already in your library/);
    expect(st().addCatalogExercise({ ...SQUAT, id: 'c:fedb:Other', name: 'barbell squat' })).toMatch(/already have an exercise called/);
    expect(st().addCatalogExercise({ ...SQUAT, id: 'squat' })).toMatch(/can’t be added/);
  });
  it('a stretch-like item keeps mob; unknown equipment is left out', () => {
    st().addCatalogExercise({ id: 'c:fedb:Calf', name: 'Calf Stretch', data: { eq: 'hoverboard', muscles: { p: ['calves'], mob: true } } });
    expect(st().cfg.ex['c:fedb:Calf']).toEqual({ n: 'Calf Stretch' });
    expect(st().cfg.muscleMap['c:fedb:Calf']).toEqual({ p: ['calves'], mob: true });
  });
  it('your changes stay yours and never rename it; it can be removed from the library and Undo brings it back', () => {
    st().addCatalogExercise(SQUAT);
    st().saveExerciseDetails(SQUAT.id, { name: 'Renamed', url: 'https://youtu.be/x', eq: 'trapbar' });
    expect(st().cfg.ex[SQUAT.id]).toEqual({ n: 'Barbell Squat', eq: 'trapbar', url: 'https://youtu.be/x' });
    expect(st().deleteExercise(SQUAT.id)).toBeNull();
    expect(st().cfg.ex[SQUAT.id]).toBeUndefined(); expect(st().cfg.muscleMap[SQUAT.id]).toBeUndefined();
    st().undoRemoved();
    expect(st().cfg.ex[SQUAT.id]).toEqual({ n: 'Barbell Squat', eq: 'trapbar', url: 'https://youtu.be/x' });
    expect(st().cfg.muscleMap[SQUAT.id]).toEqual({ p: ['quads'], s: ['glutes'] });
  });
  it('on a card, it checks off and logs under its c: id like any exercise, with no entry lost or doubled, and cannot be removed while used', () => {
    st().addCatalogExercise(SQUAT);
    const A = structuredClone(BUILTIN.A); A.days.flatMap(d => d.slots).find(x => x.id === 'A-d3s1').items[0].ex = SQUAT.id; // was Hack Squat
    useAppStore.setState({ programs: { A, B: BUILTIN.B } });
    st().checkCard('A-d3s1', true);
    expect(st().logs[SQUAT.id]).toEqual([expect.objectContaining({ auto: true, slot: 'A-d3s1', wk: st().weekKey() })]);
    const wk = st().weekKey();
    st().addEntry('A-d3s1', 0, { d: wk, ph: 'hyp', w: 225, s: 3, r: 8, slot: 'A-d3s1', wk });
    expect(st().logs[SQUAT.id]).toHaveLength(1); // the real numbers replace the planned entry
    expect(st().logs[SQUAT.id][0]).toMatchObject({ w: 225, r: 8 });
    expect(st().logs.hack ?? []).toEqual([]);
    expect(saved(`logs/${SQUAT.id}`).entries).toHaveLength(1);
    expect(st().deleteExercise(SQUAT.id)).toMatch(/still used in Program A/);
  });
});

// Seed the note the app used to raise when `doneCol` was finished: the same shape as the planFix result, applied: false.
const raise = doneCol => {
  const week = st().week, slots = st().activeSlots(), plan = planFix(st().cfg, week, slots, doneCol); if (!plan) return;
  const note = { kind: plan.kind, week: st().weekKey(), doneCol, lines: plan.lines, applied: false };
  if (plan.kind === 'card') { const sl = slots.find(x => x.id === plan.slot); useAppStore.setState({ orderNote: { ...note, prev: { slot: plan.slot, moved: week.moved[plan.slot] ?? null }, next: { slot: plan.slot, moved: plan.pd === sl.day ? null : plan.pd } } }); }
  else useAppStore.setState({ orderNote: { ...note, prev: { order: [...orderOf(week)], rest: restsOf(week) }, next: { order: plan.order, rest: plan.rest } } });
};
// Program A: Leg Extension is on Days 2 and 3. Finishing a day raises no Back-to-back suggestion (owner, 2026-12-23). The Apply, Put back and Dismiss
// actions stay for a note that is already on screen, so most tests below seed one with `raise` (the old way a finished day made it) and check they still work.
describe('a suggestion after a day is finished', () => {
  const day2 = () => currentLayout(st().week, st().activeSlots())[2];
  // The cards that make a day count as finished: not the Optional sled, not Home cards.
  const workout = () => day2().filter(s => s.sec !== 'Optional' && s.sec !== 'Home');
  beforeEach(() => { useAppStore.setState({ orderNote: null, orderSkip: [] }); preventionOn(); });

  // Program A: Leg Extension (A-d3s5) is on Days 2 and 3.
  it('finishing Day 2 raises no suggestion, with injury prevention on or off, and turning it off drops a pending one', () => {
    st().checkDay(2, true);
    expect(st().orderNote).toBeNull();
    st().checkDay(2, false);
    raise(2);
    expect(st().orderNote).not.toBeNull();
    st().setInjuryPrevention(false);
    expect(st().orderNote).toBeNull();
    st().checkDay(2, false);
    st().checkDay(2, true);
    expect(st().orderNote).toBeNull();
    expect(st().week.done).not.toEqual({}); // the ticks themselves still save
  });
  it('a card suggestion on screen: Apply moves it and Put back restores it', () => {
    st().checkDay(2, true); raise(2);
    const n = st().orderNote;
    expect(n).toMatchObject({ kind: 'card', doneCol: 2, prev: { slot: 'A-d3s5', moved: null }, next: { slot: 'A-d3s5', moved: 4 }, applied: false });
    expect(n.lines.join(' ')).toBe('Leg Extension ISO hold is on Day 2 and Day 3. Moving Leg Extension ISO hold from Day 3 to Day 4 fixes it.');
    expect(st().week.moved).toEqual({}); // nothing changes until Apply
    expect(st().applyOrder()).toBe(true);
    expect(st().week.moved).toEqual({ 'A-d3s5': 4 });
    expect(saved('weeks/' + st().weekKey()).moved).toEqual({ 'A-d3s5': 4 });
    expect(st().week.order).toBeUndefined();
    expect(st().orderNote.applied).toBe(true);
    expect(st().canUndoOrder()).toBe(true);
    expect(st().undoOrder()).toBe(true);
    expect(st().week.moved).toEqual({});
    expect(st().orderNote).toBeNull();
  });
  it('Put back of a card that was already moved puts it back where it was', () => {
    // Leg Extension's entry already says Day 3 (where it is), and another card was moved earlier this week.
    st().mutateWeek(w => { w.moved['A-d3s5'] = 3; w.moved['A-d1s1'] = 5; });
    st().checkDay(2, true); raise(2);
    expect(st().orderNote.prev).toEqual({ slot: 'A-d3s5', moved: 3 });
    st().applyOrder();
    expect(st().week.moved).toEqual({ 'A-d1s1': 5, 'A-d3s5': 4 });
    st().undoOrder();
    expect(st().week.moved).toEqual({ 'A-d1s1': 5, 'A-d3s5': 3 });
  });
  // Guard: passes with or without the no-finish change (it seeds a note by hand); it keeps the note actions working.
  it('Put back is refused once that card was moved again', () => {
    st().checkDay(2, true); raise(2); st().applyOrder();
    st().mutateWeek(w => { w.moved['A-d3s5'] = 6; });
    expect(st().canUndoOrder()).toBe(false);
    expect(st().undoOrder()).toBe(false);
    expect(st().week.moved['A-d3s5']).toBe(6);
  });
  it('after Apply there is still room for a rest day: nothing is pushed off the week', () => {
    st().checkDay(1, true); raise(1);
    expect(st().orderNote).not.toBeNull();
    expect(st().applyOrder()).toBe(true);
    expect(orderOf(st().week)[6]).toBe(7); // the empty Day 7 stayed last
    expect(st().restOverflow(2)).toEqual([]);
    expect(st().setRestDay(2)).toBe(true);
    expect(Object.keys(st().week.skipped)).toEqual([]);
  });
  it('ticking the last workout card raises nothing, with the sled and Home cards left unticked', () => {
    const cards = workout();
    expect(day2().length).toBeGreaterThan(cards.length); // there are sled and Home cards to leave alone
    cards.slice(0, -1).forEach(s => { st().checkCard(s.id, true); expect(st().orderNote).toBeNull(); });
    st().checkCard(cards[cards.length - 1].id, true);
    expect(st().orderNote).toBeNull();
    expect(tally(day2(), st().week).full).toBe(false); // the day's box stays unticked
  });
  // Guard: passes with or without the no-finish change (it seeds a note by hand); it keeps the note actions working.
  it('ticking a Home card on a finished day raises nothing new', () => {
    st().checkDay(2, true); raise(2); st().dismissOrder();
    useAppStore.setState({ orderSkip: [] });
    const home = day2().find(s => s.sec === 'Home');
    st().checkCard(home.id, false); st().checkCard(home.id, true);
    expect(st().orderNote).toBeNull();
  });
  it('finishing a day by skipping its last card raises nothing either', () => {
    const cards = workout();
    cards.slice(0, -1).forEach(s => st().checkCard(s.id, true));
    st().skipCard(cards[cards.length - 1].id);
    expect(st().orderNote).toBeNull();
  });
  it('unticking clears a suggestion not yet applied, and raises none', () => {
    st().checkDay(2, true); raise(2);
    st().checkDay(2, false);
    expect(st().orderNote).toBeNull();
  });
  it('moving the rest day still comes first, and keeps its date', () => {
    st().setRestDay(6);
    const restOn = Object.values(st().week.restOn);
    st().checkDay(2, true); raise(2);
    expect(st().orderNote.kind).toBe('order');
    expect(st().orderNote.next.rest).toEqual([3]);
    st().applyOrder();
    expect(st().week.rest).toEqual([3]);
    expect(st().week.order).toBeUndefined();
    expect(Object.values(st().week.restOn)).toEqual(restOn); // the date went with the rest day
    st().undoOrder();
    expect(st().week.rest).toEqual([6]);
  });
  it('a day order wins when one card cannot fix it: Apply writes it, Put back restores it, refused once changed', () => {
    // Hack Squat twice on Day 3 (next to Day 2's) and Leg Extension on Days 3 and 4: moving one card fixes one pair
    // at most, swapping whole days fixes both.
    const day = (...exs) => ({ title: '', slots: exs.map(ex => ({ items: [{ ex, ph: 'hyp' }] })) });
    const prog = { ...BUILTIN.A, days: [day('latpd'), day('hack'), day('hack', 'hack', 'legext'), day('legext', 'wristpd'), day('platerot'), day('cablecrunch'), day()] };
    useAppStore.setState({ programs: { A: prog, B: BUILTIN.B } });
    st().checkDay(2, true); raise(2);
    const n = st().orderNote;
    expect(n.kind).toBe('order');
    expect(n.next.order).not.toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(st().applyOrder()).toBe(true);
    expect(st().week.order).toEqual(n.next.order);
    expect(st().week.moved).toEqual({});
    expect(st().undoOrder()).toBe(true);
    expect(st().week.order).toBeUndefined();
    st().checkDay(2, false); useAppStore.setState({ orderNote: null, orderSkip: [] }); st().checkDay(2, true); raise(2);
    st().applyOrder();
    st().mutateWeek(w => { w.order = [2, 1, 3, 4, 5, 6, 7]; });
    expect(st().canUndoOrder()).toBe(false);
    expect(st().undoOrder()).toBe(false);
    expect(st().week.order).toEqual([2, 1, 3, 4, 5, 6, 7]);
  });
  // Guard: passes with or without the no-finish change (it seeds a note by hand); it keeps the note actions working.
  it('Dismiss clears the suggestion, and finishing the day again raises none', () => {
    st().checkDay(2, true); raise(2);
    st().dismissOrder();
    expect(st().orderNote).toBeNull();
    st().checkDay(2, false); st().checkDay(2, true);
    expect(st().orderNote).toBeNull();
  });
  it('finishing a day from the log sheet or with quick log raises nothing either', () => {
    const cards = workout(); const last = cards[cards.length - 1]; const idx = last.items.length - 1; const wk = st().weekKey();
    const upToLast = () => { cards.slice(0, -1).forEach(s => st().checkCard(s.id, true)); last.items.slice(0, -1).forEach((_, i) => st().checkItem(last.id, i, true)); };
    upToLast();
    st().submitLog(last.id, idx, { entry: { d: wk, ph: 'hyp', w: 10, s: 3, r: 10, slot: last.id, wk }, ph: null, done: true });
    expect(st().orderNote).toBeNull();
    st().checkDay(2, false); useAppStore.setState({ orderNote: null, logs: {} });
    upToLast();
    const ex = last.items[idx].ex; const ph = phaseOf(st().cfg, st().week, last, idx);
    useAppStore.setState({ logs: { ...st().logs, [ex]: [{ d: '2026-01-04', ph, w: 10, s: 3, r: 10, slot: last.id, wk: '2026-01-04' }] } });
    st().quickLog(last.id, idx);
    expect(st().orderNote).toBeNull();
  });
  it('starting the day it would move a card from redoes it, so Apply never moves a ticked card', () => {
    st().checkDay(2, true); raise(2);
    expect(st().orderNote.next).toEqual({ slot: 'A-d3s5', moved: 4 });
    st().checkCard('A-d3s5', true); // Day 3 is started now, so it stays put
    if (st().orderNote) expect(st().orderNote.next.slot).not.toBe('A-d3s5');
    st().applyOrder();
    expect(st().week.moved['A-d3s5']).toBeUndefined();
  });
  it('Apply is refused when the board changed in a way it didn\'t see, and changing the week\'s program clears it', () => {
    st().checkDay(2, true); raise(2);
    const n = st().orderNote;
    useAppStore.setState({ week: { ...st().week, moved: { 'A-d3s5': 6 } } }); // as if from another device
    expect(st().applyOrder()).toBe(false);
    expect(st().week.moved).toEqual({ 'A-d3s5': 6 });
    expect(st().orderNote).toBeNull();
    useAppStore.setState({ orderNote: n, week: { ...st().week, moved: {} } });
    st().setWeekProg('B');
    expect(st().orderNote).toBeNull();
  });
  // Guard: passes with or without the no-finish change (it seeds a note by hand); it keeps the note actions working.
  it('a swap, a rest day or a card move clears it', () => {
    st().checkDay(2, true); raise(2); st().swapDays(5, 1);
    expect(st().orderNote).toBeNull();
    st().checkDay(2, false); st().swapDays(5, 1); st().checkDay(2, true); raise(2); st().setRestDay(6);
    expect(st().orderNote).toBeNull();
    st().setRestDay(6); st().checkDay(2, false); st().checkDay(2, true); raise(2); st().moveSlot('A-d6s1', 5);
    expect(st().orderNote).toBeNull();
  });
});

// Through the store: Apply changes only the order and rest days, or one card's week.moved, and Put back restores
// the week exactly. Every rest day, finishing each early day, on both programs.
describe('applying a suggestion keeps every card and can be put back exactly', () => {
  beforeEach(() => { useAppStore.setState({ orderNote: null, orderSkip: [] }); preventionOn(); });
  const where = () => { const m = {}; Object.entries(currentLayout(st().week, st().activeSlots())).forEach(([c, l]) => l.forEach(s => { (m[s.id] = m[s.id] || []).push(Number(c)); })); return m; };

  ['A', 'B'].forEach(prog => [null, 2, 3, 4, 5, 6, 7].forEach(rest => [1, 2, 3, 4].forEach(day => {
    it(`Program ${prog}, rest ${rest ?? 'none'}, finishing Day ${day}`, () => {
      st().setWeekProg(prog);
      if (rest) st().setRestDay(rest);
      st().checkCard(`${prog}-d6s2`, true); // a check-off elsewhere in the week
      st().checkDay(day, true); raise(day);
      const n = st().orderNote; if (!n) return; // nothing to suggest here
      const before = structuredClone(st().week); const logs = structuredClone(st().logs); const pos = where();
      expect(st().applyOrder()).toBe(true);
      const after = st().week; const moved = where();
      expect(Object.keys(moved).sort()).toEqual(Object.keys(pos).sort()); // no card lost or added
      Object.values(moved).forEach(cs => expect(cs.length).toBe(1)); // none duplicated
      expect(after.done).toEqual(before.done);
      expect(after.skipped).toEqual(before.skipped);
      expect(Object.values(after.restOn || {})).toEqual(Object.values(before.restOn || {})); // each date stays with its rest day
      expect(st().logs).toEqual(logs);
      if (n.kind === 'card') {
        expect(after.order).toEqual(before.order);
        expect(after.rest).toEqual(before.rest);
        const { [n.next.slot]: _, ...rest0 } = after.moved; const { [n.next.slot]: __, ...rest1 } = before.moved; // eslint-disable-line no-unused-vars
        expect(rest0).toEqual(rest1); // only that card's entry changed
        Object.keys(pos).forEach(id => { if (id !== n.next.slot) expect(moved[id]).toEqual(pos[id]); }); // every other card stays
        expect(moved[n.next.slot]).not.toEqual(pos[n.next.slot]);
      } else {
        expect(after.moved).toEqual(before.moved);
      }
      expect(st().undoOrder()).toBe(true);
      expect(st().week).toEqual(before);
      expect(where()).toEqual(pos);
    });
  })));
});

describe('log sheet target', () => {
  it('is gone when the card, or the exercise at that position, no longer exists', () => {
    const card = st().activeSlots().find(s => s.type === 'single');
    expect(st().logTargetExists(card.id, 0)).toBe(true);
    expect(st().logTargetExists(card.id, card.items.length)).toBe(false); // the program now has fewer exercises on that card
    expect(st().logTargetExists('no-such-card', 0)).toBe(false);
  });
});

describe('the loaded week history stays current', () => {
  it('an edit made on another week is in allWeeks after coming back', async () => {
    useAppStore.setState({ weekHist: {} }); // history already loaded, as after opening Progress or an export
    st().gotoWeek('prev'); const prev = st().weekKey();
    useAppStore.setState(s => ({ ready: Object.fromEntries(Object.keys(s.ready).map(k => [k, true])) }));
    st().checkCard('A-d3s1', true);
    st().gotoWeek('today');
    const all = await st().allWeeks();
    expect(all[prev].done['A-d3s1']).toBe(true);
  });
});
