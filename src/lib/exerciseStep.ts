import { exInfo } from './data.js';
import { movedStep, stepInfo, type StepInfo } from '../shared/stretchSteps.js';
import type { ProgramCfg } from '../types.ts';

// The progression step of an exercise as a Board card shows it (brief board-exercise-step-line). The steps are the exercise's own
// (`cfg.ex[id].prog`, current `progAt`; PR 1116), so every card with the exercise shows the same one.

/** The exercise's current step for the Board, or null when it has fewer than two steps (no line, no controls). */
export function exerciseStepInfo(cfg: ProgramCfg, exId: string): StepInfo | null {
  const ex = exInfo(cfg, exId);
  return stepInfo({ steps: ex.prog, step: ex.progAt });
}

/** "Step 2 of 5": the caption of the Board line and of the card menu's row. */
export const stepCaption = (i: Pick<StepInfo, 'step' | 'total'>) => `Step ${i.step} of ${i.total}`;

/** The muted line under the exercise name: "Step 2 of 5 · Box pistol". */
export const stepLineText = (i: Pick<StepInfo, 'step' | 'total' | 'name'>) => `${stepCaption(i)} · ${i.name}`;

/** The step to store after moving `dir` (-1 back, 1 forward), or null when the exercise has no steps or is already at that end. */
export function exerciseStepMove(cfg: ProgramCfg, exId: string, dir: number): number | null {
  const ex = exInfo(cfg, exId);
  const info = stepInfo({ steps: ex.prog, step: ex.progAt });
  if (!info) return null;
  const to = movedStep({ steps: ex.prog, step: ex.progAt }, dir);
  return to === info.step ? null : to;
}
