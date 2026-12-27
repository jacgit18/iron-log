import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-501', feature: 'Ideas to try', title: 'An empty Ideas to try tab says so in each kind and keeps + Add idea', persona: 'new-user', brief: 'ideas-to-try-one-section', edge: true,
  steps: [
    'On the Board scroll to Ideas to try with Exercises picked and read the line under the switch.',
    'Press Stretches and read the line under the switch.',
    'Press "+ Add idea" on each tab.',
  ],
  expected: [
    'Exercises shows "Exercises you saw somewhere and want to test. Keep them here, then add them to a day."; the buttons read "Exercises · 0" and "Stretches · 0".',
    'Stretches shows "Stretches you saw somewhere and want to test. Keep them here, then add them to a day."',
    '"+ Add idea" is there on both tabs and opens the form of the picked kind.',
  ],
};

export default scenario;
