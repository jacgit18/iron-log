import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-746', feature: 'Receipt reconcile', title: 'A second purchase at another store keeps each purchase at its own store', persona: 'grocery-shopper', brief: 'receipt-second-purchase', edge: true,
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have a Costco receipt and a Trader Joe\'s receipt dated two different days of this month (Costco the earlier), each listing Kalamata olives ($4.00 at Costco, $4.50 at Trader Joe\'s).',
    'Scan the Costco one (Scan receipt, Photos), add the olives with Add to list and Add item, and press Apply (if it reads "Apply anyway", press it twice).',
    'Scan the Trader Joe\'s one, match the olives line to the same item, check that Count as a second purchase is ticked, and press Apply.',
    'Open Bought, find the Kalamata olives row and tap its name if it is closed.',
  ],
  expected: [
    'There is one Kalamata olives row, under Trader Joe\'s, marked "Usually Costco".',
    'Its purchase lines show $4.50 ending in "Trader Joe\'s" and $4.00 ending in "Costco".',
  ],
};

export default scenario;
