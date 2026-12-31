import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-673', feature: 'Your exercises', title: 'The old #/program/exercises address opens Your exercises', persona: 'new-user', brief: 'exercises-to-settings', edge: true,
  steps: [
    'Type #/program/exercises at the end of the app\'s web address and press Enter.',
    'Reload the page.',
  ],
  expected: [
    'Step 1: Settings > Your exercises opens (an old bookmark is not a dead end), with the exercise list or its empty state.',
    'Step 2: after the reload the Your exercises page is still shown and the Program tab has no Exercises view.',
  ],
};

export default scenario;
