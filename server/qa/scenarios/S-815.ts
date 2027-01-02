import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-815', feature: 'Groceries views', title: 'A removed item’s store keeps its tax box when nothing listed there was bought', persona: 'grocery-shopper', brief: 'grocery-purchase-log', edge: true,
  steps: [
    'Open Groceries and buy one item at a store where another listed item stays unbought.',
    'Remove the bought item from the list, then open Bought.',
  ],
  expected: [
    'The store has its own section saying the item was bought there and removed, with its Tax and Discounts boxes.',
  ],
};

export default scenario;
