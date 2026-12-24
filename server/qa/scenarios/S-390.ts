import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-390', feature: 'Board exercise step line', title: 'Next and Back in the card\u2019s more panel move the step, and stop at the first and last', persona: 'superset-builder', brief: 'board-exercise-step-line',
  steps: [
    'Program tab > Exercises. Press Edit Grip Trainer, tap "Progression steps (optional)", type "Towel hold" and "Trainer, light" as steps 1 and 2, press Add step, type "Trainer, heavy" as step 3 and press Save.',
    'On the Board, Day 1, open the Grip Trainer card\u2019s ⋯ button (More actions: Grip Trainer). Look at the row "Step 1 of 3" with its two round buttons.',
    'Press "Back one step, Grip Trainer". Look at the line under the name.',
    'Press "Next step, Grip Trainer" twice. Look at the line and at the two buttons.',
    'Press "Next step, Grip Trainer" once more. Then press "Back one step, Grip Trainer".',
  ],
  expected: [
    'The panel row reads "Step 1 of 3" with the name Towel hold; "Back one step" is greyed out (aria-disabled) and "Next step" is active. Both buttons are round and at least 44 px across.',
    'Pressing Back at step 1 changes nothing: the line still reads "Step 1 of 3 · Towel hold".',
    'After two Next presses the line reads "Step 3 of 3 · Trainer, heavy", the row reads "Step 3 of 3", "Next step" is greyed out and "Back one step" is active.',
    'A press on the greyed Next changes nothing. Back then gives "Step 2 of 3 · Trainer, light" on the card. The panel stays open and the button you pressed keeps the focus.',
  ],
  edge: true,
};

export default scenario;
