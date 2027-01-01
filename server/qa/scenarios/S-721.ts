import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-721', feature: 'Receipt reconcile', title: 'Save for later keeps the second purchase choice', persona: 'grocery-shopper', brief: 'receipt-second-purchase', edge: true,
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have a receipt that lists Milk, dated a day of this month that is not today.',
    'On Shopping tick Milk 1. Scan the receipt (Scan receipt, Photos) and, if the milk line is not matched to Milk 1, pick Milk 1 in its list.',
    'Tick Count as a second purchase and press Close. Read the question, press Keep editing, then press Save for later.',
    'On Shopping press Resume on the draft receipt and read the milk row.',
  ],
  expected: [
    'Close asks "Leave this receipt?" instead of closing the sheet (this proves the checkbox counts only if the milk line matched Milk 1 by itself).',
    'The resumed sheet still has Count as a second purchase ticked on the milk row.',
  ],
};

export default scenario;
