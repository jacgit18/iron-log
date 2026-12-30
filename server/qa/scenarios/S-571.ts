import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-571', feature: 'Receipt scan', title: 'Add all keeps a line you added by hand, skips a line with no price and says so', persona: 'new-user', brief: 'receipt-add-all-unmatched', edge: true, device: true,
  steps: [
    'Sign in as New user on a phone, open Groceries, Shopping, then scan a receipt that has a savings line with no price and at least three priced lines.',
    'On one priced line press Add to list, change its name to something of your own, then press Add item.',
    'Press Add all unmatched lines, then read the status line.',
    'Press Undo in the status line.',
  ],
  expected: [
    'Step 3: the other priced lines become New items; the line you added by hand keeps your name; the savings line stays as it was. The status line reads like "Added 2 new items (saved when you press Apply). 1 skipped: 1 with no price."',
    'Step 4: only the two items that press added are taken back; the line you added by hand is still New.',
  ],
};

export default scenario;
