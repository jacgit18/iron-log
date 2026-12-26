import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-354', feature: 'Turn off an exercise', title: 'A day with every card off shows an empty day, not the first-run screen', persona: 'paid-monthly', brief: 'turn-off-exercise', edge: true,
  steps: [
    'On the Program tab, Day 1, flip the switch off on every row.',
    'Open the Board.'
  ],
  expected: [
    'Day 1 shows no cards and no first-run welcome screen; the other days keep their cards.',
    'Turning one card back on shows it again.'
  ],
};

export default scenario;
