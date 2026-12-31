import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-416', feature: 'Tips library', title: 'Link a tip to an exercise: the name shows on the row, and a name not in the list is refused', persona: 'superset-builder', brief: 'tips-library',
  edge: true,
  steps: [
    'Open Program, then Exercises, then press Tips · n in the Library | Tips switch, and press New tip.',
    'Type the Title "Grip check" and the Tip "Squeeze the bar hard."',
    'In Exercise (optional) type "zzzz" and press Save.',
    'Clear the Exercise (optional) field, type a few letters of an exercise in your library, pick it from the list that opens, and press Save.',
    'Reload the page and open Program, then Exercises, then press Tips · n.',
  ],
  expected: [
    'With "zzzz" the sheet stays open and shows "Pick an exercise from the list, or clear the field."',
    'With a picked exercise the sheet closes and the row "Grip check" shows a chip with that exercise\'s name.',
    'After the reload the row still shows the chip.',
  ],
};

export default scenario;
