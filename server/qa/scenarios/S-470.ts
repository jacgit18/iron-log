import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-470', feature: 'Merged Board', title: 'Collapse all and Expand all in each stretch section of a Board day', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board, Workout on a desktop-width window. At the end of the Day 2 (Monday) Post-workout section press Collapse all.',
    'Look at the Pre-workout section and the workout cards, then press Expand all at the end of the Post-workout section.',
  ],
  expected: [
    'Every group in Post-workout folds to its header and the button now reads Expand all; the workout cards and the Pre-workout groups do not change, and the Pre-workout button still reads Collapse all.',
    'Every group in Post-workout is open again and the button reads Collapse all.',
  ],
};

export default scenario;
