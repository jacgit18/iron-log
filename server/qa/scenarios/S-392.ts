import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-392', feature: 'Board exercise step line', title: 'A superset exercise with steps shows the line inside its own inner card and its own row in the panel', persona: 'superset-builder', brief: 'board-exercise-step-line', edge: true,
  steps: [
    'Settings > Your exercises. Press Edit Chest Press, tap "Progression steps (optional)", type "Push-up" and "Dumbbell press" as steps 1 and 2 and press Save.',
    'On the Board, Day 1, find the Superset card that holds Chest Press and Seated Zercher Good Morning. Read under each exercise name.',
    'Open that card\u2019s ⋯ button. Look for the step row, then press "Next step, Chest Press".',
    'Look at the Day 2 card with Chest Press (the superset with Hip Thrust), then at the panel row again.',
  ],
  expected: [
    'Only the Chest Press part of the superset has a line, "Step 1 of 2 · Push-up"; Seated Zercher Good Morning has none.',
    'The panel shows one step row, named Progression step: Chest Press, with "Step 1 of 2"; there is no row for the other exercise.',
    'After Next the Chest Press line reads "Step 2 of 2 · Dumbbell press" and "Next step, Chest Press" is greyed out.',
    'The Day 2 superset shows the same "Step 2 of 2 · Dumbbell press" under Chest Press.',
  ],
};

export default scenario;
