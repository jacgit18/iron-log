import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-570', feature: 'Receipt tidy names', title: 'Leave the screen or the sheet mid-edit', persona: 'new-user', brief: 'receipt-tidy-names', edge: true,
  steps: [
    'With items from a receipt on the list, open Tidy names, type a new name in one row and press Escape (or Back).',
    'Press Keep editing, then Close and Discard. Open another tab and come back to Groceries.',
    'Open Tidy names again and press Looks fine on one row, then reload the app.',
  ],
  expected: [
    'Escape with a typed name asks "Leave Tidy names?" and Keep editing leaves the typed name in place.',
    'Discard closes the sheet with nothing renamed; the Tidy names row is still on Groceries with the same count.',
    'Looks fine removes that row without changing the item\'s name, and it stays gone after a reload on this device.',
  ],
};

export default scenario;
