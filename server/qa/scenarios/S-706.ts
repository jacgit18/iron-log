import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-706', feature: 'Receipt scan', title: 'A bottle deposit line is not made into a food', persona: 'grocery-shopper', brief: 'receipt-total-and-lines', edge: true,
  steps: [
    'On Shopping press Scan receipt, then Photos, and pick a photo of a receipt that has a bottle deposit line printed with the word Deposit. Wait for the sheet titled Receipt.',
    'On that line press Add to list and look at the form before changing anything.',
  ],
  expected: [
    'The name contains "Deposit" and the "Not a food" box is already ticked, with "Never made into a Food. It stays on your list and this receipt." beside it.',
  ],
};

export default scenario;
