import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-823', feature: 'AI assistant', title: 'A receipt replaces the estimate on the item it matches and the other item keeps its estimate', persona: 'grocery-shopper', brief: 'assistant-price-estimates',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have a receipt from Corner shop (a printed test receipt will do) that lists only Kalamata olives at $4.25, dated a day of this month that is not today.',
    'Open the address #/daily/grocery/inventory, press "Edit", press "More", type "Corner shop" in "Store (optional)", add "Kalamata olives" and "Rye crackers" with no price, pressing "Add" after each, then "Done". Press "Shopping" and tick both.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, ask "I just ticked 2 items at Corner shop and the total was 7.00. Fill in the missing prices.", and press "Save prices" on the card.',
    'Close the assistant. On Shopping press "Scan receipt", then "Photos", and pick the receipt. If the olives line is not matched to Kalamata olives, pick it in its list. Leave "Count as a second purchase" unticked and press the Apply button (if it reads "Apply anyway", press it twice).',
    'Press "Bought" and read both rows.',
  ],
  expected: [
    'Step 5: Kalamata olives shows $4.25 with no "est.", as one purchase.',
    'Step 5: Rye crackers still shows its price with "est." after it.',
  ],
};

export default scenario;
