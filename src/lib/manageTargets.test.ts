import { describe, expect, it } from 'vitest';
import type { BodyEntry, BodyGoal } from '../types.ts';
import { recommend } from './dietTarget.js';
import { goalLine, recommendInputs } from './manageTargets.js';

const entry = (wk: string, w: number): BodyEntry => ({ wk, d: wk, w, updatedAt: '2026-11-01T00:00:00Z' }) as BodyEntry;
const goal = (w: number, by?: string): BodyGoal => ({ w, start: { w: 190, d: '2026-09-01' }, ...(by ? { by } : {}) }) as BodyGoal;
const today = new Date(2026, 10, 12);

describe('goalLine', () => {
  it('says no goal when there is none', () => { expect(goalLine(undefined)).toBe('No goal set'); expect(goalLine(null)).toBe('No goal set'); });
  it('shows the goal without a date', () => expect(goalLine(goal(175))).toBe('Goal: 175 lb'));
  it('shows the goal with its date', () => expect(goalLine(goal(175, '2027-03-01'))).toMatch(/^Goal: 175 lb by .*1/));
});

describe('recommendInputs', () => {
  it('has nothing without data', () => expect(recommendInputs(undefined, [], today)).toEqual({ latest: null, goalLb: null, weeksLeft: null }));
  it('reads latest weight and goal weight, and no weeks without a date', () => expect(recommendInputs(goal(175), [entry('2026-11-09', 182.4)], today)).toEqual({ latest: 182.4, goalLb: 175, weeksLeft: null }));
  it('gives weeks left when the goal has a date in the future', () => {
    const r = recommendInputs(goal(175, '2027-01-07'), [entry('2026-11-09', 182.4)], today);
    expect(r.weeksLeft).toBeCloseTo(8, 0);
  });
});

describe('By date pace against a fixed today (e2e/dietPace.spec.js pins the page clock to 2026-09-24)', () => {
  const pinned = new Date(2026, 8, 24);
  const paceFor = (by: string) => { const r = recommendInputs(goal(165, by), [entry('2026-09-21', 180)], pinned); return recommend(r.goalLb, r.latest, r.weeksLeft); };
  it('15 lb in 15 weeks is 1 lb a week, which is not Slow (0.5)', () => expect(paceFor('2027-01-07')).toMatchObject({ kcal: 2200, plan: { rate: 1, from: 'date' } }));
  it('the same goal 30 weeks out is 0.5 lb a week: a date taken from the real clock instead of the pinned one lands here', () => expect(paceFor('2027-04-14')).toMatchObject({ kcal: 2450, plan: { rate: 0.5, from: 'date' } }));
});
