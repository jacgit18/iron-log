import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-454', feature: 'program-stretches', title: 'On a phone the Stretches section follows the day stepper and its Occasional rows are closed folds', persona: 'recipe-collector', brief: 'stretches-in-program-tab', device: true, edge: true,
  steps: [
    'On a phone open the Program tab. Day 1 is open. Look at the Stretches section under the exercise list.',
    'Tap Next day at the right of the day stepper.',
    'Scroll to the end of Post-workout and tap its Occasional row.',
    'Tap the Occasional row again, then look at the whole page from side to side.',
  ],
  expected: [
    'The heading reads "Stretches · Sunday" and each of Pre-workout and Post-workout ends in a closed row labelled Occasional.',
    'The heading reads "Stretches · Monday".',
    'The row opens and lists the Occasional stretches of Post-workout (Scorpion Stretch among them), each with its Edit, Move and Move up and down buttons.',
    'The row closes. The page never scrolls sideways and every button in the rows is easy to hit with a thumb.',
  ],
};

export default scenario;
