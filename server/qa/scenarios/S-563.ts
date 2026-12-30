import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-563', feature: 'Nutrition board', title: 'One tap on a water chip adds the drink on today, and Undo takes it back', persona: 'vitamin-tracker', brief: 'quick-water-supplement-log',
  steps: [
    'Open Daily, Nutrition and find today\'s column. In its Hydration card note the status text (for example "64 oz to go").',
    'Look at the row of chips under it: the first reads "+16 oz your usual", then "+8 oz" and "+24 oz", then "Other".',
    'Tap "+16 oz your usual".',
    'Tap "+8 oz".',
    'Press "Undo" in the notice (it stays about 10 seconds; the clock stops while the pointer or focus is on it).',
  ],
  expected: [
    'Step 3: the Hydration status falls by 16 oz and a notice reads "Added 16 oz of water."',
    'Step 4: the status falls by 8 oz more. The notice now reads "Added 8 oz of water." and the 16 oz notice is gone (a second action replaces the first).',
    'Step 5: only the 8 oz drink is taken back: the status is 8 oz higher than after step 4 and the 16 oz drink stays.',
  ],
};

export default scenario;
