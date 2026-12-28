import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-542', feature: 'Cardio logging', title: 'On a phone a section holding a cardio row stays open with no fold, and the row is easy to tap', persona: 'paid-monthly', brief: 'cardio-logging', device: true, edge: true,
  steps: [
    'On a real phone, open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, effort 6" in "Target" and press "Save".',
    'Open the Board and go to Day 5. Look at the Post-workout section.',
    'Tap the section name "Post-workout". Then reload the page and go to Day 5 again.',
    'Tap the round box at the left of the row with your thumb.',
    'Go to a day with no cardio and look at its Post-workout section.',
  ],
  expected: [
    'Step 2: the Post-workout section is open and shows the cardio row; its heading is plain text with no arrow.',
    'Step 3: nothing folds, and after the reload the section is still open.',
    'Step 4: the box ticks on the first tap without hitting the name beside it.',
    'Step 5: that section behaves as before (a bar that opens and closes, or a thin row when it has nothing).',
  ],
};

export default scenario;
