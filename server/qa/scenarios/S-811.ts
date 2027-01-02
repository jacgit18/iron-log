import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-811', feature: 'AI assistant', title: '"Describe what you want" swaps the New program sheet for the assistant, asked from Program', persona: 'superset-builder', brief: 'describe-a-program',
  steps: [
    'Open the Program tab and press New program.',
    'Press "Describe what you want".',
  ],
  expected: [
    'Step 1: the "Create a program" sheet opens.',
    'Step 2: the "Create a program" sheet is gone and one sheet is open, headed "Assistant", with the line "Asking from Program" under the heading. Nothing has been typed into "Your question" or sent for you.',
  ],
};

export default scenario;
