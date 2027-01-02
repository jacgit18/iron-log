import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-826', feature: 'AI assistant', title: 'Saved estimates show as est. on a second device', persona: 'grocery-shopper', brief: 'assistant-price-estimates', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Press Reset on Grocery shopper first (switch to another account to do it), then switch back. Have a second browser signed in to Grocery shopper.',
    'On the first, open the address #/daily/grocery/inventory, press "Edit", press "More", type "Corner shop" in "Store (optional)", add "Kalamata olives" with no price, press "Add", then "Done". Press "Shopping" and tick it.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, ask "I just ticked 1 item at Corner shop and the total was 4.00. Fill in the missing price.", and press "Save prices" on the card.',
    'Wait a few seconds, then on the second browser reload and open the address #/daily/grocery/bought.',
  ],
  expected: [
    'Step 4: Kalamata olives shows $4.00 with "est." after it.',
  ],
};

export default scenario;
