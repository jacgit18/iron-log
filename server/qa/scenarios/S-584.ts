import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-584', feature: 'Program mode change notice', title: 'A card removed in the Program editor does not make a line about the other program', persona: 'superset-builder', brief: 'mode-change-notice', edge: true,
  steps: [
    'Sign in as Superset builder, set Program mode to Fixed (Program A) and tick the first exercise card of a day.',
    'Open the Program tab and remove that exercise from Program A.',
    'Go back to the Board and set Program mode to Monthly, then use the A / B switch to show Program B for this week.',
  ],
  expected: [
    'Step 3: no "Program mode changed" notice names the removed exercise, and no line "This week has ticks and moves from Program A" appears under the week card, because no program has that card any more.',
  ],
};

export default scenario;
