import { describe, expect, it } from 'vitest';
import { cfgFrom, exerciseHistory, exerciseList, knownIds, programFacts, recentPersonalBests, stalledExercises, trainingFrequency, weeklySetsByMuscle, type AssistantData } from './assistantFacts.js';
import type { LogEntry, Program } from '../types.ts';

// The assistant's numbers are worked out here, with the app's own functions (ADR 133): each test is a small log whose right answer is known by hand.
const sets = (w: number, r: number, n = 4) => Array.from({ length: n }, () => ({ w, r }));
const session = (d: string, w: number, r: number, extra: Partial<LogEntry> = {}): LogEntry => ({ d, ph: 'strength', w, r, s: 4, sets: sets(w, r), ...extra });

const program: Program = { key: 'A', days: [{ title: 'Legs', slots: [{ id: 'a1', sec: 'Main', items: [{ ex: 'legext', ph: 'strength', w: 120 }] }, { id: 'a2', off: true, items: [{ ex: 'hipthrust', ph: 'hyp', w: 90 }] }] }] };
const data = (over: Partial<AssistantData> = {}): AssistantData => ({
  cfg: cfgFrom({ ex: { mine: { n: 'My curl' } } }),
  programs: { A: program },
  logs: {
    // legext: the best session of three weeks in a row, same weight, no more reps, never a full 4 x 6: stalled.
    legext: [session('2026-11-30', 100, 3), session('2026-12-07', 100, 3), session('2026-12-14', 100, 3)],
    // hipthrust: heavier each week: not stalled.
    hipthrust: [session('2026-11-30', 100, 8), session('2026-12-07', 110, 8), session('2026-12-14', 120, 8)],
    mine: [{ d: '2026-12-15', w: 30, r: 10, s: 3, n: 'a private note' }, { d: '2026-12-16', auto: true, w: 30, r: 10, s: 3 }],
  },
  today: '2026-12-20',
  ...over,
});

describe('programFacts', () => {
  it('lists the cards with names, phase and prescription, and leaves out a switched-off card', () => {
    const p = programFacts(data()).programs[0]!;
    expect(p.name).toBe('Program A');
    expect(p.days[0]!.cards).toHaveLength(1);
    expect(p.days[0]!.cards[0]!.exercises[0]).toMatchObject({ id: 'legext', phase: 'strength', prescription: '4 × 6', plannedWeightLb: 120 });
  });
  it('says so when no program is saved', () => {
    expect(programFacts(data({ programs: {} }))).toMatchObject({ programs: [], note: 'No program is saved yet.' });
  });
});

describe('stalledExercises', () => {
  it('flags the lift the app itself calls stalled, and only that one', () => {
    const r = stalledExercises(data());
    expect(r.stalled).toEqual([{ id: 'legext', name: expect.any(String), phase: 'strength', weightLb: 100, since: '2026-11-30', weeks: 3 }]);
  });
  it('says none when none is', () => {
    expect(stalledExercises(data({ logs: {} })).note).toMatch(/None of your lifts/);
  });
});

describe('weeklySetsByMuscle', () => {
  it('counts a primary muscle in full and a secondary one at half, over the window only', () => {
    const r = weeklySetsByMuscle(data(), 2); // from 2026-12-06: legext 12-07 and 12-14 (4 sets each), hipthrust 12-07 and 12-14
    const quads = r.muscles.find(m => m.muscle === 'Quads')!;
    expect(quads.totalSets).toBe(8);
    expect(quads.setsPerWeek).toBe(4);
    expect(r.muscles.find(m => m.muscle === 'Hamstrings')!.totalSets).toBe(4); // hipthrust: secondary, 8 sets at half
  });
  it('clamps the window to 1 to 26 weeks', () => {
    expect(weeklySetsByMuscle(data(), 500).weeks).toBe(26);
    expect(weeklySetsByMuscle(data(), 0).weeks).toBe(4);
  });
});

describe('recentPersonalBests', () => {
  it('lists a session that beat the earlier best and not the first one', () => {
    const r = recentPersonalBests(data(), 30);
    expect(r.bests.map(b => b.date)).toEqual(['2026-12-14', '2026-12-07']);
    expect(r.bests[0]).toMatchObject({ weightLb: 120, reps: 8, beat: { weightLb: 110, reps: 8, date: '2026-12-07' } });
  });
});

describe('trainingFrequency', () => {
  it('counts distinct training days a week and skips check-offs', () => {
    const r = trainingFrequency(data(), 4);
    expect(r.weeksWithTraining.reduce((a, w) => a + w.trainingDays, 0)).toBe(4); // 11-30, 12-07, 12-14 and 12-15; the check-off on 12-16 is not a session
  });
});

describe('exerciseHistory and exerciseList', () => {
  it('returns newest first, never a note, and says when nothing is logged', () => {
    const h = exerciseHistory(data(), 'mine', 10);
    expect(h.sessions.map(s => s.date)).toEqual(['2026-12-16', '2026-12-15']);
    expect(JSON.stringify(h)).not.toContain('private');
    expect(exerciseHistory(data(), 'nothing', 10).note).toMatch(/Nothing is logged/);
  });
  it('knows only the ids in the program, the settings or the log', () => {
    const ids = knownIds(data());
    expect(ids.has('legext') && ids.has('mine') && ids.has('hipthrust')).toBe(true);
    expect(ids.has('someone-elses')).toBe(false);
  });
  it('lists exercises with muscles and session counts', () => {
    const l = exerciseList(data());
    expect(l.exercises.find(e => e.id === 'legext')).toMatchObject({ loggedSessions: 3, lastLogged: '2026-12-14', primaryMuscles: ['Quads'] });
  });
});
