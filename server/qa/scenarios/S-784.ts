import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-784', feature: 'Grocery still have these', title: 'A hand-ticked item never bought is listed, and one ticked today is not', persona: 'grocery-shopper', brief: 'grocery-still-have',
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open Groceries, then Inventory, tick an item that is not ticked and note its name.',
    'Open Shopping and press the "Still have these?" line.',
  ],
  expected: [
    'The line reads "Still have these? (n)", where n is the number of rows, never more than 5. It is closed until you press it.',
    'Open, it says "Ticked at home, not bought in 2 months or more."',
    'An item ticked long ago and never bought has a row that starts "Ticked since", then the month and year, and ends "no purchase saved". Each row has Still have it and Ran out.',
    'The item you ticked in this visit has no row.',
  ],
};

export default scenario;
