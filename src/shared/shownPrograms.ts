import { hasValidDays, withAllDays } from './programDays.js';
import { normProgram } from './validate.js';
import type { AssistantData } from './assistantFacts.js';

/** Program A or B as the person sees it: the browser cleans the stored program (`normProgram`) and adds the built-in sled card when `sledAdded` is not set (`resolveProgram`). The assistant's three readers of A and B (the draft base,
 *  `get_program`, `compare_programs`) all take their programs from here, so they cannot drift from the Board. A program the browser would not accept as a week stays as stored; no stored program stays absent (a synced account with none
 *  shows empty days on the Board, which reads as "no exercises" here too). Pure; idempotent. */
export function withShownPrograms(d: AssistantData): AssistantData {
  const programs: AssistantData['programs'] = {};
  for (const k of ['A', 'B'] as const) {
    const stored = d.programs[k];
    if (!stored) continue;
    const clean = normProgram(stored, k);
    programs[k] = hasValidDays(clean) ? withAllDays({ ...clean, key: k }) : stored;
  }
  return { ...d, programs };
}
