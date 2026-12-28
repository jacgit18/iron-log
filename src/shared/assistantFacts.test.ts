import { describe, expect, it } from 'vitest';
import { cfgFrom, compareFacts, exerciseHistory, exerciseList, knownIds, programDetail, programList, recentPersonalBests, stalledExercises, trainingFrequency, weeklySetsByMuscle, type AssistantData } from './assistantFacts.js';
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

const lib27: Program = { days: [
  { title: 'Legs', slots: [{ id: 'q1', sec: 'Main', items: [{ ex: 'legext', ph: 'strength', w: 130 }, { ex: 'newlift', ph: 'hyp', w: null }] }] },
  { title: 'Push', slots: [{ id: 'q2', items: [{ ex: 'bench', ph: 'hyp', w: null }] }] },
] };
const withLib = (over: Partial<AssistantData> = {}) => data({ library: [{ id: 'v-2027', name: 'Plan 2027', at: '2026-12-01', prog: lib27 }, { id: 'v-old', name: 'Old plan', at: '2025-01-01', archived: true, prog: { days: [] } }], ...over });

describe('programList and programDetail', () => {
  it('lists the cards with names, phase and prescription, and leaves out a switched-off card', () => {
    const p = programDetail(data(), 'A') as { name: string; days: { cards: { exercises: unknown[] }[] }[] };
    expect(p.name).toBe('Program A');
    expect(p.days[0]!.cards).toHaveLength(1);
    expect(p.days[0]!.cards[0]!.exercises[0]).toMatchObject({ id: 'legext', phase: 'strength', prescription: '4 × 6', plannedWeightLb: 120 });
  });
  it('says so when no program is saved', () => {
    expect(programList(data({ programs: {} }))).toMatchObject({ programs: [], note: 'No program is saved yet.' });
  });
  it('lists A, B and every saved program compactly, newest first, archived marked, with counts', () => {
    const l = programList(withLib());
    expect(l.programs.map(p => p.key)).toEqual(['A', 'v-2027', 'v-old']);
    expect(l.programs[1]).toMatchObject({ key: 'v-2027', name: 'Plan 2027', kind: 'saved', dayCount: 2, exerciseCount: 3, days: [{ day: 1, title: 'Legs', exerciseCount: 2 }, { day: 2, title: 'Push', exerciseCount: 1 }] });
    expect(l.programs[2]).toMatchObject({ archived: true, dayCount: 0 });
    expect(JSON.stringify(l)).not.toContain('"cards"');
  });
  it('returns one saved program in full by its id, and an unknown key as an error with the valid keys', () => {
    expect(programDetail(withLib(), 'v-2027')).toMatchObject({ name: 'Plan 2027', exerciseCount: 3, days: [{ cards: [{ exercises: [{ id: 'legext' }, { id: 'newlift' }] }] }, {}] });
    expect(programDetail(withLib(), 'nope')).toEqual({ error: expect.any(String), keys: ['A', 'v-2027', 'v-old'] });
  });
  it('names at most 60 saved programs in the list but still opens and compares one past the cap', () => {
    const library = Array.from({ length: 65 }, (_, i) => ({ id: `v${i}`, name: `P${i}`, at: `2026-01-${String(i % 28 + 1).padStart(2, '0')}`, prog: i === 0 ? lib27 : { days: [] } }));
    const d = data({ library });
    const l = programList(d);
    expect(l.programs).toHaveLength(61);
    expect(l.notListed).toBe(5);
    const hidden = library.map(x => x.id).filter(id => !l.programs.some(p => p.key === id));
    expect(hidden).toHaveLength(5);
    for (const id of hidden) expect(programDetail(d, id)).toMatchObject({ key: id });
    expect(compareFacts(d, 'A', hidden[0]!)).toMatchObject({ second: { key: hidden[0] } });
    expect((programDetail(d, 'nope') as { keys: string[] }).keys).toHaveLength(66);
  });
  it('says how many saved programs could not be read, so they are not taken for missing', () => {
    expect(programList(data({ libraryUnreadable: 2 }))).toMatchObject({ unreadable: 2, unreadableNote: expect.stringContaining('2 saved') });
    expect(programList(data())).not.toHaveProperty('unreadable');
  });
  it('gives a saved program whose id is A or B its own key, so it does not hide the rotation program', () => {
    const d = data({ library: [{ id: 'A', name: 'Lookalike', at: '', prog: lib27 }] });
    expect(programList(d).programs.map(p => p.key)).toEqual(['A', 'saved:A']);
    expect(programDetail(d, 'A')).toMatchObject({ name: 'Program A' });
    expect(programDetail(d, 'saved:A')).toMatchObject({ name: 'Lookalike' });
  });
  it('counts a saved program\'s exercise ids as known', () => {
    expect(knownIds(withLib()).has('newlift')).toBe(true);
  });
});

describe('compareFacts', () => {
  it('finds exercises added, removed and changed, the per-day counts and the totals, in code', () => {
    // A: legext (strength, 120) in day 1. 2027: legext (strength, 130) in day 1, newlift, bench.
    const r = compareFacts(withLib(), 'A', 'v-2027') as Exclude<ReturnType<typeof compareFacts>, { error: string }>;
    expect(r.onlyInSecond.map(e => e.id)).toEqual(['bench', 'newlift']);
    expect(r.onlyInFirst).toEqual([]);
    expect(r.changed).toHaveLength(1);
    expect(r.changed[0]).toMatchObject({ id: 'legext', first: [{ day: 1, plannedWeightLb: 120 }], second: [{ day: 1, plannedWeightLb: 130 }] });
    expect(r.counts).toMatchObject({ onlyInFirst: 0, onlyInSecond: 2, changed: 1, inBoth: 1, exerciseCountDifference: 2 });
    expect(r.first).toMatchObject({ key: 'A', exerciseCount: 1, days: [{ day: 1, exerciseCount: 1 }] });
    expect(r.second).toMatchObject({ key: 'v-2027', exerciseCount: 3, dayCount: 2 });
  });
  it('reports an exercise that moved day or changed phase as changed, and one dropped as removed', () => {
    const r = compareFacts(withLib(), 'v-2027', 'A') as { onlyInFirst: { id: string }[]; counts: { exerciseCountDifference: number } };
    expect(r.onlyInFirst.map(e => e.id)).toEqual(['bench', 'newlift']);
    expect(r.counts.exerciseCountDifference).toBe(-2);
    const moved = withLib({ library: [{ id: 'm', name: 'Moved', at: '', prog: { days: [{ title: 'x', slots: [] }, { title: 'y', slots: [{ id: 'z', items: [{ ex: 'legext', ph: 'hyp', w: 120 }] }] }] } }] });
    const c = compareFacts(moved, 'A', 'm') as { changed: { id: string; second: { day: number; phase: string }[] }[] };
    expect(c.changed[0]).toMatchObject({ id: 'legext', second: [{ day: 2, phase: 'hyp' }] });
  });
  it('is the same on both sides for equal programs, and refuses an unknown or repeated key', () => {
    const same = withLib({ library: [{ id: 'copy', name: 'Copy', at: '', prog: program }] });
    expect(compareFacts(same, 'A', 'copy')).toMatchObject({ counts: { onlyInFirst: 0, onlyInSecond: 0, changed: 0, inBoth: 1, exerciseCountDifference: 0 } });
    expect(compareFacts(withLib(), 'A', 'zzz')).toMatchObject({ error: expect.any(String), keys: ['A', 'v-2027', 'v-old'] });
    expect(compareFacts(withLib(), 'A', 'A')).toMatchObject({ error: expect.any(String) });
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
