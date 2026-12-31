import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-412', feature: 'Tips library', title: 'Search tips by title and text, read the "n of m" count, and Clear', persona: 'new-user', brief: 'tips-library',
  edge: true,
  steps: [
    'Open Program, then Exercises, then press Tips · n in the Library | Tips switch. Add "Rest times" with the Text "Two minutes between heavy sets", "Breathing" with the Text "Exhale on the push", and "Bands" with the Text "Use a band for rest-pause".',
    'Type "rest" in the Search box.',
    'Type "zzzz" in the search box.',
    'Press Clear (beside the search box) or Clear filters (in the note).',
  ],
  expected: [
    'With "rest" the list shows "Rest times" (title) and "Bands" (text), and the count reads "2 of 3 tips".',
    'With "zzzz" the list shows the note "No tips match." with a "Clear filters" button, and the count reads "0 of 3 tips".',
    'Clear empties the search box and all three tips are listed again, with the count back to "3 tips".',
  ],
};

export default scenario;
