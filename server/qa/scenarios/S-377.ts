import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-377', feature: 'Stretches board', title: '+ New stretch in the week card adds a stretch to every day', persona: 'superset-builder', brief: 'stretch-board-add-no-library',
  steps: [
    'Board > Stretches. Find + New stretch in the week card (beside the week switcher on a computer, in its own row under the day tabs on a phone). Press it.',
    'Type "Hip Opener" in Name and press Tab. Read the How often choices. Leave it on Every day and press Save.',
    'Look at two or three different days.',
  ],
  expected: [
    'The form opens. How often offers Every day, Once in a while and Pick days, and nothing called Library only. The day chips are not shown yet.',
    'Hip Opener is on every day in the Back, Standing or chosen group, with a tick box and its name.',
  ],
};

export default scenario;
