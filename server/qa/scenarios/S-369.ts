import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-369', feature: 'Stretch progression steps', title: 'Step rows: a bad link is refused, and moving rows keeps you on your step', persona: 'superset-builder', brief: 'stretch-step-links', edge: true,
  steps: [
    'Edit a stretch that has at least four steps and set it to step 3 on the board.',
    'In its editor type "not a link" in step 3\'s link box and press Save.',
    'Fix the link, press Move up on step 3 twice, Remove the last step, and Save.',
    'Edit a stretch whose steps were typed before step links existed (plain names) and open the board.',
  ],
  expected: [
    'The board shows step 3.',
    'Save is refused with "Step 3: video link should start with http:// or https://" and the sheet stays open.',
    'The board is still on the step you were on, now step 1 of one fewer, with its link. Removing every step turns it back into an ordinary stretch.',
    'The older steps still show with their names and no play icon, and can be given links.',
  ],
};

export default scenario;
