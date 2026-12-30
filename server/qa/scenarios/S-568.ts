import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-568', feature: 'Receipt scan', title: 'A new account with an empty list can scan a receipt and add its lines', persona: 'new-user', brief: 'feature-map', device: true,
  steps: [
    'Sign in as New user (no grocery items) on a phone, open Groceries, then Shopping.',
    'Press Scan receipt, then Camera or Photos, and use a receipt from any store.',
    'In the sheet press Add to list on one line, then Add item, then Apply.',
    'Press Undo on the notice.',
  ],
  expected: [
    'Scan receipt is on Shopping although the list has no items.',
    'The sheet opens with every line showing no match, each with an Add to list button.',
    'After Apply the item is on the list, ticked and priced, and the notice says it was applied.',
    'Undo removes the item again.',
  ],
};

export default scenario;
