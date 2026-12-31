import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-415', feature: 'Tips library', title: 'On a phone-width screen the Program tabs and the Library | Tips switch fit without clipping the day tabs', persona: 'paid-monthly', brief: 'tips-library',
  edge: true,
  steps: [
    'Make the window phone width (375 px) and open Program.',
    'Look at the tab strip and the day tabs below it.',
    'Press Exercises, then Tips · n in the Library | Tips switch, then press Programs.',
    'Widen the window to a desktop width (1280 px).',
  ],
  expected: [
    'The tab strip shows Programs and Exercises on a phone with no clipping, overlap or sideways scroll; under Exercises the Library | Tips · n switch fits the same way.',
    'The Program day tabs and stepper below look the same as before the feature.',
    'Tips opens the Tips side and Programs brings the editor back.',
    'On a desktop the tab strip shows Programs, Exercises, Saved, Compare, and Tips is still the second side of Exercises.',
  ],
};

export default scenario;
