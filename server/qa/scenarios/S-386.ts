import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-386', feature: 'Exercise progression steps', title: 'Give a library exercise progression steps with a video link and reopen it', persona: 'superset-builder', brief: 'exercise-progression-steps',
  steps: [
    'Settings > Your exercises. Press + New exercise. In Name type "Dip Progression".',
    'Tap the bar "Progression steps (optional)". Type "Bench dip" as step 1 and "Parallel bar dip" as step 2. In "Step 2 video link" paste https://youtu.be/abc123.',
    'Press Add step and type "Weighted dip" as step 3. Press "Move step 3 up", then "Move step 3 up" once more.',
    'Press Save. Press Edit Dip Progression in the list and look at the bar and the rows.',
    'Press Cancel.',
  ],
  expected: [
    'The step rows follow the move: after the two Up presses the order is Weighted dip, Bench dip, Parallel bar dip, and the step 3 Down button is disabled.',
    'The bar shows "3 steps" before Save.',
    'In the Edit form the bar is already open and shows "3 steps", the names are in the order Weighted dip, Bench dip, Parallel bar dip, and the video link sits on Parallel bar dip (now step 3).',
  ],
};

export default scenario;
