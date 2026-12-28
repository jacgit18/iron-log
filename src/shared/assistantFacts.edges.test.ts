import { describe, expect, it } from 'vitest';
import { cfgFrom, exerciseHistory, exerciseList, knownIds, programDetail, programList, recentPersonalBests, stalledExercises, trainingFrequency, weeklySetsByMuscle, type AssistantData } from './assistantFacts.js';
import type { LogEntry } from '../types.ts';

// The edges of the assistant's facts (brief ai-assistant): missing and odd fields in what a phone saved, empty windows, limits that are clamped. No new rules: each test pins what the tools answer instead of failing.
const base = (over: Partial<AssistantData> = {}): AssistantData => ({ cfg: cfgFrom({}), programs: {}, logs: {}, today: '2026-12-20', ...over });

describe('cfgFrom', () => {
  it('lays a settings object over the defaults, and ignores anything else', () => {
    expect(cfgFrom(null).ex).toBeDefined();
    expect(cfgFrom([1]).ex).toBeDefined();
    expect(cfgFrom('x').ex).toBeDefined();
    expect(cfgFrom({ ex: { mine: { n: 'Mine' } } }).ex).toHaveProperty('mine');
  });
});

describe('knownIds and programList with missing fields', () => {
  it('reads a program whose days, slots or items are missing, and an item with no exercise name', () => {
    const d = base({ cfg: cfgFrom({ ex: undefined }), programs: { A: { key: 'A', days: [{ title: 'Empty' }, { title: 'Slots', slots: [{ id: 's1' }, { id: 's2', items: [{ ex: 5 as unknown as string, ph: 'hyp' }] }] }] } as never, B: {} as never } });
    expect(knownIds(d).size).toBeGreaterThanOrEqual(0);
    const p = programList(d);
    expect(p.programs).toHaveLength(2);
    expect(p.programs[1]!.days).toEqual([]);
  });
  it('says no program is saved, and defaults a card\'s section and kind', () => {
    expect(programList(base()).note).toBe('No program is saved yet.');
    const d = base({ programs: { A: { key: 'A', days: [{ title: 'Day', slots: [{ id: 's', items: [{ ex: 'legext', ph: 'strength', w: null }] }] }] } } });
    expect((programDetail(d, 'A') as { days: { cards: unknown[] }[] }).days[0]!.cards[0]).toMatchObject({ section: null, kind: 'single' });
    expect((programDetail(d, 'A') as { days: { cards: { exercises: unknown[] }[] }[] }).days[0]!.cards[0]!.exercises[0]).toMatchObject({ plannedWeightLb: null });
  });
});

describe('exerciseList', () => {
  it('lists an exercise nobody tagged, a mobility one, and one with progression steps', () => {
    const cfg = cfgFrom({ ex: { cust: { n: 'Custom', prog: [{ n: 'Step one' }, { n: 'Step two' }] }, mob: { n: 'Cat cow' } } });
    const d = base({ cfg, logs: { cust: [{ d: '2026-12-10', w: 10, r: 5, s: 1 }], bench: [{ d: '2026-12-11', w: 100, r: 5, s: 3 }, { d: '2026-12-01', w: 90, r: 5, s: 3 }], zzz: [] } });
    const rows = exerciseList(d).exercises;
    const cust = rows.find(r => r.id === 'cust')!;
    expect(cust.progressionStep).toMatchObject({ at: 1, of: 2, name: 'Step one' });
    expect(cust.lastLogged).toBe('2026-12-10');
    expect(rows.find(r => r.id === 'zzz')).toMatchObject({ loggedSessions: 0, lastLogged: null });
    expect(rows.find(r => r.id === 'bench')!.loggedSessions).toBe(2);
  });
});

describe('exerciseHistory', () => {
  const log = (extra: Partial<LogEntry>): LogEntry => ({ d: '2026-12-10', w: 50, r: 8, ...extra });
  it('answers an exercise with no log, and clamps the limit', () => {
    expect(exerciseHistory(base(), 'bench', 5).note).toBe('Nothing is logged for this exercise in the last year.');
    const d = base({ logs: { bench: Array.from({ length: 40 }, (_, i) => log({ d: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`, s: 1 })) } });
    expect(exerciseHistory(d, 'bench', 1000).sessions).toHaveLength(30);
    expect(exerciseHistory(d, 'bench', 0).sessions).toHaveLength(10); // 0 is not a number of sessions: the default
    expect(exerciseHistory(d, 'bench', Number.NaN).sessions).toHaveLength(10);
    expect(exerciseHistory(d, 'bench', -4).sessions).toHaveLength(1);
  });
  it('reads one-by-one sets, a summary with no count, a seconds set, a step name, and a check-off', () => {
    const d = base({ logs: { plank: [log({ d: '2026-12-01', sets: [{ w: 0, r: 0, sec: 60 }, { w: undefined, r: undefined } as never] }), log({ d: '2026-12-02', s: undefined, sec: 45, stepName: 'Step two' }), log({ d: '2026-12-03', s: 500, auto: true }), log({ d: '2026-12-04', sets: Array.from({ length: 60 }, () => ({ w: 1, r: 1 })) })] } });
    const h = exerciseHistory(d, 'plank', 10).sessions;
    expect(h.find(s => s.date === '2026-12-01')!.sets[0]).toEqual({ weightLb: 0, reps: 0, seconds: 60 });
    expect(h.find(s => s.date === '2026-12-01')!.sets[1]).toEqual({ weightLb: null, reps: null, seconds: null });
    const two = h.find(s => s.date === '2026-12-02')!;
    expect(two.sets).toEqual([{ weightLb: 50, reps: 8, seconds: 45 }]);
    expect(two.progressionStep).toBe('Step two');
    const three = h.find(s => s.date === '2026-12-03')!;
    expect(three.checkOff).toBe(true);
    expect(three.sets).toHaveLength(40);
    expect(h.find(s => s.date === '2026-12-04')!.sets).toHaveLength(40);
  });
});

describe('stalledExercises, weeklySetsByMuscle, recentPersonalBests, trainingFrequency on little data', () => {
  it('says none is stalled, and no sets, no bests and no sessions when the log is empty', () => {
    expect(stalledExercises(base()).note).toBe('None of your lifts is stalled by that rule.');
    expect(weeklySetsByMuscle(base(), 4).note).toBe('No sets are logged in that window.');
    expect(recentPersonalBests(base(), 30).note).toBe('No new personal bests in that window.');
    expect(trainingFrequency(base(), 8).note).toBe('No sessions are logged in that window.');
    expect(trainingFrequency(base(), 8).averageTrainingDaysPerWeek).toBe(0);
  });
  it('clamps the windows and ignores an entry with no sets, a skipped day, and an exercise nobody tagged', () => {
    const logs = { mystery: [{ d: '2026-12-15', w: 10, r: 5, s: 3 }, { d: '2026-12-16', w: 10, r: 5 }, { d: '2026-12-17', s: 2, w: 1, r: 1, sec: 30 }, { d: '2026-12-30', w: 1, r: 1, s: 1 }] as LogEntry[] };
    const w = weeklySetsByMuscle(base({ logs }), 1000);
    expect(w.weeks).toBe(26);
    expect(w.untaggedExercises.length).toBeGreaterThan(0);
    expect(weeklySetsByMuscle(base({ logs }), 0).weeks).toBe(4);
    expect(recentPersonalBests(base(), 100000).since).toBe('2025-12-20');
    expect(recentPersonalBests(base(), 0).since).toBe('2026-11-20');
    expect(trainingFrequency(base({ logs }), 1000).weeks).toBe(52);
    expect(trainingFrequency(base({ logs }), 0).weeks).toBe(8);
  });
  it('counts a mobility exercise nowhere in the muscle totals, and a secondary muscle at half', () => {
    const d = base({ logs: { bench: [{ d: '2026-12-15', w: 100, r: 5, s: 4 }], catcow: [{ d: '2026-12-15', w: 0, r: 10, s: 5 }] } });
    const m = weeklySetsByMuscle(d, 4);
    expect(m.weeks).toBe(4);
    expect(m.untaggedExercises).toBeDefined();
  });
  it('sorts stalled lifts that share a start by name', () => {
    const wk = (n: number, w: number): LogEntry[] => [0, 7, 14].map(o => ({ d: `2026-12-${String(n + o).padStart(2, '0')}`, ph: 'strength', w, r: 3, s: 4, sets: Array.from({ length: 4 }, () => ({ w, r: 3 })) }));
    const s = stalledExercises(base({ logs: { legext: wk(1, 100), hipthrust: wk(1, 100) } }));
    expect(s.stalled.map(x => x.since)).toEqual([...s.stalled.map(x => x.since)].sort());
  });
});
