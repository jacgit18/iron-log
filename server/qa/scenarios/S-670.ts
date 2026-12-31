import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-670', feature: 'Your exercises', title: 'Open Your exercises from Settings; the Program tab has no Exercises view', persona: 'superset-builder', brief: 'exercises-to-settings',
  steps: [
    'Open Program and read the buttons that switch the view.',
    'Open Settings and press the Your exercises row.',
    'Read the top of the page: the search box and the Equipment, Muscle and Source filters. Open the Muscle filter and read its choices.',
    'Press the browser Back button.',
  ],
  expected: [
    'Step 1: the views are program views only (Programs, and on a desktop Saved and Compare). There is no Exercises view and no Library | Tips switch.',
    'Step 2: a Your exercises page opens with the same exercise list as the old Program Exercises view, a + New exercise button and a way back to Settings.',
    'Step 3: search and the Equipment, Muscle and Source filters are there; Muscle includes Not tagged yet.',
    'Step 4: Back goes up one screen, to Settings.',
  ],
};

export default scenario;
