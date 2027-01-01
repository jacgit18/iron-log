import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-785', feature: 'Grocery still have these', title: 'Ran out puts the item back on Shopping, and Undo takes it off again', persona: 'grocery-shopper', brief: 'grocery-still-have',
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open Groceries on Shopping, press the "Still have these?" line, note the number in it and the name on the first row.',
    'Press Ran out on that row and look for the item in the store lists below.',
    'Press Undo on the notice.',
  ],
  expected: [
    'After Ran out the item is on Shopping under its store, unticked, its row is gone from "Still have these?", and the notice reads "Ran out of" and the item\'s name.',
    'After Undo the item is off Shopping again and its row and the number in the line are back.',
  ],
};

export default scenario;
