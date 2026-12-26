import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-367', feature: 'Stretch progression steps', title: 'A stretch without steps looks and works as before; steps survive a backup and a restore', persona: 'superset-builder', brief: 'stretches-board-consistency', edge: true,
  steps: [
    'On Board > Stretches look at any stretch you did not give steps.',
    'Give one stretch steps and move it to Step 2. Settings > Export your data (JSON file).',
    'Change that stretch to Step 4, then import the file you exported and choose to replace.',
  ],
  expected: [
    'It has only its tick box, name, video link and note; no pill, bar or step buttons.',
    'The file downloads.',
    'The stretch is back on Step 2 of its steps.',
  ],
};

export default scenario;
