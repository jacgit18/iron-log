import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-812', feature: 'AI assistant', title: 'Back or Close from the assistant opened by New program returns to Program with no sheet left behind', persona: 'superset-builder', brief: 'describe-a-program',
  steps: [
    'Open the Board, then the Program tab. Press New program, then "Describe what you want".',
    'Press Back (the browser button, or the phone\'s back gesture).',
    'Press New program again, then "Describe what you want", then the X at the top right ("Close the assistant").',
    'Press Back once more.',
  ],
  expected: [
    'Step 1: the sheet headed "Assistant" is open over the Program tab.',
    'Step 2: the assistant closes and you are on the Program tab. "Create a program" does not come back.',
    'Step 3: the assistant closes and you are on the Program tab with no sheet open.',
    'Step 4: you are on the Board and no sheet comes back.',
  ],
};

export default scenario;
