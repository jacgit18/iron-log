import { describe, expect, it } from 'vitest';
import { cfgFrom, exerciseHistory, exerciseList, recentPersonalBests, stalledExercises, trainingFrequency, weeklySetsByMuscle, type AssistantData } from './assistantFacts.js';
import type { LogEntry, PhaseKey } from '../types.ts';

// The assistant's facts never see a cardio entry (ADR 180). Each test feeds the same sessions as strength (the control) and as cardio.
const session = (ph: PhaseKey, d: string, w: number, r: number): LogEntry => ({ d, ph, w, r, s: 4, sets: Array.from({ length: 4 }, () => ({ w, r })) });
const data = (ph: PhaseKey, dates: string[], w: (i: number) => number, r = 3): AssistantData => ({
  cfg: cfgFrom({ muscleMap: { legext: { p: ['quads'] } } }),
  programs: {},
  logs: { legext: dates.map((d, i) => session(ph, d, w(i), r)) },
  today: '2026-12-20',
});
const WEEKS = ['2026-11-30', '2026-12-07', '2026-12-14'];

describe('assistant facts skip cardio', () => {
  it('stalledExercises: flat weeks are stalled as strength, never as cardio', () => {
    expect(stalledExercises(data('strength', WEEKS, () => 100)).stalled).toHaveLength(1);
    expect(stalledExercises(data('cardio', WEEKS, () => 100)).stalled).toEqual([]);
  });
  it('recentPersonalBests: a heavier set is a best as strength, never as cardio', () => {
    expect(recentPersonalBests(data('strength', WEEKS, i => 100 + i * 10), 30).bests).toHaveLength(2);
    expect(recentPersonalBests(data('cardio', WEEKS, i => 100 + i * 10), 30).bests).toEqual([]);
  });
  it('weeklySetsByMuscle: sets count as strength, none as cardio', () => {
    expect(weeklySetsByMuscle(data('strength', WEEKS, () => 100), 4).muscles).toHaveLength(1);
    expect(weeklySetsByMuscle(data('cardio', WEEKS, () => 100), 4).muscles).toEqual([]);
  });
  it('trainingFrequency: training days count lifts only', () => {
    expect(trainingFrequency(data('strength', WEEKS, () => 100), 4).weeksWithTraining).toHaveLength(3);
    expect(trainingFrequency(data('cardio', WEEKS, () => 100), 4).weeksWithTraining).toEqual([]);
  });
  it('exerciseHistory and exerciseList: a cardio session is not a lift session', () => {
    expect(exerciseHistory(data('strength', WEEKS, () => 100), 'legext', 10).sessions).toHaveLength(3);
    expect(exerciseHistory(data('cardio', WEEKS, () => 100), 'legext', 10).sessions).toEqual([]);
    expect(exerciseList(data('strength', WEEKS, () => 100)).exercises[0]).toMatchObject({ loggedSessions: 3 });
    expect(exerciseList(data('cardio', WEEKS, () => 100)).exercises[0]).toMatchObject({ loggedSessions: 0, lastLogged: null });
  });
});
