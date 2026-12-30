import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-564', feature: 'Nutrition board', title: 'The last water size used becomes the usual chip, and Other opens the drink sheet', persona: 'vitamin-tracker', brief: 'quick-water-supplement-log',
  steps: [
    'Open Daily, Nutrition. In today\'s Hydration card the first chip reads "+16 oz your usual" (on a device that has not used a water chip before; otherwise it shows the size you used last, so clear the site data first).',
    'Tap "+24 oz".',
    'Look at the chips again without leaving the board.',
    'Reload the page and open the Nutrition board again.',
    'Tap "Other" in today\'s Hydration card.',
  ],
  expected: [
    'Step 3: the chips keep their order, so "+16 oz your usual" is still first (a tap does not move a chip under your finger).',
    'Step 4: the first chip now reads "+24 oz your usual", followed by "+8 oz" only.',
    'Step 5: the drink sheet opens with the title "Add a drink".',
  ],
};

export default scenario;
