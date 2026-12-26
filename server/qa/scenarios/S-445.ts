import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-445', feature: 'stretch-phase', title: 'Each day shows Pre-workout then Post-workout, with the Warm-up group first in Pre-workout and no Dynamic or Static word on the board', persona: 'recipe-collector', brief: 'stretch-phase-field',
  steps: [
    'Open Board, Stretches on a desktop-width window and look at Monday.',
    'Look at the first card under Pre-workout and at the cards under Post-workout.',
    'Tap the count at the right of the Pre-workout header, then tap it once more.',
  ],
  expected: [
    'Monday has two sections, Pre-workout first and Post-workout under it. The words Dynamic and Static appear nowhere on the board.',
    'Pre-workout starts with the Warm-up card holding Arm Circles. Post-workout holds Legs (Hamstring stretch, Pigeon Pose), the other default groups, and an Occasional group with a pill.',
    'The first tap ticks Arm Circles and the count reads all done (1/1); Post-workout stays unticked. The second tap clears it.',
  ],
};

export default scenario;
