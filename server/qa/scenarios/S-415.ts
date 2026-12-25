import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-415', feature: 'Tips library', title: 'On a phone-width screen the Program view switch fits Tips without clipping the day tabs', persona: 'paid-monthly', brief: 'tips-library',
  edge: true,
  steps: [
    'Make the window phone width (375 px) and open Program.',
    'Look at the view switch and the day tabs below it.',
    'Press Tips, then press Programs.',
    'Widen the window to a desktop width (1280 px).',
  ],
  expected: [
    'The view switch shows its buttons (Programs, Exercises and Tips on a phone) with no clipping, overlap or sideways scroll.',
    'The Program day tabs and stepper below look the same as before the feature.',
    'Tips opens the Tips view and Programs brings the editor back.',
    'On a desktop the switch shows Programs, Exercises, Saved, Compare, Tips, with Tips last.',
  ],
};

export default scenario;
