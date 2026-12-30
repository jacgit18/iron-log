import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-576', feature: 'Receipt tidy names', title: 'Rename the items a receipt made, then take it back', persona: 'new-user', brief: 'receipt-tidy-names', device: true,
  steps: [
    'On a phone, scan a receipt, press Add all unmatched lines (or Add to list on 5 or more lines), then Apply.',
    'On the Applied notice press Tidy names. Change three names, then press Save 3 names.',
    'Open Foods and find those items. Then on Groceries press Undo on the Renamed notice.',
  ],
  expected: [
    'The Applied notice has a Tidy names button, and the sheet lists one row per item with the receipt text small under the name field.',
    'Save names closes the sheet; Groceries shows "Renamed 3 items" with Undo and the Tidy names count falls by 3; the three Foods carry the new names.',
    'Undo puts the three item names and their Foods back in one step, and the count rises again.',
  ],
};

export default scenario;
