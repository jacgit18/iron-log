import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-702', feature: 'Receipt scan', title: 'With no store picked, Apply says what will not be counted and asks twice', persona: 'grocery-shopper', brief: 'receipt-total-and-lines', edge: true,
  steps: [
    'On Shopping press Scan receipt, then Photos, and pick a photo of a receipt from a store that is not on your list (not Costco, Trader Joe\'s, Farmers market or Corner shop), with sales tax printed and lines that add up to its total. Wait for the sheet titled Receipt.',
    'If "Add this store to your stores" is shown, untick it. Leave "Store for this receipt" on Do not set the store or the tax.',
    'On one priced line press Add to list, then press Add item (a line already matched to one of your items and ticked also works).',
    'Read the line above the button at the bottom, then press "Apply anyway" once.',
    'Pick Costco in "Store for this receipt" and read the bottom bar again.',
    'Set "Store for this receipt" back to Do not set the store or the tax, press "Apply anyway", then press "Tap again to apply anyway".',
    'Open the Bought view.',
  ],
  expected: [
    'With no store picked the line says "No store is picked, so tax $... will not be counted" (with the receipt\'s tax; if it has discounts too, "tax $... and discounts $... will not be counted") and the button reads "Apply anyway".',
    'The first press only changes the button to "Tap again to apply anyway"; nothing is applied and the sheet stays open.',
    'With Costco picked the "will not be counted" sentence goes and the button reads "Apply 1 item, $..." again (more items if you ticked more).',
    'The second press of the two in the sixth step applies and the sheet closes; the item is bought, and the receipt\'s tax is not in any store\'s Tax box.',
  ],
};

export default scenario;
