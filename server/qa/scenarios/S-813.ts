import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-813', feature: 'AI assistant', title: 'After New program creates one, the "is ready" step has no "Describe what you want"', persona: 'superset-builder', brief: 'describe-a-program', edge: true,
  steps: [
    'Open the Program tab and press New program.',
    'Choose "A blank program" under "Start from" and press "Create".',
    'Look at the sheet, then press "Not yet".',
  ],
  expected: [
    'Step 1: "Describe what you want" is at the top of the sheet.',
    'Step 2: the sheet\'s heading ends in "is ready".',
    'Step 3: there is no "Describe what you want" on this step. "Not yet" closes the sheet and the new blank program stays in your program library.',
  ],
};

export default scenario;
