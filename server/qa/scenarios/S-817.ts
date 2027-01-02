import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-817', feature: 'AI assistant', title: 'Undo takes the estimated prices out again and the usual price was never set', persona: 'grocery-shopper', brief: 'assistant-price-estimates',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open the address #/daily/grocery/inventory, press "Edit", press "More", type "Corner shop" in "Store (optional)", add "Kalamata olives" and "Rye crackers" with no price, pressing "Add" after each, then "Done". Press "Shopping" and tick both.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, ask "I just ticked 2 items at Corner shop and the total was 7.00. Fill in the missing prices.", and press "Save prices" on the card.',
    'Close the assistant, press "Inventory", press "Edit", open Kalamata olives and read "Usual price each". Press "Done".',
    'Open the assistant again and press "Undo" on the card. Close it and read both rows on "Bought".',
  ],
  expected: [
    'Step 3: the card says "Saved 2 as estimates. A receipt replaces the ones it matches." and has an "Undo" button.',
    'Step 4: the "Usual price each" box is empty.',
    'Step 5: the card says "The estimated prices are taken out again.", and both rows read "Add price" with no "est." anywhere.',
  ],
};

export default scenario;
