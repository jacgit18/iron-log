import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-445', feature: 'stretch-phase', title: 'Each day shows Pre-workout then Post-workout, with the Warm-up group first in Pre-workout and no Dynamic or Static word on the board', persona: 'heavy-logger', brief: 'stretch-phase-field',
  steps: [
    'Open Board, Stretches on a desktop-width window and look at one day column (for example Monday).',
    'Tap + New stretch, type the name Arm Swings, type Warm-up in the Group field and tap Save.',
    'Look at Monday again, then tap the count at the right of the Pre-workout header, and tap it once more.',
  ],
  expected: [
    'The day has two sections, Pre-workout first and Post-workout under it, each with its group cards. The words Dynamic and Static appear nowhere on the board.',
    'Arm Swings is in a Warm-up card that is the first card under Pre-workout, and the line "Nothing pre-workout on Monday" is gone.',
    'The first tap ticks every stretch in Pre-workout and the count reads all done (for example 1/1); Post-workout stays unticked. The second tap clears them.',
  ],
};

export default scenario;
