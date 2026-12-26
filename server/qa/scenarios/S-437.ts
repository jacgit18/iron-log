import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-437', feature: 'Stretches Occasional fold', title: 'On a phone an open Occasional fold stays open after a reload, and each day keeps its own', persona: 'heavy-logger', brief: 'stretch-warmup-group-occasional',
  steps: [
    'On a phone (or a browser window under 700 px wide), open Board > Stretches and pick a day. Tap the Occasional row to open it.',
    'Reload the page and open Board > Stretches again. Look at the same day, then step to the next day.',
    'Tap the Occasional row of the first day to close it, then reload and look again.',
  ],
  expected: [
    'The Occasional row opens and shows its groups.',
    'The first day\'s Occasional row is still open. The next day\'s Occasional row is closed: opening one day did not open the others.',
    'After the reload the first day\'s Occasional row is closed again.',
  ],
};

export default scenario;
