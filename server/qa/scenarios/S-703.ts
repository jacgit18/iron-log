import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-703', feature: 'Receipt merge', title: 'Add all points a second line with the same name at the same item', persona: 'new-user', brief: 'receipt-total-and-lines', edge: true,
  steps: [
    'Press Reset on New user first (switch to another account to do it), then switch back.',
    'On Shopping press Scan receipt, then Photos, and pick a photo of a receipt that prints the same item with the same text on two lines. Wait for the sheet titled Receipt.',
    'On the merged row for that item press "Show these lines separately".',
    'Press Add all unmatched lines, then read the status line and the item picked on both rows.',
    'Press Undo in the status line.',
    'Press Add all unmatched lines again, then press the Apply button at the bottom (if it reads "Apply anyway", press it twice). Look at Inventory, then at the Bought view.',
  ],
  expected: [
    'Both rows show the same new item in their picker, and no line is skipped as already on your list.',
    'The status line says how many new items were added; the second line of the same item is not counted as a new one.',
    'After Undo both rows are back to Not on your list.',
    'Inventory has ONE item for the two lines, not two, and the Bought view shows it with a count of 2.',
  ],
};

export default scenario;
