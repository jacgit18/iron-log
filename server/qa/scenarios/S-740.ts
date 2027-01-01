import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-740', feature: 'Receipt reconcile', title: 'A later receipt for the same item is a second purchase, and Undo keeps the earlier ones', persona: 'grocery-shopper', brief: 'receipt-second-purchase',
  steps: [
    'Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have three Costco receipts (printed test receipts will do), each listing Kalamata olives, dated three different days of the month you are viewing: $4.00 on the earliest, $4.50 on a later one, $5.00 on another.',
    'On Shopping press Scan receipt, then Photos, and pick the $4.00 receipt. On the olives line press Add to list, then Add item. Press the Apply button (if it reads "Apply anyway", press it twice).',
    'Scan the $4.50 receipt. If the olives line is not matched, pick the item in its list. Read its row and the text above the button, then press Apply.',
    'Open Bought, open the Kalamata olives row, and read its purchase lines and the Spent figure.',
    'Scan the $5.00 receipt, press Apply, then press Undo on the notice. Open Bought and the olives row again.',
    'Scan the $5.00 receipt again, untick Count as a second purchase, press Apply and open the olives row.',
  ],
  expected: [
    'The $4.50 receipt\'s olives row has a ticked box, Count as a second purchase, and says "Keeps 1 × $4.00 from <first date>, adds 1 × $4.50."',
    'The note above the bottom bar reads "A price already recorded for a ticked item is replaced, unless it is counted as a second purchase. Lines that are not on your list are skipped and count only in the total check, unless you add them with Add to list."',
    'The olives row lists two purchases, $4.00 and $4.50, each with its own date, and Spent counts both ($8.50, plus any tax).',
    'After Undo, Bought is as it was before the third receipt: the $4.00 and $4.50 purchases, and no $5.00 one.',
    'With the box unticked, the row lists $4.00 and $5.00, and no $4.50.',
  ],
};

export default scenario;
