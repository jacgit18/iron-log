import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-572', feature: 'Receipt scan', title: 'Untick all and Tick all change every line with an item at once', persona: 'grocery-shopper', brief: 'receipt-bulk-ticks-close-guard', device: true,
  steps: [
    'Sign in as Grocery shopper on a phone, open Groceries, Shopping, then scan a receipt with several lines that match your list.',
    'Above the lines press Untick all.',
    'Press Tick all.',
    'Press Untick all, then tick two lines by hand and read the Apply button.',
    'Press Apply, then Undo on the notice.',
  ],
  expected: [
    'Step 2: every line with an item is unticked and the Apply button says nothing is ready to apply; a line with no item is unchanged.',
    'Step 3: every line with an item is ticked again.',
    'Step 4: the Apply button counts only the two lines you ticked.',
    'Step 5: only those two items get prices and ticks, and Undo puts them back.',
  ],
};

export default scenario;
