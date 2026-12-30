import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-569', feature: 'Receipt scan', title: 'A new account with an empty list can scan a receipt and add its lines', persona: 'new-user', brief: 'receipt-add-all-unmatched', device: true,
  steps: [
    'Sign in as New user (no grocery items) on a phone, open Daily, Groceries, then Shopping.',
    'Press Scan receipt, then Camera or Photos, and use a receipt from any store.',
    'On the sheet press Add to list on one line, then Add item, then Apply.',
    'Press Undo on the notice.',
  ],
  expected: [
    'Step 2: Scan receipt is on Shopping although the list has no items, and the sheet opens with every line showing no match.',
    'Step 3: the item is on the list, ticked and priced, and the notice says it was applied.',
    'Step 4: the item is gone again.',
  ],
};

export default scenario;
