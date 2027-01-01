import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-745', feature: 'Receipt reconcile', title: 'An older receipt applied after a newer one leaves the newer price as Last', persona: 'grocery-shopper', brief: 'receipt-second-purchase', edge: true,
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have two Costco receipts dated two different days of this month, each listing Kalamata olives ($4.00 on the earlier, $4.50 on the later).',
    'Scan the later one first (Scan receipt, Photos), add the olives with Add to list and Add item, and press Apply (if it reads "Apply anyway", press it twice).',
    'Scan the earlier one, read the olives row, and press Apply.',
    'Open Inventory, read the Last: line under Kalamata olives and tap it. Then open Bought.',
  ],
  expected: [
    'The earlier receipt\'s olives row has Count as a second purchase ticked.',
    'The Last: line shows $4.50, the newer purchase, not $4.00.',
    'The history sheet lists the two purchases newest first by date. On Bought, the olives row shows $4.00 (the receipt applied last), and its purchase lines hold both.',
  ],
};

export default scenario;
