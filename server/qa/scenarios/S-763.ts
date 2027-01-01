import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-763', feature: 'Hide Body weight after saving', title: 'Deleting this week\'s weigh-in in Progress brings the row back on the Board', persona: 'new-user', brief: 'body-weight-hide-after-save',
  steps: [
    'Open the Board, type 180 in the Body weight box and press Save.',
    'Open the Progress tab and find the Body weight table. On the row with today\'s date press the cross button, then press "Delete?".',
    'Open the Board again.',
  ],
  expected: [
    'Step 1: the Body weight row is gone from the Board.',
    'Step 2: the weigh-in is gone; as it was the only one, the section reads "Log your weight once a week from the top of the Board. It shows here as a trend."',
    'Step 3: the Body weight row is back with an empty box and a Save button.',
  ],
};

export default scenario;
