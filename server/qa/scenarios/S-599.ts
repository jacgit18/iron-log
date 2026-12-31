import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-599', feature: 'Weight goals rows', title: 'Removing the only goal on a row keeps the row for Undo', persona: 'heavy-logger', brief: 'progress-goals-and-tips-cleanup', edge: true,
  steps: [
    'Sign in as Heavy logger, open Weight goals and set one Any phase goal of 400 on Hack Squat.',
    'Tap the Hack Squat row and press Remove, then press Tap again to remove.',
    'Press Undo in the notice.',
  ],
  expected: [
    'Step 2: the first press changes the button to Tap again to remove; the second removes the goal and shows a "Removed" notice with Undo while the row stays on the page.',
    'Step 3: the goal is back and the row shows its goal again.',
  ],
};

export default scenario;
