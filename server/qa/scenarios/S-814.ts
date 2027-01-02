import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-814', feature: 'AI assistant', title: 'Offline, New program still offers "Describe what you want" and the assistant says it needs a connection', persona: 'superset-builder', brief: 'describe-a-program', edge: true,
  steps: [
    'Reload the app and open the Program tab while online. Press New program, then "Describe what you want", then close the assistant with the X. Switch the device or browser to offline (airplane mode).',
    'Press New program, then "Describe what you want".',
    'Look at the box "Your question".',
  ],
  expected: [
    'Step 2: "Describe what you want" is still on the "Create a program" sheet, and pressing it opens the sheet headed "Assistant".',
    'Step 3: the box is disabled and reads "The assistant needs a connection".',
  ],
};

export default scenario;
