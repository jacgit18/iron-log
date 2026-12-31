import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-415', feature: 'Tips library', title: 'On a phone-width screen the Program tab strip and the Tips · n button fit without clipping the day tabs', persona: 'paid-monthly', brief: 'tips-library',
  edge: true,
  steps: [
    'Make the window phone width (375 px) and open Program.',
    'Look at the tab strip and the day tabs below it.',
    'Press Tips · n in the Program header, then press Program at the top of the Tips page.',
    'Widen the window to a desktop width (1280 px).',
  ],
  expected: [
    'The tab strip shows Programs on a phone with no clipping, overlap or sideways scroll; the Tips · n button fits the same way.',
    'The Program day tabs and stepper below look the same as before the feature.',
    'Tips opens its own page and the Program button brings the editor back.',
    'On a desktop the tab strip shows Programs, Saved, Compare, and Tips is still its own page behind the Tips · n button.',
  ],
};

export default scenario;
