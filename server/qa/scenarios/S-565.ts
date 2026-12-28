import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-565', feature: 'Nutrition board', title: 'Take all ticks a time of day in one tap, reads Undo all, and the notice Undo reverses it', persona: 'vitamin-tracker', brief: 'quick-water-supplement-log',
  steps: [
    'Open the Nutrition board and find today\'s Supplements card. Under the Morning label there is a "Take all (n)" button, where n is the number of Morning items not yet ticked. If every Morning item is already ticked it reads "Undo all": untick one item first.',
    'Note n, then tap "Take all (n)".',
    'Press "Undo" in the notice.',
    'Tap "Take all (n)" again, then tap "Undo all" on the same Morning button.',
  ],
  expected: [
    'Step 2: every Morning item is ticked, the button now reads "Undo all", and a notice reads "Took n supplement(s) (Morning)." ("supplement" when n is 1).',
    'Step 3: the items that Take all ticked are unticked again and the button reads "Take all (n)".',
    'Step 4: after Take all the button reads "Undo all"; tapping it unticks every Morning item and the button reads "Take all" with the full count again.',
  ],
};

export default scenario;
