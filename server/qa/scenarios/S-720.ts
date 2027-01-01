import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-720', feature: 'Receipt reconcile', title: 'A receipt whose date is already a closed purchase leaves that item alone', persona: 'grocery-shopper', brief: 'receipt-second-purchase', edge: true,
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have two Costco receipts dated two different days of this month: the earlier one lists Kalamata olives ($4.00) and Rye crackers, the later one lists Kalamata olives ($4.50).',
    'Scan the earlier one (Scan receipt, Photos), add both lines with Add to list and Add item, and press Apply (if it reads "Apply anyway", press it twice). Scan the later one and press Apply.',
    'Scan the earlier receipt again. Read the olives row and the Apply button, press Apply, then read the notice and open Bought.',
  ],
  expected: [
    'The olives row says "Already recorded for <the earlier date, as 3 Jan>, not changed" and has no Count as a second purchase box.',
    'The Applied notice does not count the olives.',
    'Bought still lists the same two olives purchases, $4.00 and $4.50, and the crackers once.',
  ],
};

export default scenario;
