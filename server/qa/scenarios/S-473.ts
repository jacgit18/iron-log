import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-473', feature: 'Merged Board', title: 'A stretch added for one day sits above Pre-workout on the Board and can be removed with Undo', persona: 'recipe-collector', brief: 'merged-board', edge: true,
  steps: [
    'Open Board, Stretches on a desktop-width window. Under Stretches to try press + Add stretch, type "Cossack Squat" as the name and press Save.',
    'On its card set Add to to Monday and press Add. Press Workout.',
    'Read Day 2 (Monday) from the top.',
    'Press Remove beside Cossack Squat, then press Tap again to remove, then press Undo in the notice that shows.',
  ],
  expected: [
    'The card says "On Monday this week" once added.',
    'Monday starts with an "Added for this day" card holding Cossack Squat, above the Pre-workout section; the other days do not show it.',
    'After the second press a notice reads "Removed Cossack Squat from Monday." with Undo; Undo puts Cossack Squat back in the "Added for this day" card.',
  ],
};

export default scenario;
