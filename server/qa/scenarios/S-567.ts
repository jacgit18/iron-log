import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-567', feature: 'Nutrition board', title: 'Partly taken time of day: Take all counts only what is left, and Undo reverses only that', persona: 'vitamin-tracker', brief: 'quick-water-supplement-log',
  edge: true,
  steps: [
    'Open Daily, Nutrition, today\'s Supplements card. Under Morning untick "Calcium citrate" (Morning has three items, all ticked today).',
    'Read the Morning button.',
    'Tap it.',
    'Untick "Magnesium glycinate" under Morning by hand.',
    'Press "Undo" in the notice, within about 10 seconds of step 3 (after that the notice goes away by itself).',
  ],
  expected: [
    'Step 2: the button reads "Take all (1)": only the unticked item counts.',
    'Step 3: Calcium citrate is ticked, the button reads "Undo all", and a notice reads "Took 1 supplement (Morning)."',
    'Step 4: the button falls back to "Take all (1)".',
    'Step 5: Undo unticks only Calcium citrate, the item Take all ticked. Magnesium glycinate (unticked by hand) is not touched, B12 and fiber stays ticked, and the button reads "Take all (2)".',
  ],
};

export default scenario;
