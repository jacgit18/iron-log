import { describe, it, expect } from 'vitest';
import { exerciseStepInfo, exerciseStepMove, stepCaption, stepLineText } from './exerciseStep.js';
import type { ProgramCfg } from '../types.ts';

const PISTOL = ['Assisted squat', 'Box pistol', 'Shrimp squat', 'Assisted pistol', 'Pistol squat'].map(n => ({ n }));
const cfg = (ex: ProgramCfg['ex']): ProgramCfg => ({ ex });

describe('the Board step line', () => {
  it('an exercise with no steps, or only one, has no step info', () => {
    expect(exerciseStepInfo(cfg({}), 'back-squat')).toBeNull();
    expect(exerciseStepInfo(cfg({ pistol: { n: 'Pistol squat', prog: [{ n: 'Only' }] } }), 'pistol')).toBeNull();
  });

  it('step 1 is the default when progAt is not stored', () => {
    const i = exerciseStepInfo(cfg({ pistol: { n: 'Pistol squat', prog: PISTOL } }), 'pistol')!;
    expect(i.step).toBe(1);
    expect(stepLineText(i)).toBe('Step 1 of 5 · Assisted squat');
  });

  it('shows the stored step and its name', () => {
    const i = exerciseStepInfo(cfg({ pistol: { n: 'Pistol squat', prog: PISTOL, progAt: 2 } }), 'pistol')!;
    expect(stepCaption(i)).toBe('Step 2 of 5');
    expect(stepLineText(i)).toBe('Step 2 of 5 · Box pistol');
  });

  it('a saved step past the end or below the start clamps to a valid one', () => {
    expect(exerciseStepInfo(cfg({ p: { n: 'P', prog: PISTOL, progAt: 9 } }), 'p')!.step).toBe(5);
    expect(exerciseStepInfo(cfg({ p: { n: 'P', prog: PISTOL, progAt: 0 } }), 'p')!.step).toBe(1);
  });

  it('moves one step either way and stops at the ends', () => {
    const at = (progAt?: number) => cfg({ p: { n: 'P', prog: PISTOL, ...(progAt ? { progAt } : {}) } });
    expect(exerciseStepMove(at(), 'p', 1)).toBe(2);
    expect(exerciseStepMove(at(3), 'p', -1)).toBe(2);
    expect(exerciseStepMove(at(3), 'p', 1)).toBe(4);
    expect(exerciseStepMove(at(), 'p', -1)).toBeNull();
    expect(exerciseStepMove(at(5), 'p', 1)).toBeNull();
  });

  it('an exercise without steps never moves', () => {
    expect(exerciseStepMove(cfg({}), 'back-squat', 1)).toBeNull();
  });
});
