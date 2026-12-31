import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-671', feature: 'Your exercises', title: 'Edit an exercise from its row in Your exercises and tag its muscles; the Not tagged yet filter finds it', persona: 'superset-builder', brief: 'exercises-to-settings',
  steps: [
    'Open Settings, then Your exercises.',
    'Open the Muscle filter and choose Not tagged yet. If the list is empty, clear the filter and pick any exercise instead.',
    'Press Edit on the first row. Change its muscle tag and save.',
    'Search for that exercise by name.',
    'Open Program and look at a card for the same exercise.',
  ],
  expected: [
    'Step 2: the list shows only exercises without a muscle tag.',
    'Step 3: the same exercise sheet as before opens, with the muscle tags editable.',
    'Step 4: the row shows the new tag, and the exercise is no longer under Not tagged yet.',
    'Step 5: the program shows the same change (edited once for every card).',
  ],
};

export default scenario;
