import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-583', feature: 'Program mode change notice', title: 'No notice and no line when the program stays the same or nothing was ticked', persona: 'superset-builder', brief: 'mode-change-notice', edge: true,
  steps: [
    'Sign in as Superset builder, open the Board on this week with nothing ticked or moved, and set Program mode to Monthly, then to Fixed.',
    'Set Program mode to Monthly, use the A / B switch to show Program A, and tick the first exercise card of a day.',
    'Set Program mode to Fixed (it also shows Program A).',
  ],
  expected: [
    'Step 1: no notice appears and there is no line under the week card, even though the week may show a different program.',
    'Step 3: no notice appears, no line appears, and the card you ticked is still ticked.',
  ],
};

export default scenario;
