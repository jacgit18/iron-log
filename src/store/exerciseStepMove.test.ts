import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

// The Board's Back and Next for an exercise's progression step (brief board-exercise-step-line): one write to cfg.ex, stored past step 1 only.
let useAppStore: typeof import('./useAppStore.js').useAppStore;
const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
const STEPS = ['Assisted squat', 'Box pistol', 'Shrimp squat'].map(n => ({ n }));
beforeEach(() => {
  clearStorage();
  st().mutateCfg(c => { c.ex.pistol = { n: 'Pistol squat', prog: STEPS }; c.ex.plain = { n: 'Plain curl' }; });
});

describe('moveExerciseStep', () => {
  it('Next stores the step past step 1 and Back to step 1 stores none', () => {
    st().moveExerciseStep('pistol', 1);
    expect(st().cfg.ex.pistol).toMatchObject({ prog: STEPS, progAt: 2 });
    st().moveExerciseStep('pistol', 1);
    expect(st().cfg.ex.pistol?.progAt).toBe(3);
    st().moveExerciseStep('pistol', -1); st().moveExerciseStep('pistol', -1);
    expect(st().cfg.ex.pistol).toEqual({ n: 'Pistol squat', prog: STEPS });
    expect('progAt' in st().cfg.ex.pistol!).toBe(false);
  });

  it('does not write at either end, or for an exercise without steps', () => {
    const before = st().cfg;
    st().moveExerciseStep('pistol', -1);
    st().moveExerciseStep('plain', 1);
    st().moveExerciseStep('nothing-here', 1);
    expect(st().cfg).toBe(before);
    st().moveExerciseStep('pistol', 1); st().moveExerciseStep('pistol', 1);
    const atEnd = st().cfg;
    st().moveExerciseStep('pistol', 1);
    expect(st().cfg).toBe(atEnd);
  });

  it('leaves the exercise\'s other settings alone', () => {
    st().mutateCfg(c => { c.ex.pistol = { ...c.ex.pistol!, url: 'https://youtu.be/abc', step: 5, note: 'Slow down' }; });
    st().moveExerciseStep('pistol', 1);
    expect(st().cfg.ex.pistol).toMatchObject({ n: 'Pistol squat', url: 'https://youtu.be/abc', step: 5, note: 'Slow down', progAt: 2 });
  });

  it('a stale progAt past the end is read as the last step, and Back then goes to the one before it', () => {
    st().mutateCfg(c => { c.ex.pistol = { ...c.ex.pistol!, progAt: 9 }; });
    st().moveExerciseStep('pistol', 1);
    expect(st().cfg.ex.pistol?.progAt).toBe(9);
    st().moveExerciseStep('pistol', -1);
    expect(st().cfg.ex.pistol?.progAt).toBe(2);
  });
});
