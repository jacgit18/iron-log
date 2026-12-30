import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-572', feature: 'Cardio logging', title: 'The Skip button on a cardio row turns it into a struck-through Skipped row and offers Undo', persona: 'paid-monthly', brief: 'cardio-skip',
  steps: [
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike" in the Exercise box, choose "Cardio" in "Program phase", type "30 min, effort 6" in "Target", leave "Shows on the Board" at "Post-workout" and press "Save".',
    'Open the Board, Day 5. Find the "Zone 2 bike" row in the Post-workout section and note the day\'s count.',
    'Press the "Skip" button at the right end of the row.',
  ],
  expected: [
    'Step 3: the row stays in the Post-workout section, the name "Zone 2 bike" is struck through and the row reads "Skipped for this week"; a notice reads "Skipped Zone 2 bike for this week." with an "Undo" button; the day\'s count is the same as in step 2.',
  ],
};

export default scenario;
