import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-761', feature: 'Hide Body weight after saving', title: 'Saving the weigh-in removes the row and a notice offers Undo', persona: 'new-user', brief: 'body-weight-hide-after-save',
  steps: [
    'Open the Board in a desktop window. In the Body weight box type 181.5 and press Enter.',
    'Look at where the row was and at the notice that floats near the bottom of the screen.',
    'Click an empty part of the page so the notice no longer has the focus, move the pointer away from it, and wait about 15 seconds.',
    'Narrow the window to 375 px and look under the day tabs.',
  ],
  expected: [
    'Step 1: the Body weight row is gone, with no empty gap or line left behind. There is no saved weight and no Edit button in the week card.',
    'Step 2: the notice reads "Body weight saved" with Undo and Dismiss, and the keyboard focus is on Undo.',
    'Step 3: the notice goes away by itself and the row stays hidden.',
    'Step 4: the joined week and day card ends at the day tabs, with no empty slot or hairline where Body weight was.',
  ],
};

export default scenario;
