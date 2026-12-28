import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-567', feature: 'Nutrition board', title: 'Partly taken time of day: Take all counts only what is left, and Undo reverses only that', persona: 'vitamin-tracker', brief: 'quick-water-supplement-log',
  edge: true,
  steps: [
    'Open the Nutrition board, today\'s Supplements card. Make sure at least two Morning items are ticked and one is not (tick or untick by hand).',
    'Read the Morning button.',
    'Tap it, then untick one of the items it just ticked by hand.',
    'Press "Undo" in the notice.',
  ],
  expected: [
    'Step 2: the button reads "Take all (1)": only the untaken item counts.',
    'Step 3: the three items are ticked and the button reads "Undo all", then falls back to "Take all (1)" after the hand untick; a notice reads "Took 1 supplement (Morning)."',
    'Step 4: Undo unticks only an item that is still in the state Take all left it. The item you unticked by hand is not touched again and the ones ticked before Take all stay ticked.',
  ],
};

export default scenario;
