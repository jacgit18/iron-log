import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-742', feature: 'Receipt reconcile', title: 'The same receipt again adds no purchase, also with tax added again', persona: 'grocery-shopper', brief: 'receipt-second-purchase', edge: true,
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have two Costco receipts with sales tax printed, dated two different days of this month, each listing Kalamata olives ($4.00 on the earlier, $4.50 on the later).',
    'Scan the earlier one (Scan receipt, Photos), add the olives with Add to list and Add item, and press Apply (if it reads "Apply anyway", press it twice). Scan the later one and press Apply. Open Bought and open the olives row and count its purchase lines.',
    'Scan the later receipt again and read the olives row.',
    'Tick "Add tax and rewards again anyway", press Apply, and open Bought and the olives row.',
  ],
  expected: [
    'After the two receipts The olives row lists two olives purchases.',
    'On the repeat the olives row has no Count as a second purchase box.',
    'After Apply with the tax box ticked, The olives row still lists two olives purchases, $4.00 and $4.50.',
  ],
};

export default scenario;
