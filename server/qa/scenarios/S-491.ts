import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-491', feature: 'Merged Board', title: 'A section you closed stays closed when you add a stretch to it', persona: 'recipe-collector', brief: 'stretch-phone-sections', edge: true,
  steps: [
    'Press Reset on Recipe collector first (switch to another account to do it), then switch back. Open Board in a window 375 px wide, pick the Monday day tab and press the Pre-workout bar to close it.',
    'Press the + at the right of the Pre-workout bar, type "Hip Opener" as the name and press Save.',
    'Look at the Pre-workout bar, then press it.',
  ],
  expected: [
    'Pre-workout is a closed bar with the number 2.',
    'The form closes and the bar still shows closed, now with the number 3. Nothing is lost: the stretch is inside.',
    'The section opens and Hip Opener is in its Standing group.',
  ],
};

export default scenario;
