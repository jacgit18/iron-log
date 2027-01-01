// The checks on the Log sheet's "Exercise setup" fields (brief log-sheet-fold). They can sit behind a closed fold,
// so a failure names the field too: the sheet opens the fold and goes to it.
import { isVideoUrl, VIDEO_ERR } from './data.js';
import { STEP_ERR, parseStep } from './weightStep.js';
import { MAX_ERR, parseMax } from './machineMax.js';

export type SetupField = 'url' | 'step' | 'max';
export type SetupCheck =
  | { ok: true; step: number | null; max: number | null }
  | { ok: false; field: SetupField; msg: string };

export function checkLogSetup(url: string, stepText: string, maxText: string): SetupCheck {
  if (!isVideoUrl(url)) return { ok: false, field: 'url', msg: VIDEO_ERR };
  const step = parseStep(stepText);
  if (!step.ok) return { ok: false, field: 'step', msg: STEP_ERR };
  const max = parseMax(maxText);
  if (!max.ok) return { ok: false, field: 'max', msg: MAX_ERR };
  return { ok: true, step: step.step, max: max.max };
}
