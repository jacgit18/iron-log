import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-468', feature: 'Merged Board', title: 'Fold a stretch group on the Board and find it folded on the Stretches page', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board, Workout on a desktop-width window. In the Day 2 (Monday) Post-workout section press the header of the Bands group.',
    'Look at the Bands group in the Post-workout section of the other days, then press Stretches (above the week card) and look at Monday, Post-workout.',
    'Press the Bands header there to open it again, then press Workout and look at Monday, Post-workout.',
  ],
  expected: [
    'The Bands group folds to its header, which still shows its name and its count (2).',
    'Bands is folded on every other Board day too, and on the Stretches page.',
    'Bands is open again on the Board.',
  ],
};

export default scenario;
