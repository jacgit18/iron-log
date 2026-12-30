import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-570', feature: 'Receipt scan', title: 'Add all unmatched lines stages every priced line in one tap, and Undo frees them', persona: 'new-user', brief: 'receipt-add-all-unmatched', device: true,
  steps: [
    'Sign in as New user (no grocery items) on a phone, open Groceries, Shopping, then scan a receipt with at least five lines.',
    'Find the Add all unmatched lines button above the lines and press it.',
    'Read the status line under the button, and scroll the lines.',
    'Press Undo in the status line.',
    'Press Add all unmatched lines again, rename one new item in its name field, then press Apply.',
    'Press Undo on the notice.',
  ],
  expected: [
    'Step 2: the button is there; after the press every priced line shows New and ticked, and the footer says how many new items will be added. The list is unchanged.',
    'Step 3: the status line says how many were added and how many were skipped and why.',
    'Step 4: the status line goes, every line is back to Not on your list and the button returns.',
    'Step 5: Apply adds the items to the list, bought, with the receipt prices; the renamed item has your name.',
    'Step 6: the items Apply created are removed.',
  ],
};

export default scenario;
