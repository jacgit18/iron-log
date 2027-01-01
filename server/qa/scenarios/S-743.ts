import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-743', feature: 'Receipt reconcile', title: 'A receipt whose date is already a closed purchase leaves that item alone unless counted again', persona: 'grocery-shopper', brief: 'receipt-second-purchase', edge: true,
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have two Costco receipts dated two different days of this month: the earlier one lists Kalamata olives ($4.00) and Rye crackers, the later one lists Kalamata olives ($4.50).',
    'Scan the earlier one (Scan receipt, Photos), add both lines with Add to list and Add item, and press Apply (if it reads "Apply anyway", press it twice). Scan the later one and press Apply.',
    'Scan the earlier receipt again. Read the olives row and the Apply button, press Apply, then read the notice and open Bought.',
  ],
  expected: [
    'The olives row says "Already recorded for <the earlier date, as 3 Jan>, not changed." and its Count as a second purchase box is off.',
    'The button reads "Apply 1 item, <the crackers price>" (if it reads "Apply anyway", the line above it says 1 item), and the notice starts "Applied 1 item for <month and year>."',
    'The olives row still lists the same two purchases, $4.00 and $4.50, and the Rye crackers row lists one.',
    'Scan the earlier receipt once more and tick Count as a second purchase on the olives row: the row says "Adds another purchase for <the earlier date>." or names the purchase it keeps, and after Apply the olives have a third purchase of $4.00.',
  ],
};

export default scenario;
