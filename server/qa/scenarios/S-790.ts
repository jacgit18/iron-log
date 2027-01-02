import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-790', feature: 'Groceries views', title: 'On Bought, an item bought twice in a month adds both purchases', persona: 'grocery-shopper', brief: 'grocery-purchase-log',
  steps: [
    'Open Groceries, then Shopping, tick an item that has a price, and note the price.',
    'Open Inventory and untick the same item (you ran out).',
    'Open Shopping and tick it again.',
    'Open Bought and look at the item’s row and the line above the list.',
  ],
  expected: [
    'The row reads the total of both purchases followed by "paid".',
    'The line above the list counts both purchases, and agrees with Spent apart from any tax or discount.',
  ],
};

export default scenario;
