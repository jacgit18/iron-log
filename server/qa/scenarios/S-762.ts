import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-762', feature: 'Hide Body weight after saving', title: 'Undo takes the weigh-in back and returns the typed number to the box', persona: 'new-user', brief: 'body-weight-hide-after-save',
  steps: [
    'Open the Board, type 181.5 in the Body weight box and press Save.',
    'In the "Body weight saved" notice press Undo.',
    'Reload the page, then open the Progress tab and find the Body weight section.',
  ],
  expected: [
    'Step 1: the Body weight row is gone and the notice offers Undo.',
    'Step 2: the row is back with 181.5 in the box and the cursor in it, and the notice is gone. No "Removed" notice appears.',
    'Step 3: Progress has no weigh-in; the section reads "Log your weight once a week from the top of the Board. It shows here as a trend."',
  ],
};

export default scenario;
