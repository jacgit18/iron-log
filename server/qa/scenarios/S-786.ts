import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-786', feature: 'Grocery still have these', title: 'Still have it hides the row across a reload, and Undo brings it back', persona: 'grocery-shopper', brief: 'grocery-still-have',
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open Groceries on Shopping, press the "Still have these?" line, note the number in it and the name on the first row.',
    'Press Still have it on that row, then press Undo on the notice.',
    'Press Still have it on the same row again, wait a few seconds, reload the page and press the "Still have these?" line.',
  ],
  expected: [
    'After Still have it the row is gone, the number in the line is one lower, the item is not added to Shopping and the notice reads "Kept" and the item\'s name.',
    'After Undo the row and the number are back.',
    'After the reload the item you kept has no row and is still not on Shopping.',
  ],
};

export default scenario;
