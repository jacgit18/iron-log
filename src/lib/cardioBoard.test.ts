import { describe, expect, it } from 'vitest';
import type { Cfg, FlatSlot, LibraryItem, LogEntry, Logs, Program } from '../types.ts';
import { DEFAULT_CFG, normWeek, weekSlotsAll } from './logic.js';
import { CARDIO_SKIPPED_LINE, cardioDefaultMixed, cardioEntryFor, cardioMixError, cardioPartOf, cardioRowLine, cardioRowsOf, cardioTickAction, dayAddPhaseKeys, isCardioSlot, programCards, workoutSlots } from './cardioBoard.js';

const cfg = (over: Partial<Cfg> = {}, ex: Cfg['ex'] = {}): Cfg => ({ ...structuredClone(DEFAULT_CFG), ...over, ex: { ...structuredClone(DEFAULT_CFG).ex, bike: { n: 'Zone 2 bike' }, ...ex } });
const wk = '2026-12-20';
const cardio = (id: string, day: number, rx?: string, ex = 'bike'): FlatSlot => ({ id, day, type: 'single', items: [{ ex, ph: 'cardio', w: null, ...(rx !== undefined ? { rx } : {}) }] } as unknown as FlatSlot);
const lift: FlatSlot = { id: 'L1', day: 1, type: 'single', items: [{ ex: 'squat', ph: 'strength', w: 100 }] } as unknown as FlatSlot;
const done = (id: string) => normWeek({ done: { [id]: true } });
const entry = (over: Partial<LogEntry> = {}): LogEntry => ({ d: '2026-12-21', ph: 'cardio', s: 1, sec: 1800, sets: [{ sec: 1800, eff: 6, dist: 8.2, hr: 142 }], slot: 'C1', wk, ...over });

describe('which cards are cardio', () => {
  it('a card is cardio only when every exercise is; workoutSlots leaves the cardio cards out and keeps the order', () => {
    const mixed = { ...lift, id: 'M', type: 'superset', items: [lift.items[0], cardio('x', 1).items[0]] } as unknown as FlatSlot;
    const slots = [lift, cardio('C1', 1), mixed, cardio('C2', 2)];
    expect(slots.map(s => isCardioSlot(cfg(), normWeek({}), s))).toEqual([false, true, false, true]);
    expect(workoutSlots(cfg(), normWeek({}), slots).map(s => s.id)).toEqual(['L1', 'M']);
  });
  it('a week phase pick of a lift phase makes the card a workout card again', () => {
    expect(isCardioSlot(cfg(), normWeek({ ph: { 'C1:0': 'strength' } }), cardio('C1', 1))).toBe(false);
  });
});

describe('cardioPartOf', () => {
  it('is Post unless the exercise says Pre', () => {
    expect(cardioPartOf(cfg(), 'bike')).toBe('post');
    expect(cardioPartOf(cfg({}, { bike: { n: 'Zone 2 bike', cardioAt: 'pre' } }), 'bike')).toBe('pre');
    expect(cardioPartOf(cfg({}, { bike: { n: 'Zone 2 bike', cardioAt: 'post' } }), 'bike')).toBe('post');
  });
});

describe('cardioTickAction', () => {
  it('logs with minutes in the target, opens the sheet without, unticks when done', () => {
    expect(cardioTickAction(cfg(), normWeek({}), cardio('C1', 1, '30 min, effort 5 to 6'), 0)).toBe('log');
    expect(cardioTickAction(cfg(), normWeek({}), cardio('C1', 1), 0)).toBe('sheet');
    expect(cardioTickAction(cfg(), normWeek({}), cardio('C1', 1, 'effort 6'), 0)).toBe('sheet');
    expect(cardioTickAction(cfg(), done('C1'), cardio('C1', 1, '30 min'), 0)).toBe('untick');
  });
});

describe('cardioRowLine', () => {
  it('shows the plan before the tick and what was logged after it', () => {
    const s = cardio('C1', 1, '30 min, effort 6');
    expect(cardioRowLine(cfg(), normWeek({}), {}, wk, s, 0)).toEqual({ line: '30 min · effort 6', planned: true });
    expect(cardioRowLine(cfg(), done('C1'), { bike: [entry()] }, wk, s, 0)).toEqual({ line: '30 min · effort 6 · 8.2 km · 142 bpm', planned: false });
  });
  it('with no minutes it shows the target text, else a prompt', () => {
    expect(cardioRowLine(cfg(), normWeek({}), {}, wk, cardio('C1', 1, 'effort 6'), 0).line).toBe('effort 6');
    expect(cardioRowLine(cfg(), normWeek({}), {}, wk, cardio('C1', 1), 0).line).toBe('Tap to set the time');
  });
  it('an entry from another card or week is not this row\'s', () => {
    const logs: Logs = { bike: [entry({ slot: 'other' }), entry({ wk: '2026-12-13' })] };
    expect(cardioEntryFor(logs, 'bike', 'C1', wk)).toBeNull();
    expect(cardioRowLine(cfg(), done('C1'), logs, wk, cardio('C1', 1, '20 min'), 0).line).toBe('20 min');
  });
});

describe('cardioRowsOf', () => {
  const slots = [lift, cardio('C1', 1, '30 min'), cardio('C2', 1, '10 min', 'jump'), cardio('C3', 2, '40 min')];
  const c = cfg({}, { jump: { n: 'Jump rope', cardioAt: 'pre' } });
  it('puts each row in the half its exercise chose, on its own day, and never a lift', () => {
    const rows = (col: number, part: 'pre' | 'post') => cardioRowsOf(c, normWeek({}), {}, wk, slots, col, part).map(r => r.name);
    expect(rows(1, 'post')).toEqual(['Zone 2 bike']);
    expect(rows(1, 'pre')).toEqual(['Jump rope']);
    expect(rows(2, 'post')).toEqual(['Zone 2 bike']);
    expect(rows(3, 'post')).toEqual([]);
  });
  it('reads the done state', () => {
    expect(cardioRowsOf(c, done('C1'), {}, wk, slots, 1, 'post')[0]!.done).toBe(true);
    expect(cardioRowsOf(c, done('C1'), {}, wk, slots, 1, 'post')[0]!.skipped).toBe(false);
  });
  it('keeps a skipped card as a flagged row that is never done, for this week only (brief cardio-skip)', () => {
    const sk = cardioRowsOf(c, normWeek({ skipped: { C1: true } }), {}, wk, slots, 1, 'post');
    expect(sk).toHaveLength(1);
    expect(sk[0]).toMatchObject({ slotId: 'C1', skipped: true, done: false, line: CARDIO_SKIPPED_LINE, planned: false });
    expect(cardioRowsOf(c, normWeek({ skipped: { C1: true } }), {}, wk, slots, 1, 'pre').map(r => r.skipped)).toEqual([false]); // the other card in the other half is untouched
    expect(cardioRowsOf(c, normWeek({}), {}, wk, slots, 1, 'post')[0]!.skipped).toBe(false); // another week's document has no skip
  });
  it('a skipped row is not a workout card and never counts in the day', () => {
    const w = normWeek({ skipped: { C1: true } });
    expect(workoutSlots(c, w, slots).map(s => s.id)).toEqual([lift.id]);
  });
  it('a card moved to another day takes its row with it', () => {
    expect(cardioRowsOf(c, normWeek({ moved: { C3: 4 } }), {}, wk, slots, 4, 'post').map(r => r.slotId)).toEqual(['C3']);
  });
});

describe('cardioMixError', () => {
  it('refuses a card that mixes cardio with lifts only', () => {
    expect(cardioMixError(['cardio'])).toBe('');
    expect(cardioMixError(['cardio', 'cardio'])).toBe('');
    expect(cardioMixError(['strength', 'hyp'])).toBe('');
    expect(cardioMixError(['cardio', 'strength'])).not.toBe('');
    expect(cardioMixError(['cardio', null])).not.toBe('');
  });
});

// Review follow-ups of PR 1177: the guard on a Cardio exercise default.
const prog = (slots: object[], key = 'N'): Program => ({ key, days: [{ slots }] } as unknown as Program);
const sl = (items: object[], id?: string) => ({ ...(id ? { id } : {}), type: items.length > 1 ? 'superset' : 'single', sec: 'Regular', items });
const lib = (id: string, slots: object[]): LibraryItem => ({ id, name: id, at: '2026-12-01', prog: prog(slots) } as unknown as LibraryItem);
const guard = (c: Cfg, programs: Record<string, Program>, library: LibraryItem[], ex = 'arnold') => cardioDefaultMixed(c, programs, library, ex);

describe('the Cardio default guard on other card shapes', () => {
  it('allows an own-phase cardio sibling next to a phase-less lift whose default becomes Cardio (every item ends up Cardio)', () => {
    const p = prog([sl([{ ex: 'arnold' }, { ex: 'bike', ph: 'cardio' }], 'A-d1s1')], 'A');
    expect(guard(cfg(), { A: p }, [])).toBe(false);
  });
  it('refuses a phase-less lift next to an own-phase strength lift', () => {
    const p = prog([sl([{ ex: 'arnold' }, { ex: 'curl', ph: 'strength' }], 'A-d1s1')], 'A');
    expect(guard(cfg(), { A: p }, [])).toBe(true);
  });
  it('allows a lift alone on its card, and an exercise nowhere in a program', () => {
    expect(guard(cfg(), { A: prog([sl([{ ex: 'arnold' }], 'A-d1s1')], 'A') }, [])).toBe(false);
    expect(guard(cfg(), { A: prog([sl([{ ex: 'curl' }], 'A-d1s1')], 'A') }, [])).toBe(false);
  });
  it('characterization (passes before and after this PR): a card added for one week only holds one exercise, so it cannot mix; a week-level phase override on a program card is not covered', () => {
    const w = normWeek({ extra: [{ id: 'X-1', day: 3, ex: 'arnold', ph: null, add: true }] });
    expect(weekSlotsAll(prog([]), w).filter(s => s.id === 'X-1').every(s => s.items.length === 1)).toBe(true);
  });
});

describe('saved versions share slot ids', () => {
  it('two versions without stored ids walk as the same id and are marked shared', () => {
    const cards = programCards({}, [lib('v1', [sl([{ ex: 'arnold' }, { ex: 'curl' }])]), lib('v2', [sl([{ ex: 'bike' }])])]);
    expect(cards.map(c => c.sl.id)).toEqual(['N-d1s1', 'N-d1s1']);
    expect(cards.every(c => c.shared)).toBe(true);
  });
  it('another card’s slot default (same id) no longer hides a mix: arnold and curl on version 1, curl’s key set to Cardio by version 2’s card', () => {
    const c = cfg({ phDef: { 'N-d1s1:1': 'cardio' } });
    expect(guard(c, {}, [lib('v1', [sl([{ ex: 'arnold' }, { ex: 'curl' }])]), lib('v2', [sl([{ ex: 'bike' }])])])).toBe(true);
  });
  it('a live card whose id a saved version also carries is not shared and still judges by its slot defaults', () => {
    const live = prog([sl([{ ex: 'arnold' }, { ex: 'curl' }], 'A-d1s1')], 'A');
    const ver = lib('v1', [sl([{ ex: 'arnold' }, { ex: 'curl' }], 'A-d1s1')]);
    expect(programCards({ A: live }, [ver]).map(c => c.shared)).toEqual([false, false]);
    expect(guard(cfg({ phDef: { 'A-d1s1:1': 'cardio' } }), { A: live }, [])).toBe(false);
  });
  it('a card with its own stored id is not shared and keeps judging by its slot defaults', () => {
    const c = cfg({ phDef: { 'A-d1s1:1': 'cardio' } });
    expect(guard(c, { A: prog([sl([{ ex: 'arnold' }, { ex: 'curl' }], 'A-d1s1')], 'A') }, [])).toBe(false);
  });
});

describe('a stored id copied into a saved version', () => {
  it('is the same card, not a collision: the live card keeps its slot default cleanup', () => {
    const live = prog([sl([{ ex: 'arnold' }], 'A-xabc')], 'A');
    const cards = programCards({ A: live }, [lib('v1', [sl([{ ex: 'arnold' }], 'A-xabc')])]);
    expect(cards.every(c => !c.shared)).toBe(true);
  });
});

describe('the one sharing rule', () => {
  const ids = (programs: Record<string, Program>, library: LibraryItem[]) => programCards(programs, library).map(c => c.shared);
  it('a live card and a saved card with the same stored id but different items are both shared', () => {
    const live = prog([sl([{ ex: 'arnold' }, { ex: 'curl' }], 'A-d1s1')], 'A');
    expect(ids({ A: live }, [lib('v1', [sl([{ ex: 'bench' }, { ex: 'arnold' }], 'A-d1s1')])])).toEqual([true, true]);
  });
  it('the same stored id with the same items (a live card and its saved copy, or a card saved twice) is one card, not shared', () => {
    const live = prog([sl([{ ex: 'arnold' }], 'A-xabc')], 'A');
    expect(ids({ A: live }, [lib('v1', [sl([{ ex: 'arnold' }], 'A-xabc')])])).toEqual([false, false]);
    expect(ids({}, [lib('v1', [sl([{ ex: 'arnold' }], 'N-xabc')]), lib('v2', [sl([{ ex: 'arnold' }], 'N-xabc')])])).toEqual([false, false]);
  });
  it('generated ids across two versions are shared', () => {
    expect(ids({}, [lib('v1', [sl([{ ex: 'arnold' }])]), lib('v2', [sl([{ ex: 'curl' }])])])).toEqual([true, true]);
  });
  it('a kept slot default counts: curl has a strength slot default on a shared card, so Cardio for arnold is refused', () => {
    const c = cfg({ phDef: { 'N-d1s1:1': 'strength' } });
    expect(guard(c, {}, [lib('v1', [sl([{ ex: 'arnold' }, { ex: 'curl' }])]), lib('v2', [sl([{ ex: 'bike' }])])])).toBe(true);
  });
});

describe('finding 2: a kept slot default on a shared card', () => {
  it('curl’s exercise default is Cardio but a strength slot default is kept: Cardio for arnold would leave arnold Cardio and curl strength, so it is refused', () => {
    const c = cfg({ phDef: { 'N-d1s1:1': 'strength' }, exPh: { curl: 'cardio' } });
    expect(guard(c, {}, [lib('v1', [sl([{ ex: 'arnold' }, { ex: 'curl' }])]), lib('v2', [sl([{ ex: 'bike' }])])])).toBe(true);
  });
});

describe('the Day add sheet phases', () => {
  it('offers Cardio only while the chosen exercise defaults to Cardio, so the picker shows what is submitted', () => {
    expect(dayAddPhaseKeys('strength')).not.toContain('cardio');
    expect(dayAddPhaseKeys(null)).not.toContain('cardio');
    expect(dayAddPhaseKeys('cardio')).toContain('cardio');
  });
});
