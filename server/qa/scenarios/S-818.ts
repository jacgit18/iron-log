import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-818', feature: 'AI assistant', title: 'Editing one price on the price card moves no other, shows the gap, and Enter saves nothing', persona: 'grocery-shopper', brief: 'assistant-price-estimates', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open the address #/daily/grocery/inventory, press "Edit", press "More", type "Corner shop" in "Store (optional)", add "Kalamata olives" and "Rye crackers" with no price, pressing "Add" after each, then "Done". Press "Shopping" and tick both.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, and ask "I just ticked 2 items at Corner shop and the total was 7.00. Fill in the missing prices." Note both prices on the card.',
    'Empty the Rye crackers price box and read the card.',
    'Type 20.00 in that box and press Enter. Read the card, then close the assistant and look at "Bought".',
  ],
  expected: [
    'Step 3: "With the rest: $7.00, what you paid."',
    'Step 4: the card says "Type a price in every box." and "Save prices" cannot be pressed.',
    'Step 5: the Kalamata olives price has not changed, the line under the total starts "With the rest: $" and ends "over what you paid.", and both rows on Bought still read "Add price".',
  ],
};

export default scenario;
