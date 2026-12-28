import { describe, expect, it } from 'vitest';
import type { Cfg, FlatSlot, LogEntry, Logs } from '../types.ts';
import { DEFAULT_CFG, normWeek } from './logic.js';
import { cardioEntryFor, cardioMixError, cardioPartOf, cardioRowLine, cardioRowsOf, cardioTickAction, isCardioSlot, workoutSlots } from './cardioBoard.js';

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
  it('reads the done state, and drops a skipped card', () => {
    expect(cardioRowsOf(c, done('C1'), {}, wk, slots, 1, 'post')[0]!.done).toBe(true);
    expect(cardioRowsOf(c, normWeek({ skipped: { C1: true } }), {}, wk, slots, 1, 'post')).toEqual([]);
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
