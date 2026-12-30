import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-580', feature: 'Receipt scan', title: 'Close asks before leaving a changed receipt, and an untouched one closes at once', persona: 'grocery-shopper', brief: 'receipt-bulk-ticks-close-guard', edge: true, device: true,
  steps: [
    'Sign in as Grocery shopper on a phone, open Groceries, Shopping, scan a receipt and change nothing, then press Close at the top of the sheet.',
    'Scan again, untick one line, then press Close.',
    'Read the prompt and press Keep editing.',
    'Press Close again, then Discard.',
    'Look at Shopping for a Resume row.',
  ],
  expected: [
    'Step 1: the sheet closes at once with no prompt.',
    'Step 2: the sheet stays open and asks "Leave this receipt?".',
    'Step 3: the sheet is back with your unticked line still unticked.',
    'Step 4: the sheet closes.',
    'Step 5: there is no Resume row for the receipt you discarded.',
  ],
};

export default scenario;
