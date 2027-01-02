import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-820', feature: 'AI assistant', title: 'An estimated price on a shared item counts in what others owe and is marked est.', persona: 'grocery-shopper', brief: 'assistant-price-estimates',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open the address #/daily/grocery/inventory, press "Edit", press "More", type "Costco" in "Store (optional)", add "Kalamata olives" with no price, press "Add", then "Done". Press "Shopping" and tick it.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, ask "I just ticked 1 item at Costco and the total was 9.00. Fill in the missing price.", and press "Save prices" on the card.',
    'Close the assistant, press "Bought" and press "Who owes who".',
  ],
  expected: [
    'Step 3: before saving, the card reads "This one" $9.00; after it, "Saved 1 as an estimate. A receipt replaces the ones it matches."',
    'Step 4: "Still owed to you" reads $6.00, and the Costco rows "Sam owes you" and "Alex owes you" each show $3.00 with "est." after it.',
  ],
};

export default scenario;
