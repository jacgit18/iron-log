import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-573', feature: 'Cardio logging', title: 'Undo brings a skipped cardio row back, from the notice and from the row after the notice is gone', persona: 'paid-monthly', brief: 'cardio-skip',
  steps: [
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, effort 6" in "Target" and press "Save". Open the Board, Day 5.',
    'Press "Skip" on the "Zone 2 bike" row. While the notice "Skipped Zone 2 bike for this week." is showing, press its "Undo" button.',
    'Press "Skip" on the row again. Wait until the notice has gone, then press the "Undo" button on the struck-through row.',
    'Reload the page and look at the row.',
  ],
  expected: [
    'Step 2: the row is a normal cardio row again in the Post-workout section, reading "30 min · effort 6", with an empty tick box and a "Skip" button.',
    'Step 3: after the second skip the row is struck through; once the notice is gone the row still shows "Skipped for this week" with an "Undo" button, and pressing it restores the normal row with "30 min · effort 6".',
    'Step 4: the row is still the normal, unskipped row.',
  ],
};

export default scenario;
