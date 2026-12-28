import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-566', feature: 'Nutrition board', title: 'A day ahead has no water chips, but Take all still works there', persona: 'vitamin-tracker', brief: 'quick-water-supplement-log',
  edge: true,
  steps: [
    'Open the Nutrition board and look at tomorrow\'s column (pick it if the board shows one day at a time).',
    'Look at its Hydration card.',
    'Look for a "Now" tag in its Supplements card.',
    'Under a time of day that has supplements, tap "Take all (n)".',
  ],
  expected: [
    'Step 2: the card shows "+ Drink" and the goal line, but no row of water chips ("+16 oz your usual", "+8 oz", "+24 oz", "Other").',
    'Step 3: there is no "Now" tag on a day ahead (it shows on today only, on one time of day).',
    'Step 4: every item of that time is ticked and the button reads "Undo all", as on today.',
  ],
};

export default scenario;
