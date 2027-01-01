import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-741', feature: 'Receipt reconcile', title: 'A hand-ticked item is replaced unless Count as a second purchase is turned on', persona: 'grocery-shopper', brief: 'receipt-second-purchase',
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have a receipt that lists Milk, dated a day of this month that is not today.',
    'On Shopping tick Milk 1. If the notice says "It has no price yet.", press Add price and type one.',
    'Press Scan receipt, then Photos, and pick that receipt. If the milk line is not matched to Milk 1, pick Milk 1 in its list. Read its row, leave the new box as it is, and press Apply (if it reads "Apply anyway", press it twice). Open Bought and open the Milk 1 row. Then press Reset on Grocery shopper (switch to another account to do it), switch back and tick Milk 1 on Shopping again.',
    'Scan the same receipt again, match the line the same way, tick Count as a second purchase, press Apply, and open Bought.',
  ],
  expected: [
    'On the first scan the milk row has a box, Count as a second purchase, and it is not ticked.',
    'Applying with it off leaves one Milk 1 purchase, with the receipt\'s count and price in place of the hand tick\'s.',
    'With the box ticked, the Milk 1 row lists two purchases: the one you ticked by hand and the receipt\'s, and Spent counts both.',
  ],
};

export default scenario;
