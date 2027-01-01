import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-705', feature: 'Receipt scan', title: 'A coupon or return tied to no item comes off the month too', persona: 'grocery-shopper', brief: 'receipt-total-and-lines', edge: true,
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'On Shopping press Scan receipt, then Photos, and pick a photo of a Costco receipt that has a return or refund line with a negative price. Wait for the sheet titled Receipt.',
    'Read the sentences under the numbers line and note the coupon amount. Note the Discounts box too.',
    'Press the Apply button at the bottom (if it reads "Apply anyway", press it twice). If no line is matched to an item, first press Add to list on one line, then Add item.',
    'Open the Bought view and find Costco\'s Discounts box.',
  ],
  expected: [
    'The sheet says "Coupons not tied to an item, also taken off: $..." with the amount of the negative line. If it does not, the scan attached that amount to an item: try a receipt with a return line.',
    'Costco\'s Discounts box on Bought holds that amount, plus whatever the Discounts box on the sheet held.',
  ],
};

export default scenario;
