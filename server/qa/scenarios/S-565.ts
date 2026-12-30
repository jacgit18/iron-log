import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-565', feature: 'Nutrition board', title: 'Take all ticks a time of day in one tap, reads Undo all, and the notice Undo reverses it', persona: 'vitamin-tracker', brief: 'quick-water-supplement-log',
  steps: [
    'Open Daily, Nutrition and find today\'s Supplements card. Under the Night label read the button: Night has one item that is not ticked (Magnesium glycinate).',
    'Tap "Take all (1)".',
    'Press "Undo" in the notice (it stays about 10 seconds).',
    'Tap "Take all (1)" again, then tap "Undo all" on the same Night button.',
  ],
  expected: [
    'Step 1: the Night button reads "Take all (1)". Morning and Noon are fully ticked today, so their buttons read "Undo all".',
    'Step 2: Magnesium glycinate is ticked, the button reads "Undo all", and a notice reads "Took 1 supplement (Night)."',
    'Step 3: Magnesium glycinate is unticked again, the button reads "Take all (1)", and the page does not jump.',
    'Step 4: after Take all the button reads "Undo all"; tapping it unticks Magnesium glycinate and the button reads "Take all (1)" again.',
  ],
};

export default scenario;
