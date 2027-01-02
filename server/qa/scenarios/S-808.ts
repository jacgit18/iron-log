import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-808', feature: 'Groceries views', title: 'A past month says what was paid, removed items included', persona: 'grocery-shopper', brief: 'grocery-purchase-log', edge: true,
  steps: [
    'Open Groceries, then Bought, and go back to a month with purchases (or buy an item twice this month and come back next month).',
    'Open Shopping on that past month and read the line above the list.',
    'Open Bought, remove from the list the only bought item of one store, and read the line above the list.',
  ],
  expected: [
    'The past month’s line shows what was paid for every purchase, not the price of the whole list.',
    'The removed item’s purchase is still counted in the Bought line.',
  ],
};

export default scenario;
