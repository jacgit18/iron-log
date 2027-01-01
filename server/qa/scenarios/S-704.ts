import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-704', feature: 'Receipt scan', title: 'A discount is taken off the total on the sheet and in the Discounts box on Bought', persona: 'grocery-shopper', brief: 'receipt-total-and-lines',
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'On Shopping press Scan receipt, then Photos, and pick a photo of a Costco receipt that prints a total. Wait for the sheet titled Receipt.',
    'In the numbers line find the Discounts box and the sentence under it. Type abc in the box and read the message.',
    'Replace it with 2.50 and read "You paid" and the line above the button at the bottom.',
    'Press the Apply button (if it reads "Apply anyway", press it twice). If no line is matched to an item, first press Add to list on one line, then Add item.',
    'Open the Bought view and find Costco\'s Discounts box.',
  ],
  expected: [
    'The box on the sheet is labelled "Discounts $" (no "Rewards"), with "Discounts are taken off the total, not already in the item prices." under the numbers line.',
    'Typing abc shows "Discounts are dollars, like 17.27." and writes nothing.',
    'With 2.50, "You paid" is the Receipt total less $2.50, and the line above the button includes "discounts $2.50".',
    'On Bought, Costco\'s Discounts box is ticked and holds 2.50, and the note beside it reads "From 1 receipt".',
  ],
};

export default scenario;
