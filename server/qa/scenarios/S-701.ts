import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-701', feature: 'Receipt scan', title: 'Items added before the store is picked follow it, and the month shows what was paid', persona: 'new-user', brief: 'receipt-total-and-lines',
  steps: [
    'Press Reset on New user first (switch to another account to do it), then switch back.',
    'Open Groceries, then Inventory, press Edit, type Pantry Stop in the New store box, press Add store, then press Done.',
    'Open Shopping, press Scan receipt, then Photos, and pick a photo of a receipt from a different store, with sales tax printed, no line sold by weight and at least three priced lines. Wait for the sheet titled Receipt.',
    'If "Add this store to your stores" is shown, untick it. Leave "Store for this receipt" on Do not set the store or the tax.',
    'Press Add all unmatched lines, then read the line above the button at the bottom.',
    'Now pick Pantry Stop in "Store for this receipt". Read the numbers line and note "You paid" (if it is not shown, note "Receipt total").',
    'Press the Apply button at the bottom (if it reads "Apply anyway", press it twice: the first press asks, the second applies).',
    'Look at the new items on Shopping, then open the Bought view and read the month\'s total.',
  ],
  expected: [
    'Before Pantry Stop is picked, the line above the button says "No store is picked, so tax $... will not be counted" (with the tax amount, and the discounts too when there are any); after it is picked that sentence is gone.',
    'The items added before the store was picked are under Pantry Stop, not Anywhere.',
    'When the numbers line says "Total check: lines plus tax match the receipt.", the month\'s total is the amount noted where the numbers line was read, to the cent.',
  ],
};

export default scenario;
