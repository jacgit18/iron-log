import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-502', feature: 'Ideas to try', title: 'The Ideas to try switch remembers the last kind on this device after a reload', persona: 'new-user', brief: 'ideas-to-try-one-section', edge: true,
  steps: [
    'Open the Board for the first time on this browser and read which switch button is pressed.',
    'Press Stretches, then reload the page and scroll to Ideas to try.',
    'Press Exercises, reload again.',
  ],
  expected: [
    'Exercises is pressed the first time.',
    'After the reload Stretches is still pressed and the list shows the stretch ideas (or "Stretches you saw somewhere and want to test. Keep them here, then add them to a day.").',
    'After the second reload Exercises is pressed again.',
  ],
};

export default scenario;
